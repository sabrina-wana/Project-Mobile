/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead System Architect & Security Engineer: Sabrina (Anggota 1)
 *
 * Layar "Sesi & Keamanan" (Milestone 4 - Pertemuan 12)
 * - Mendemonstrasikan penyimpanan sesi hardware-backed via `useSessionStore` + `secureStorage`.
 * - Menggunakan data simulasi DUMMY (`dummy-token-demo`, `Warga Demo`, `3507000000001234`).
 * - Nilai token mentah dan NIK mentah TIDAK PERNAH ditampilkan di UI.
 */

import React, { useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCard } from '../components/SkeletonCard';
import { useSessionStore } from '../store/useSessionStore';
import { SignInPayload } from '../types/session';

const DEMO_SIMULATION_CREDENTIALS: SignInPayload = {
  token: 'dummy-token-demo',
  profile: {
    id: 'demo-citizen-001',
    name: 'Warga Demo',
    role: 'citizen',
    isAnonymous: false,
  },
  nik: '3507000000001234',
};

const SPRING_CONFIG = { damping: 16, stiffness: 280, mass: 0.6 };

interface SessionStatusRowProps {
  label: string;
  value: string;
  badgeText: string;
  isActive?: boolean;
}

const SessionStatusRow = React.memo<SessionStatusRowProps>(
  ({ label, value, badgeText, isActive = false }) => {
    return (
      <View
        accessible={true}
        accessibilityRole="text"
        accessibilityLabel={`${label}: ${value}`}
        style={styles.statusRow}
      >
        <View style={styles.statusRowMain}>
          <Text style={styles.statusLabel}>{label}</Text>
          <Text style={styles.statusValue}>{value}</Text>
        </View>
        <View
          style={[
            styles.statusPill,
            isActive ? styles.statusPillActive : styles.statusPillIdle,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              isActive
                ? styles.statusPillTextActive
                : styles.statusPillTextIdle,
            ]}
          >
            {badgeText}
          </Text>
        </View>
      </View>
    );
  }
);

SessionStatusRow.displayName = 'SessionStatusRow';

