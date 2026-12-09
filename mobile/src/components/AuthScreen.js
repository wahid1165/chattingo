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
import { ArrowRight, Check, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDefaultApiUrl, mobileApi } from '../api';
import { DARK_COLORS } from '../theme';

const LOGO_IMG = require('../../assets/logo.png');

export default function AuthScreen({ initialApiUrl, colors = DARK_COLORS, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('guest'); // 'guest' | 'login' | 'register'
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
      const cleanUrl = initialApiUrl || getDefaultApiUrl();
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
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.hairlineStrong,
            transform: [{ translateX: shakeX }],
          },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <Image source={LOGO_IMG} style={styles.markLogo} resizeMode="contain" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.inkPrimary }]}>Chattingo</Text>
            <Text style={[styles.subtitle, { color: colors.inkSecondary }]}>
              Servers, DMs, and live WebRTC voice
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.tabs,
            { backgroundColor: colors.bgBase, borderColor: colors.hairline },
          ]}
        >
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
              style={[
                styles.tab,
                mode === tab.id && { backgroundColor: colors.bgRaised },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: mode === tab.id ? colors.inkPrimary : colors.inkMuted },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode !== 'login' && (
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.inkSecondary }]}>Display name</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgBase,
                  borderColor: colors.hairlineStrong,
                  color: colors.inkPrimary,
                },
              ]}
              value={name}
              onChangeText={setName}
              placeholder={mode === 'guest' ? 'Wahid Mobile' : 'Your full name'}
              placeholderTextColor={colors.inkMuted}
            />
          </View>
        )}

        {mode !== 'guest' && (
          <>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.inkSecondary }]}>Email</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgBase,
                    borderColor: colors.hairlineStrong,
                    color: colors.inkPrimary,
                  },
                ]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                placeholderTextColor={colors.inkMuted}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.inkSecondary }]}>Password</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgBase,
                    borderColor: colors.hairlineStrong,
                    color: colors.inkPrimary,
                  },
                ]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="4+ characters"
                placeholderTextColor={colors.inkMuted}
              />
            </View>
          </>
        )}

        {error ? (
          <Text
            style={[
              styles.errorText,
              { color: colors.negative, backgroundColor: colors.negativeSoft },
            ]}
          >
            {error}
          </Text>
        ) : null}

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
            style={[styles.submitBtn, { backgroundColor: colors.accent }]}
          >
            {mode === 'guest' ? (
              <User size={16} color={colors.accentInk} />
            ) : (
              <Check size={16} color={colors.accentInk} />
            )}
            <Text style={[styles.submitText, { color: colors.accentInk }]}>
              {busy
                ? 'Connecting'
                : mode === 'guest'
                ? 'Enter Chattingo'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </Text>
            <ArrowRight size={16} color={colors.accentInk} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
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
    backgroundColor: '#efe9de',
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markLogo: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    gap: 3,
  },
  tab: {
    flex: 1,
    height: 34,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  errorText: {
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
  },
  submitBtn: {
    height: 44,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
