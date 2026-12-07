/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 & 4 (Pertemuan 11-12)
 *
 * OfflineBanner Component
 * Banner status non-intrusif di aliran layout normal (tidak menutupi konten)
 * dengan animasi transisi UI-thread (FadeInDown/FadeOutUp) yang menghormati Reduce Motion.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
  useReducedMotion,
} from 'react-native-reanimated';

export interface OfflineBannerProps {
  isOffline: boolean;
}

const OfflineBannerComponent: React.FC<OfflineBannerProps> = ({ isOffline }) => {
  const reduceMotion = useReducedMotion();

  if (!isOffline) {
    return null;
  }

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(220)}
      exiting={reduceMotion ? undefined : FadeOutUp.duration(180)}
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel="Mode offline aktif. Menampilkan data tersimpan dan pembaruan real-time dijeda."
      style={styles.banner}
    >
      <View style={styles.dot} />
      <View style={styles.textWrapper}>
        <Text style={styles.title}>Mode offline</Text>
        <Text style={styles.subtitle}>
          Menampilkan data tersimpan • Pembaruan real-time dijeda
        </Text>
      </View>
    </Animated.View>
  );
};

export const OfflineBanner = React.memo(OfflineBannerComponent);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D97706',
    marginRight: 10,
  },
  textWrapper: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  subtitle: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
});