export default function SecuritySessionScreen() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const isWideOrLandscape = width > height || width >= 768;

  // Precision Zustand selectors
  const token = useSessionStore((state) => state.token);
  const profile = useSessionStore((state) => state.profile);
  const nikMasked = useSessionStore((state) => state.nikMasked);
  const isHydrated = useSessionStore((state) => state.isHydrated);
  const error = useSessionStore((state) => state.error);
  const signIn = useSessionStore((state) => state.signIn);
  const signOut = useSessionStore((state) => state.signOut);
  const clearError = useSessionStore((state) => state.clearError);

  const [isBusy, setIsBusy] = useState(false);

  const loginScale = useSharedValue(1);
  const logoutScale = useSharedValue(1);

  const loginAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: loginScale.value }],
  }));
  const logoutAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoutScale.value }],
  }));

  const handleLoginPressIn = useCallback(() => {
    if (!reduceMotion && !isBusy) {
      loginScale.value = withSpring(0.96, SPRING_CONFIG);
    }
  }, [isBusy, loginScale, reduceMotion]);

  const handleLoginPressOut = useCallback(() => {
    if (!reduceMotion) {
      loginScale.value = withSpring(1, SPRING_CONFIG);
    }
  }, [loginScale, reduceMotion]);

  const handleLogoutPressIn = useCallback(() => {
    if (!reduceMotion && !isBusy) {
      logoutScale.value = withSpring(0.96, SPRING_CONFIG);
    }
  }, [isBusy, logoutScale, reduceMotion]);

  const handleLogoutPressOut = useCallback(() => {
    if (!reduceMotion) {
      logoutScale.value = withSpring(1, SPRING_CONFIG);
    }
  }, [logoutScale, reduceMotion]);

  const handleSimulatedLogin = useCallback(async () => {
    setIsBusy(true);
    clearError();
    try {
      await signIn(DEMO_SIMULATION_CREDENTIALS);
    } finally {
      setIsBusy(false);
    }
  }, [clearError, signIn]);

  const handleSignOut = useCallback(async () => {
    setIsBusy(true);
    try {
      await signOut();
    } finally {
      setIsBusy(false);
    }
  }, [signOut]);

  const hasStoredToken = Boolean(token);
  const tokenStatusText = hasStoredToken
    ? 'tersimpan (terenkripsi)'
    : 'tidak ada';
  const nikStatusText = nikMasked ?? 'tidak ada';
  const nameStatusText = profile?.name ?? 'belum masuk';
  const hydrateStatusText = isHydrated ? 'selesai' : 'memuat';

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardWrapper}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            isWideOrLandscape && styles.scrollContentWide,
          ]}
        >
          <View style={styles.headerCard}>
            <Text style={styles.headerTag}>KEAMANAN PERANGKAT • SUB-CPMK 8</Text>
            <Text style={styles.headerTitle}>Sesi & Penyimpanan Aman</Text>
            <Text style={styles.headerSubtitle}>
              Kredensial simulasi disimpan ke brankas terenkripsi perangkat
              (WHEN_UNLOCKED_THIS_DEVICE_ONLY) tanpa pernah menulis token atau
              NIK mentah ke AsyncStorage maupun UI.
            </Text>
          </View>

          {!isHydrated ? (
            <SkeletonCard />
          ) : (
            <View
              style={[
                styles.gridContainer,
                isWideOrLandscape && styles.gridContainerWide,
              ]}
            >
              {/* Panel Status Sesi */}
              <View
                style={[
                  styles.panelCard,
                  isWideOrLandscape && styles.panelCardColumn,
                ]}
              >
                <Text style={styles.panelTitle}>Status Sesi Terenkripsi</Text>

                <SessionStatusRow
                  label="Token"
                  value={tokenStatusText}
                  badgeText={hasStoredToken ? '✓ Aman' : 'Kosong'}
                  isActive={hasStoredToken}
                />
                <SessionStatusRow
                  label="NIK"
                  value={nikStatusText}
                  badgeText={nikMasked ? 'Masked' : 'Kosong'}
                  isActive={Boolean(nikMasked)}
                />
                <SessionStatusRow
                  label="Nama"
                  value={nameStatusText}
                  badgeText={profile?.name ? 'Aktif' : 'Anonim'}
                  isActive={Boolean(profile?.name)}
                />
                <SessionStatusRow
                  label="Hydrate"
                  value={hydrateStatusText}
                  badgeText={isHydrated ? '✓ Siap' : 'Proses'}
                  isActive={isHydrated}
                />

                {error ? (
                  <View
                    accessible={true}
                    accessibilityRole="alert"
                    style={styles.errorBox}
                  >
                    <Text style={styles.errorTitle}>⚠ Peringatan Keamanan</Text>
                    <Text style={styles.errorMessage}>{error}</Text>
                    <TouchableOpacity
                      onPress={clearError}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel="Tutup pesan kesalahan sesi"
                      style={styles.errorDismissButton}
                    >
                      <Text style={styles.errorDismissText}>Tutup</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {/* Panel Aksi Simulasi */}
              <View
                style={[
                  styles.panelCard,
                  isWideOrLandscape && styles.panelCardColumn,
                ]}
              >
                <Text style={styles.panelTitle}>Kontrol Sesi (Simulasi)</Text>
                <Text style={styles.simulationHint}>
                  Mode demo menggunakan identitas fiktif "Warga Demo" dengan NIK
                  tersamar sebelum ditampilkan ke layar.
                </Text>

                <Animated.View style={loginAnimatedStyle}>
                  <Pressable
                    onPress={handleSimulatedLogin}
                    onPressIn={handleLoginPressIn}
                    onPressOut={handleLoginPressOut}
                    disabled={isBusy}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel="Simulasi Login dengan akun demo"
                    accessibilityState={{ disabled: isBusy }}
                    style={[
                      styles.primaryButton,
                      isBusy && styles.buttonDisabled,
                    ]}
                  >
                    <Text style={styles.primaryButtonText}>
                      {isBusy ? 'Memproses...' : '🔐 Simulasi Login'}
                    </Text>
                  </Pressable>
                </Animated.View>

                <Animated.View style={logoutAnimatedStyle}>
                  <Pressable
                    onPress={handleSignOut}
                    onPressIn={handleLogoutPressIn}
                    onPressOut={handleLogoutPressOut}
                    disabled={isBusy || !hasStoredToken}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel="Keluar dan hapus sesi terenkripsi"
                    accessibilityState={{ disabled: isBusy || !hasStoredToken }}
                    style={[
                      styles.secondaryButton,
                      (isBusy || !hasStoredToken) && styles.buttonDisabled,
                    ]}
                  >
                    <Text style={styles.secondaryButtonText}>Keluar</Text>
                  </Pressable>
                </Animated.View>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardWrapper: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  scrollContentWide: {
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },
  headerCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  headerTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#CBD5E1',
    lineHeight: 18,
    marginTop: 6,
  },
  gridContainer: {
    gap: 14,
  },
  gridContainerWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  panelCardColumn: {
    flex: 1,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  statusRowMain: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  statusPillIdle: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: '#166534',
  },
  statusPillTextIdle: {
    color: '#475569',
  },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 12,
  },
  errorTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#991B1B',
  },
  errorMessage: {
    fontSize: 12,
    color: '#7F1D1D',
    marginTop: 4,
    lineHeight: 17,
  },
  errorDismissButton: {
    alignSelf: 'flex-end',
    marginTop: 8,
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  errorDismissText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  simulationHint: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 14,
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: '#0369A1',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryButton: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
});
