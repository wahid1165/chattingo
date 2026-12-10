import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from '../chat-app/node_modules/socket.io-client/build/esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.TEST_API_URL || 'http://localhost:4000';

async function api(route, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    const s = io(BASE_URL, { auth: { token } });
    s.on('connect', () => {
      clearTimeout(timer);
      resolve(s);
    });
    s.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Ack timeout on ${event}`)), 5000);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

console.log('Running Chattingo Pre-Launch Security Boundary Suite...');

// 1. Control 01: Secret scan in client source and built dist bundle
const scanTargets = [
  path.join(__dirname, '..', 'chat-app', 'dist'),
  path.join(__dirname, '..', 'chat-app', 'src'),
  path.join(__dirname, '..', 'mobile', 'src'),
];
const forbiddenPatterns = [/npg_/i, /postgres:\/\//i, /postgresql:\/\//i, /JWT_SECRET/];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walkFiles(full) : [full];
  });
}

for (const root of scanTargets) {
  for (const file of walkFiles(root)) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pat of forbiddenPatterns) {
      assert.equal(pat.test(content), false, `Secret pattern ${pat} found in ${file}`);
    }
  }
}
console.log('✓ 01 Secret scan: zero backend secrets in client bundles or source');

// 2. Control 09: Unauthenticated bootstrap rejected
const unauth = await api('/api/bootstrap');
assert.equal(unauth.status, 401, 'Unauthenticated bootstrap must return 401');
console.log('✓ 02 Auth boundary: unauthenticated /api/bootstrap rejected (401)');

// 3. Create two distinct synthetic users
const ts = Date.now();
const userARes = await api('/api/auth/register', {
  method: 'POST',
  body: { name: 'Tester Alpha', email: `alpha-${ts}@test.local`, password: 'pass1234' },
});
assert.equal(userARes.status, 201);
const userBRes = await api('/api/auth/register', {
  method: 'POST',
  body: { name: 'Tester Beta', email: `beta-${ts}@test.local`, password: 'pass1234' },
});
assert.equal(userBRes.status, 201);

const tokenA = userARes.data.token;
const idA = userARes.data.user.id;
const tokenB = userBRes.data.token;
const idB = userBRes.data.user.id;

// 4. Control 09 & 14: User A cannot delete User B
const delOtherUser = await api(`/api/users/${idB}`, { method: 'DELETE', token: tokenA });
assert.equal(delOtherUser.status, 403, 'Cross-user account deletion must return 403');
console.log('✓ 03 Cross-user boundary: User A cannot delete User B (403)');

// 5. Control 10 & 14: User A creates a server; User B cannot delete it
const srvRes = await api('/api/servers', {
  method: 'POST',
  token: tokenA,
  body: { name: `SecSrv-${ts}`, initials: 'SS', color: '#e87b35', template: 'product' },
});
assert.equal(srvRes.status, 201);
const srvId = srvRes.data.server.id;
const channelId = srvRes.data.channels[0].id;

const delOtherSrv = await api(`/api/servers/${srvId}`, { method: 'DELETE', token: tokenB });
assert.equal(delOtherSrv.status, 403, 'Non-owner server deletion must return 403');
console.log('✓ 04 Ownership boundary: User B cannot delete User A server (403)');

// 6. Socket boundaries: message ownership, restore spoofing, input size, unsafe attachment, rate limit
const sockA = await connectSocket(tokenA);
const sockB = await connectSocket(tokenB);

const msgAck = await emitAck(sockA, 'message:send', {
  channelId,
  text: 'Security test message',
});
assert.equal(msgAck.ok, true);
const msgId = msgAck.message.id;

// Control 14: User B cannot delete User A's message
const delOtherMsg = await emitAck(sockB, 'message:delete', { messageId: msgId });
assert.equal(delOtherMsg.ok, false, 'User B must not delete User A message');
console.log('✓ 05 Message ownership: User B cannot delete User A message');

// Control 09 & 16: Spoofed restore rejected
const spoofRestore = await emitAck(sockB, 'message:restore', {
  msg: { id: msgId, channelId, senderId: idA, text: 'Spoofed' },
});
assert.equal(spoofRestore.ok, false, 'Unauthorized message restore must be rejected');
console.log('✓ 06 Approval/Undo binding: unauthorized message restore refused');

// Control 20: Input size > 2000 chars rejected
const hugeAck = await emitAck(sockA, 'message:send', {
  channelId,
  text: 'x'.repeat(2005),
});
assert.equal(hugeAck.ok, false, 'Over-limit message (>2000 chars) must be rejected');
console.log('✓ 07 Input size limit: >2000 character message rejected');

// Control 19: Unsafe attachment rejected
const unsafeAtt = await emitAck(sockA, 'message:send', {
  channelId,
  text: 'Check image',
  attachment: { title: 'bad', src: 'javascript:alert(1)' },
});
assert.equal(unsafeAtt.ok, false, 'javascript: attachment URL must be rejected');
console.log('✓ 08 Output/attachment safety: javascript: attachment rejected');

// Control 23: Rate limit burst (>20 messages in 10s)
let rateHit = false;
for (let i = 0; i < 24; i++) {
  const res = await emitAck(sockB, 'message:send', { channelId, text: `burst-${i}` });
  if (!res.ok && /rate limit/i.test(res.error || '')) {
    rateHit = true;
    break;
  }
}
assert.equal(rateHit, true, 'Rapid message burst must trigger per-user rate limit');
console.log('✓ 09 Rate limit: rapid message burst throttled');

// 7. Quick guest auto-cleanup + DM privacy isolation + Friend & DM delete boundaries (Control 10 & 12)
const guestRes = await api('/api/auth/guest', { method: 'POST', body: { name: 'TempSecGuest' } });
assert.equal(guestRes.status, 201);
const guestId = guestRes.data.user.id;
const dmRes = await api('/api/dms', {
  method: 'POST',
  token: tokenA,
  body: { recipientId: idB },
});
assert.equal(dmRes.status, 201);
const dmId = dmRes.data.id;
const guestBoot = await api('/api/bootstrap', { token: guestRes.data.token });
assert.equal(
  (guestBoot.data.channels || []).some((c) => c.id === dmId),
  false,
  'Third party must not see Alice-Bob DM in bootstrap'
);
const sockGuest = await connectSocket(guestRes.data.token);
const dmIntrude = await emitAck(sockGuest, 'message:send', { channelId: dmId, text: 'Intrude' });
assert.equal(dmIntrude.ok, false, 'Third party must not send to Alice-Bob DM');
const delDmOther = await api(`/api/dms/${dmId}`, { method: 'DELETE', token: guestRes.data.token });
assert.equal(delDmOther.status, 403, 'Non-participant must not delete Alice-Bob DM');
sockGuest.disconnect();
console.log('✓ 10 DM privacy isolation: third party blocked from viewing/sending/deleting private DM');

// 8. Profile update, theme persistence & Friend request flow
const bootDefault = await api('/api/bootstrap', { token: tokenA });
assert.equal(bootDefault.data.me.lobbyTheme, 'midnight');
const profRes = await api('/api/users/me', {
  method: 'PATCH',
  token: tokenA,
  body: { tone: '#4cc38a', avatarIcon: '🐺', bio: 'Verified tester bio', theme: 'light', lobbyTheme: 'ember-grid' },
});
assert.equal(profRes.status, 200);
assert.equal(profRes.data.user.avatarIcon, '🐺');
assert.equal(profRes.data.user.theme, 'light');
assert.equal(profRes.data.user.lobbyTheme, 'ember-grid');
const bootUpdated = await api('/api/bootstrap', { token: tokenA });
assert.equal(bootUpdated.data.me.theme, 'light');
assert.equal(bootUpdated.data.me.lobbyTheme, 'ember-grid');

const frRes = await api('/api/friends/request', {
  method: 'POST',
  token: tokenA,
  body: { targetUserId: idB },
});
assert.equal(frRes.status, 201);
const reqId = frRes.data.friendship.id;
const frAccept = await api('/api/friends/respond', {
  method: 'POST',
  token: tokenB,
  body: { requestId: reqId, action: 'accept' },
});
assert.equal(frAccept.status, 200);
assert.equal(frAccept.data.friendship.status, 'accepted');
const frDel = await api(`/api/friends/${idB}`, { method: 'DELETE', token: tokenA });
assert.equal(frDel.status, 200);
const dmDelOwn = await api(`/api/dms/${dmId}`, { method: 'DELETE', token: tokenA });
assert.equal(dmDelOwn.status, 200);
console.log('✓ 11 Profiles, friend request/delete, and per-chat DM delete verified');

await api('/api/auth/logout', { method: 'POST', token: guestRes.data.token });
const bootAfter = await api('/api/bootstrap', { token: tokenA });
assert.equal(Boolean(bootAfter.data.users[guestId]), false, 'Guest must be deleted on logout');
console.log('✓ 12 Ephemeral guest cleanup: guest deleted immediately on logout');

// Clean up synthetic test data
sockA.disconnect();
sockB.disconnect();
await api(`/api/servers/${srvId}`, { method: 'DELETE', token: tokenA });
await api(`/api/users/${idA}`, { method: 'DELETE', token: tokenA });
await api(`/api/users/${idB}`, { method: 'DELETE', token: tokenB });
const unauthIce = await api('/api/voice/ice');
assert.equal(unauthIce.status, 401, 'Unauthenticated /api/voice/ice must fail (401)');
const authIce = await api('/api/voice/ice', { token: tokenA });
assert.equal(authIce.status, 200, 'Authenticated /api/voice/ice must succeed (200)');
assert.ok(Array.isArray(authIce.data.iceServers) && authIce.data.iceServers.length >= 2);
console.log('✓ 13 Voice ICE config endpoint enforces auth and returns STUN/TURN list');

console.log('✓ Test cleanup complete — all 13 security boundary checks passed.');
process.exit(0);
