import React, { useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowRight, Check, Server, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mobileApi, saveApiUrl } from '../api';
import { COLORS } from '../theme';

const LOGO_IMG = require('../../assets/logo.png');

export default function AuthScreen({ initialApiUrl, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('guest'); // 'guest' | 'login' | 'register'
  const [serverUrl, setServerUrl] = useState(initialApiUrl);
  const [showServerUrl, setShowServerUrl] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const shakeX = useRef(new Animated.Value(0)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  const triggerShake = (msg) => {
    setError(msg);
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -7, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  };

  const handleSubmit = async () => {
    setError('');
    setBusy(true);
    try {
      const cleanUrl = await saveApiUrl(serverUrl);
      let result;
      if (mode === 'guest') {
        result = await mobileApi.guest(cleanUrl, { name: name.trim() || 'Mobile Guest' });
      } else if (mode === 'login') {
        if (!email.trim() || !password) {
          setBusy(false);
          return triggerShake('Enter your email and password');
        }
        result = await mobileApi.login(cleanUrl, { email: email.trim(), password });
      } else {
        if (name.trim().length < 2 || !email.includes('@') || password.length < 4) {
          setBusy(false);
          return triggerShake('Name, valid email, and 4+ char password required');
        }
        result = await mobileApi.register(cleanUrl, {
          name: name.trim(),
          email: email.trim(),
          password,
        });
      }
      onAuthenticated({ ...result, apiUrl: cleanUrl });
    } catch (err) {
      triggerShake(err.message || 'Could not reach server');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.shell,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <Animated.View style={[styles.card, { transform: [{ translateX: shakeX }] }]}>
        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <Image source={LOGO_IMG} style={styles.markLogo} resizeMode="contain" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Chattingo</Text>
            <Text style={styles.subtitle}>Mobile app synced with Web</Text>
          </View>
          <Pressable
            onPress={() => setShowServerUrl((v) => !v)}
            style={styles.serverChip}
          >
            <Server size={14} color={COLORS.inkSecondary} />
            <Text style={styles.serverChipText}>URL</Text>
          </Pressable>
        </View>

        {showServerUrl && (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Backend Server URL</Text>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.25:4000"
              placeholderTextColor={COLORS.inkMuted}
            />
          </View>
        )}

        <View style={styles.tabs}>
          {[
            { id: 'guest', label: 'Quick join' },
            { id: 'login', label: 'Sign in' },
            { id: 'register', label: 'Create account' },
          ].map((tab) => (
            <Pressable
              key={tab.id}
              onPress={() => {
                setMode(tab.id);
                setError('');
              }}
              style={[styles.tab, mode === tab.id && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === tab.id && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode !== 'login' && (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Display name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={mode === 'guest' ? 'Wahid Mobile' : 'Your full name'}
              placeholderTextColor={COLORS.inkMuted}
            />
          </View>
        )}

        {mode !== 'guest' && (
          <>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                placeholderTextColor={COLORS.inkMuted}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="4+ characters"
                placeholderTextColor={COLORS.inkMuted}
              />
            </View>
          </>
        )}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <Pressable
            onPressIn={() =>
              Animated.spring(btnScale, { toValue: 0.94, useNativeDriver: true }).start()
            }
            onPressOut={() =>
              Animated.spring(btnScale, {
                toValue: 1,
                friction: 4,
                tension: 160,
                useNativeDriver: true,
              }).start()
            }
            onPress={handleSubmit}
            disabled={busy}
            style={styles.submitBtn}
          >
            {mode === 'guest' ? (
              <User size={16} color={COLORS.accentInk} />
            ) : (
              <Check size={16} color={COLORS.accentInk} />
            )}
            <Text style={styles.submitText}>
              {busy
                ? 'Connecting'
                : mode === 'guest'
                ? 'Enter Chattingo'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </Text>
            <ArrowRight size={16} color={COLORS.accentInk} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: COLORS.bgBase,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    padding: 20,
    gap: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mark: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.inkPrimary,
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markLogo: {
    width: '100%',
    height: '100%',
  },
  title: {
    color: COLORS.inkPrimary,
    fontSize: 20,
    fontWeight: '600',
  },
  subtitle: {
    color: COLORS.inkSecondary,
    fontSize: 12,
  },
  serverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.bgRaised,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  serverChipText: {
    color: COLORS.inkSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgBase,
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    gap: 3,
  },
  tab: {
    flex: 1,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: COLORS.bgRaised,
  },
  tabText: {
    color: COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  tabTextActive: {
    color: COLORS.inkPrimary,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    height: 42,
    borderRadius: 8,
    backgroundColor: COLORS.bgBase,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.inkPrimary,
    fontSize: 14,
  },
  errorText: {
    color: COLORS.negative,
    backgroundColor: COLORS.negativeSoft,
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
  },
  submitBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    color: COLORS.accentInk,
    fontSize: 14,
    fontWeight: '600',
  },
});
