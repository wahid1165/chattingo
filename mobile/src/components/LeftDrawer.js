import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Hash,
  HeadphoneOff,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  Volume2,
  X,
} from 'lucide-react-native';

const LOGO_IMG = require('../../assets/logo.png');

export default function LeftDrawer({
  visible,
  onClose,
  insets,
  colors,
  reducedMotion,
  currentUser,
  userStatus,
  servers,
  channels,
  usersMap,
  activeServerId,
  activeServer,
  activeChannelId,
  activeVoiceId,
  voiceRooms,
  muted,
  deafened,
  onSelectServer,
  onSelectChannel,
  onToggleVoice,
  onOpenCreateServer,
  onOpenCreateChannel,
  onOpenSearch,
  onOpenDmPicker,
  onDeleteDm,
  onOpenSettings,
  onOpenProfile,
  onCycleStatus,
  onToggleMuted,
  onToggleDeafened,
}) {
  const screenW = Dimensions.get('window').width;
  const drawerW = Math.min(Math.round(screenW * 0.86), 360);
  const slideX = useRef(new Animated.Value(-drawerW)).current;
  const scrimOp = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      slideX.setValue(reducedMotion ? 0 : -drawerW);
      scrimOp.setValue(reducedMotion ? 1 : 0);
      if (!reducedMotion) {
        Animated.parallel([
          Animated.timing(slideX, {
            toValue: 0,
            duration: 230,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scrimOp, {
            toValue: 1,
            duration: 190,
            useNativeDriver: true,
          }),
        ]).start();
      }
    }
  }, [visible, drawerW, reducedMotion, slideX, scrimOp]);

  const animateAndClose = () => {
    if (reducedMotion) {
      onClose();
      return;
    }
    Animated.parallel([
      Animated.timing(slideX, {
        toValue: -drawerW,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scrimOp, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  const swipeCloseResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_evt, gs) =>
        gs.dx < -14 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_evt, gs) => {
        const clamped = Math.max(-drawerW, Math.min(0, gs.dx));
        slideX.setValue(clamped);
        scrimOp.setValue(Math.max(0, 1 + clamped / drawerW));
      },
      onPanResponderRelease: (_evt, gs) => {
        if (gs.dx < -55 || gs.vx < -0.35) {
          animateAndClose();
        } else {
          Animated.parallel([
            Animated.spring(slideX, { toValue: 0, useNativeDriver: true }),
            Animated.timing(scrimOp, { toValue: 1, duration: 120, useNativeDriver: true }),
          ]).start();
        }
      },
    })
  ).current;

  const isHome = activeServerId === 'home';
  const serverChannels = channels.filter((c) => c.serverId === (isHome ? 'home' : activeServer?.id));
  const pinnedText = serverChannels.filter((c) => c.kind === 'text' && c.pinned);
  const regularText = serverChannels.filter((c) => c.kind === 'text' && !c.pinned);
  const voiceChannels = serverChannels.filter((c) => c.kind === 'voice');
  const dmChannels = channels.filter((c) => c.kind === 'dm');

  const statusColor = (status) => {
    if (status === 'offline') return colors.inkMuted;
    if (status === 'away') return colors.amber;
    return colors.positive;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={animateAndClose}
    >
      <View style={styles.root} {...swipeCloseResponder.panHandlers}>
        <Animated.View style={[styles.backdrop, { backgroundColor: colors.scrim, opacity: scrimOp }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={animateAndClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawerPanel,
            {
              width: drawerW,
              backgroundColor: colors.bgDeep,
              borderRightColor: colors.hairlineStrong,
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 10),
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          <View style={styles.columnsWrap}>
            {/* Far-Left Server Rail (Home DMs + Servers) */}
            <View
              style={[
                styles.railWrap,
                { borderRightColor: colors.hairline, backgroundColor: colors.bgBase },
              ]}
            >
              <ScrollView
                style={styles.railScroll}
                contentContainerStyle={styles.railContent}
                showsVerticalScrollIndicator={false}
              >
              <Pressable
                onPress={() => onSelectServer('home')}
                style={[
                  styles.railItemBtn,
                  styles.railHomeTile,
                  {
                    backgroundColor: '#efe9de',
                    borderColor: isHome ? colors.accent : colors.hairlineStrong,
                    borderWidth: isHome ? 2 : 1,
                    borderRadius: isHome ? 14 : 22,
                  },
                ]}
              >
                <Image source={LOGO_IMG} style={styles.railLogoImg} resizeMode="contain" />
              </Pressable>

              <View style={[styles.railDivider, { backgroundColor: colors.hairlineStrong }]} />

              {servers.map((srv) => {
                const active = !isHome && srv.id === activeServer?.id;
                return (
                  <Pressable
                    key={srv.id}
                    onPress={() => onSelectServer(srv.id)}
                    style={[
                      styles.railItemBtn,
                      {
                        backgroundColor: active ? srv.color : colors.bgCard,
                        borderColor: colors.hairline,
                        borderRadius: active ? 14 : 22,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.railInitials,
                        { color: active ? '#12110f' : colors.inkPrimary },
                      ]}
                    >
                      {srv.initials}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => {
                  animateAndClose();
                  setTimeout(onOpenCreateServer, 120);
                }}
                style={[
                  styles.railItemBtn,
                  styles.railAddBtn,
                  { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                ]}
              >
                <Plus size={18} color={colors.positive} />
              </Pressable>
              </ScrollView>
            </View>

            {/* Right Channel & DM List */}
            <View style={styles.channelsCol}>
              <View style={[styles.panelHeader, { borderBottomColor: colors.hairline }]}>
                <Text style={[styles.panelTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                  {isHome ? 'Direct Messages' : activeServer?.name || 'Chattingo'}
                </Text>
                <Pressable onPress={animateAndClose} style={styles.closeBtn} hitSlop={8}>
                  <X size={18} color={colors.inkSecondary} />
                </Pressable>
              </View>

              {/* Search Bar */}
              <Pressable
                onPress={() => {
                  animateAndClose();
                  setTimeout(onOpenSearch, 120);
                }}
                style={[
                  styles.searchBtn,
                  { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                ]}
              >
                <Search size={14} color={colors.inkMuted} />
                <Text style={[styles.searchBtnText, { color: colors.inkMuted }]} numberOfLines={1}>
                  Search DMs, channels...
                </Text>
              </Pressable>

              <ScrollView style={styles.chScroll} showsVerticalScrollIndicator={false}>
                {isHome ? (
                  <>
                    <View style={styles.sectionHead}>
                      <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>
                        DIRECT MESSAGES
                      </Text>
                      <Pressable
                        onPress={() => {
                          animateAndClose();
                          setTimeout(onOpenDmPicker, 120);
                        }}
                        hitSlop={8}
                      >
                        <Plus size={16} color={colors.accent} />
                      </Pressable>
                    </View>

                    {dmChannels.length === 0 ? (
                      <Pressable
                        onPress={() => {
                          animateAndClose();
                          setTimeout(onOpenDmPicker, 120);
                        }}
                        style={[
                          styles.dmEmptyBtn,
                          { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                        ]}
                      >
                        <MessageSquare size={15} color={colors.accent} />
                        <Text style={[styles.dmEmptyText, { color: colors.inkSecondary }]}>
                          Start a direct message
                        </Text>
                      </Pressable>
                    ) : (
                      dmChannels.map((dm) => {
                        const partnerId = dm.dmUsers?.find((id) => id !== currentUser?.id);
                        const partner = partnerId ? usersMap[partnerId] : null;
                        const active = dm.id === activeChannelId;
                        return (
                          <View
                            key={dm.id}
                            style={[
                              styles.chRow,
                              active && { backgroundColor: colors.bgRaised },
                            ]}
                          >
                            <Pressable
                              onPress={() => {
                                onSelectChannel(dm.id);
                                animateAndClose();
                              }}
                              android_ripple={null}
                              style={styles.dmMainHit}
                            >
                              <View
                                style={[
                                  styles.statusDot,
                                  { backgroundColor: statusColor(partner?.status) },
                                ]}
                              />
                              <Text
                                style={[
                                  styles.chName,
                                  { color: active ? colors.inkPrimary : colors.inkSecondary },
                                ]}
                                numberOfLines={1}
                              >
                                {partner?.avatarIcon ? `${partner.avatarIcon} ` : ''}
                                {partner?.name || dm.name}
                              </Text>
                            </Pressable>
                            {onDeleteDm && (
                              <Pressable
                                onPress={() => onDeleteDm(dm)}
                                android_ripple={null}
                                style={styles.dmDeleteBtn}
                                hitSlop={8}
                              >
                                <Trash2 size={14} color={colors.inkMuted} />
                              </Pressable>
                            )}
                          </View>
                        );
                      })
                    )}
                  </>
                ) : (
                  <>
                    {pinnedText.length > 0 && (
                      <>
                        <View style={styles.sectionHead}>
                          <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>
                            PINNED CHANNELS
                          </Text>
                        </View>
                        {pinnedText.map((ch) => {
                          const active = ch.id === activeChannelId;
                          return (
                            <Pressable
                              key={ch.id}
                              onPress={() => {
                                onSelectChannel(ch.id);
                                animateAndClose();
                              }}
                              style={[
                                styles.chRow,
                                active && { backgroundColor: colors.bgRaised },
                              ]}
                            >
                              <Pin size={13} color={colors.accent} />
                              <Text
                                style={[
                                  styles.chName,
                                  { color: active ? colors.inkPrimary : colors.inkSecondary },
                                ]}
                                numberOfLines={1}
                              >
                                {ch.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </>
                    )}

                    <View style={[styles.sectionHead, { marginTop: pinnedText.length > 0 ? 12 : 0 }]}>
                      <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>
                        TEXT CHANNELS
                      </Text>
                      <Pressable
                        onPress={() => {
                          animateAndClose();
                          setTimeout(onOpenCreateChannel, 120);
                        }}
                        hitSlop={8}
                      >
                        <Plus size={16} color={colors.inkSecondary} />
                      </Pressable>
                    </View>

                    {regularText.map((ch) => {
                      const active = ch.id === activeChannelId;
                      return (
                        <Pressable
                          key={ch.id}
                          onPress={() => {
                            onSelectChannel(ch.id);
                            animateAndClose();
                          }}
                          style={[
                            styles.chRow,
                            active && { backgroundColor: colors.bgRaised },
                          ]}
                        >
                          <Hash
                            size={15}
                            color={active ? colors.accent : colors.inkMuted}
                          />
                          <Text
                            style={[
                              styles.chName,
                              { color: active ? colors.inkPrimary : colors.inkSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            {ch.name}
                          </Text>
                        </Pressable>
                      );
                    })}

                    <View style={[styles.sectionHead, { marginTop: 14 }]}>
                      <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>
                        VOICE CHANNELS
                      </Text>
                    </View>

                    {voiceChannels.map((vc) => {
                      const joined = activeVoiceId === vc.id;
                      const peers = voiceRooms[vc.id] || [];
                      return (
                        <View key={vc.id}>
                          <Pressable
                            onPress={() => onToggleVoice(vc)}
                            style={[
                              styles.chRow,
                              joined && { backgroundColor: colors.bgRaised },
                            ]}
                          >
                            <Volume2
                              size={15}
                              color={joined ? colors.positive : colors.inkMuted}
                            />
                            <Text
                              style={[
                                styles.chName,
                                { color: joined ? colors.positive : colors.inkSecondary },
                              ]}
                              numberOfLines={1}
                            >
                              {vc.name}
                            </Text>
                            {joined ? (
                              <Text style={[styles.liveTag, { color: colors.positive }]}>
                                Live
                              </Text>
                            ) : null}
                          </Pressable>
                          {peers.map((p) => (
                            <Text
                              key={p.socketId}
                              style={[styles.voicePeerLine, { color: colors.inkMuted }]}
                            >
                              • {usersMap[p.userId]?.name || 'Member'}
                            </Text>
                          ))}
                        </View>
                      );
                    })}
                  </>
                )}
              </ScrollView>

              {/* Bottom User Status + Settings Strip */}
              <View
                style={[
                  styles.userFooter,
                  { backgroundColor: colors.bgBase, borderTopColor: colors.hairline },
                ]}
              >
                <Pressable
                  onPress={() => {
                    if (onOpenProfile) {
                      animateAndClose();
                      setTimeout(onOpenProfile, 120);
                    } else {
                      onCycleStatus();
                    }
                  }}
                  android_ripple={null}
                  style={styles.userIdentity}
                  hitSlop={4}
                >
                  <View
                    style={[
                      styles.avatarSmall,
                      {
                        backgroundColor: colors.bgCard,
                        borderColor: currentUser?.tone || colors.accent,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarSmallText,
                        { color: colors.inkPrimary, fontSize: currentUser?.avatarIcon ? 14 : 11 },
                      ]}
                    >
                      {currentUser?.avatarIcon || currentUser?.initials || 'U'}
                    </Text>
                    <View
                      style={[
                        styles.avatarStatusBadge,
                        { backgroundColor: statusColor(userStatus), borderColor: colors.bgBase },
                      ]}
                    />
                  </View>
                  <View style={styles.footerTextWrap}>
                    <Text
                      style={[styles.footerName, { color: currentUser?.tone || colors.inkPrimary }]}
                      numberOfLines={1}
                    >
                      {currentUser?.name}
                    </Text>
                    <Text
                      style={[styles.footerStatus, { color: statusColor(userStatus) }]}
                      numberOfLines={1}
                    >
                      {userStatus}
                    </Text>
                  </View>
                </Pressable>

                <Pressable onPress={onToggleMuted} style={styles.footerIconBtn} hitSlop={6}>
                  {muted ? (
                    <MicOff size={16} color={colors.negative} />
                  ) : (
                    <Mic size={16} color={colors.inkSecondary} />
                  )}
                </Pressable>
                <Pressable onPress={onToggleDeafened} style={styles.footerIconBtn} hitSlop={6}>
                  {deafened ? (
                    <HeadphoneOff size={16} color={colors.negative} />
                  ) : (
                    <Headphones size={16} color={colors.inkSecondary} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => {
                    animateAndClose();
                    setTimeout(onOpenSettings, 120);
                  }}
                  style={styles.footerIconBtn}
                  hitSlop={6}
                >
                  <Settings size={16} color={colors.inkPrimary} />
                </Pressable>
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  drawerPanel: {
    height: '100%',
    borderRightWidth: 1,
    elevation: 16,
  },
  columnsWrap: { flex: 1, flexDirection: 'row' },
  railWrap: { width: 64, flexShrink: 0, flexGrow: 0, borderRightWidth: 1 },
  railScroll: { flex: 1 },
  railContent: { alignItems: 'center', paddingVertical: 10, gap: 10 },
  railItemBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railHomeTile: { padding: 5 },
  railLogoImg: { width: '100%', height: '100%' },
  railDivider: { width: 28, height: 1, marginVertical: 2 },
  railInitials: { fontSize: 13, fontWeight: '700' },
  railAddBtn: { borderStyle: 'dashed', borderRadius: 22 },
  channelsCol: { flex: 1, minWidth: 0 },
  panelHeader: {
    height: 48,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  panelTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  closeBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  searchBtn: {
    margin: 12,
    marginBottom: 4,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBtnText: { fontSize: 12, flex: 1 },
  chScroll: { flex: 1, paddingHorizontal: 12, paddingTop: 10 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  chRow: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  chName: { fontSize: 14, fontWeight: '500', flex: 1 },
  liveTag: { fontSize: 11, fontWeight: '600' },
  voicePeerLine: { fontSize: 12, paddingLeft: 28, paddingVertical: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dmEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  dmEmptyText: { fontSize: 13, fontWeight: '500' },
  dmMainHit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, paddingVertical: 6 },
  dmDeleteBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  userFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 2,
  },
  userIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 4,
  },
  footerTextWrap: { flex: 1, minWidth: 0 },
  avatarSmall: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmallText: { fontSize: 11, fontWeight: '700' },
  avatarStatusBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  footerName: { fontSize: 12, fontWeight: '600' },
  footerStatus: { fontSize: 10, textTransform: 'capitalize', fontWeight: '600' },
  footerIconBtn: {
    width: 30,
    height: 30,
    flexShrink: 0,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
