/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Frontend & Performance Specialist: Naila (Anggota 2)
 *
 * SkeletonStats Component (Milestone 4)
 * Shimmer placeholder menyerupai StatsOverview agar layout dashboard stabil saat loading awal.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const STAT_PLACEHOLDERS = [0, 1, 2, 3];

const SkeletonStatsComponent: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const shimmerOpacity = useSharedValue(0.45);

  useEffect(() => {
    if (reduceMotion) {
      shimmerOpacity.value = 0.7;
      return () => {
        cancelAnimation(shimmerOpacity);
      };
    }

    shimmerOpacity.value = withRepeat(
      withTiming(0.9, { duration: 850 }),
      -1,
      true
    );

    return () => {
      cancelAnimation(shimmerOpacity);
    };
  }, [reduceMotion, shimmerOpacity]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: shimmerOpacity.value,
  }));

  return (
    <View
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel="Memuat ringkasan status laporan"
      style={styles.container}
    >
      <View style={styles.headerRow}>
        <Animated.View style={[styles.titleSkeleton, shimmerStyle]} />
        <Animated.View style={[styles.hintSkeleton, shimmerStyle]} />
      </View>

      <View style={styles.grid}>
        {STAT_PLACEHOLDERS.map((index) => (
          <View key={index} style={styles.statBox}>
            <Animated.View style={[styles.iconSkeleton, shimmerStyle]} />
            <Animated.View style={[styles.numberSkeleton, shimmerStyle]} />
            <Animated.View style={[styles.labelSkeleton, shimmerStyle]} />
          </View>
        ))}
      </View>
    </View>
  );
};

export const SkeletonStats = React.memo(SkeletonStatsComponent);

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  titleSkeleton: {
    width: 150,
    height: 14,
    borderRadius: 5,
    backgroundColor: '#CBD5E1',
  },
  hintSkeleton: {
    width: 90,
    height: 12,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
  },
  grid: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  iconSkeleton: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E2E8F0',
    marginBottom: 6,
  },
  numberSkeleton: {
    width: 28,
    height: 18,
    borderRadius: 5,
    backgroundColor: '#CBD5E1',
    marginBottom: 4,
  },
  labelSkeleton: {
    width: 44,
    height: 11,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
  },
});
