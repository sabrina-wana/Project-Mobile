/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Root Layout for Expo Router
 *
 * Milestone 2 & 4 (Pertemuan 10 & 12):
 * - Membungkus root dengan `SafeAreaProvider` secara eksplisit.
 * - Menjalankan hidrasi sesi terenkripsi (`hydrate`) sekali saat aplikasi dimulai
 *   dan menampilkan Skeleton Loader sampai `isHydrated` bernilai `true`.
 * - Mendaftarkan rute `index` dan `security` (Layar Sesi & Keamanan).
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCard } from '../components/SkeletonCard';
import { SkeletonStats } from '../components/SkeletonStats';
import { useSessionStore } from '../store/useSessionStore';

export default function RootLayout() {
  const isHydrated = useSessionStore((state) => state.isHydrated);
  const hydrate = useSessionStore((state) => state.hydrate);

  useEffect(() => {
    let isMounted = true;

    const initializeSession = async () => {
      if (!isMounted) return;
      await hydrate();
    };

    initializeSession();

    return () => {
      isMounted = false;
    };
  }, [hydrate]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {!isHydrated ? (
        <SafeAreaView
          edges={['top', 'left', 'right', 'bottom']}
          style={styles.hydrationSafeArea}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.hydrationScroll}
          >
            <View style={styles.hydrationHeaderStub} />
            <SkeletonStats />
            <View style={styles.hydrationCardList}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          </ScrollView>
        </SafeAreaView>
      ) : (
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: '#0284C7',
            },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: {
              fontWeight: '700',
            },
          }}
        >
          <Stack.Screen
            name="index"
            options={{
              title: 'Civic Pulse (SDG 11)',
            }}
          />
          <Stack.Screen
            name="security"
            options={{
              title: 'Sesi & Keamanan',
            }}
          />
        </Stack>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  hydrationSafeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  hydrationScroll: {
    paddingBottom: 24,
  },
  hydrationHeaderStub: {
    height: 76,
    backgroundColor: '#0284C7',
    marginBottom: 4,
  },
  hydrationCardList: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
});
