/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Root Layout for Expo Router
 *
 * Milestone 2 (Pertemuan 10):
 * Menjalankan hidrasi sesi terenkripsi (`hydrate`) sekali saat aplikasi dimulai
 * dan menahan render konten utama sampai `isHydrated` bernilai `true`.
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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

  if (!isHydrated) {
    return (
      <View style={styles.hydrationContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#0284C7" />
        <Text style={styles.hydrationText}>Memulihkan sesi aman...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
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
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  hydrationContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    padding: 24,
  },
  hydrationText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
});
