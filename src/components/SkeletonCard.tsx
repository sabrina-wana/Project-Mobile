/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Frontend & Performance Specialist: Naila (Anggota 2)
 *
 * SkeletonCard Component (Milestone 4)
 * Shimmer placeholder ringan di UI thread (react-native-reanimated)
 * dengan bentuk menyerupai ReportCard agar layout tidak melompat saat data masuk.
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

export interface SkeletonCardProps {
  compact?: boolean;
}

const SHIMMER_MIN_OPACITY = 0.45;
const SHIMMER_MAX_OPACITY = 0.9;

const SkeletonCardComponent: React.FC<SkeletonCardProps> = ({
  compact = false,
}) => {
  const reduceMotion = useReducedMotion();
  const shimmerOpacity = useSharedValue(SHIMMER_MIN_OPACITY);

  useEffect(() => {
    if (reduceMotion) {
      shimmerOpacity.value = 0.7;
      return () => {
        cancelAnimation(shimmerOpacity);
      };
    }

    shimmerOpacity.value = withRepeat(
      withTiming(SHIMMER_MAX_OPACITY, { duration: 850 }),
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
      accessibilityLabel="Memuat kartu laporan"
      style={[styles.card, compact && styles.cardCompact]}
    >
      <View style={styles.headerRow}>
        <View style={styles.badgeGroup}>
          <Animated.View style={[styles.badgeSkeleton, shimmerStyle]} />
          <Animated.View style={[styles.urgencySkeleton, shimmerStyle]} />
        </View>
        <Animated.View style={[styles.statusSkeleton, shimmerStyle]} />
      </View>

      <Animated.View style={[styles.titleSkeleton, shimmerStyle]} />
      <Animated.View style={[styles.lineSkeletonLong, shimmerStyle]} />
      <Animated.View style={[styles.lineSkeletonShort, shimmerStyle]} />

      <Animated.View style={[styles.locationBoxSkeleton, shimmerStyle]} />

      <View style={styles.footerRow}>
        <Animated.View style={[styles.timestampSkeleton, shimmerStyle]} />
        <Animated.View style={[styles.actionSkeleton, shimmerStyle]} />
      </View>
    </View>
  );
};

export const SkeletonCard = React.memo(SkeletonCardComponent);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardCompact: {
    minWidth: '47%',
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  badgeSkeleton: {
    width: 96,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  urgencySkeleton: {
    width: 62,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  statusSkeleton: {
    width: 72,
    height: 22,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  titleSkeleton: {
    width: '78%',
    height: 18,
    borderRadius: 6,
    backgroundColor: '#CBD5E1',
    marginBottom: 8,
  },
  lineSkeletonLong: {
    width: '100%',
    height: 13,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
    marginBottom: 6,
  },
  lineSkeletonShort: {
    width: '65%',
    height: 13,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  locationBoxSkeleton: {
    width: '100%',
    height: 46,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    marginBottom: 12,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  timestampSkeleton: {
    width: 110,
    height: 12,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
  },
  actionSkeleton: {
    width: 76,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
});
