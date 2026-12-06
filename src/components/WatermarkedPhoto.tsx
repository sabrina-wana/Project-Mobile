/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Komponen Foto Ber-Watermark Koordinat & Waktu oleh Dilla (Anggota 3)
 *
 * Merender foto dengan overlay teks "lat, lng • tanggal jam" di pojok bawah
 * serta menyediakan helper capture menggunakan react-native-view-shot (JPG, 0.9).
 */

import React, { forwardRef, useEffect, useMemo, useState } from 'react';
import {
  Image,
  ImageStyle,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

export interface WatermarkedPhotoProps {
  uri: string;
  latitude: number;
  longitude: number;
  timestamp: string | number;
  offscreen?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  onImageLoad?: () => void;
  onImageError?: () => void;
}

const OFFSCREEN_CAPTURE_WIDTH = 1080;
const MAX_OFFSCREEN_CAPTURE_HEIGHT = 1920;

const formatWatermarkTimestamp = (timestamp: string | number): string => {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return String(timestamp);
  }

  const dateText = date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const timeText = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return `${dateText} ${timeText}`;
};

/**
 * Mengambil snapshot gambar dari ref WatermarkedPhoto dalam format JPG (quality 0.9).
 */
export const captureWatermarkedPhoto = async (
  viewRef: React.RefObject<View | null>
): Promise<string> => {
  if (!viewRef.current) {
    throw new Error('Referensi tampilan WatermarkedPhoto belum siap di-capture.');
  }

  return captureRef(viewRef, {
    format: 'jpg',
    quality: 0.9,
    result: 'tmpfile',
  });
};

const WatermarkedPhotoComponent = forwardRef<View, WatermarkedPhotoProps>(
  (
    {
      uri,
      latitude,
      longitude,
      timestamp,
      offscreen = false,
      style,
      imageStyle,
      onImageLoad,
      onImageError,
    },
    ref
  ) => {
    const [imageDimensions, setImageDimensions] = useState<{
      uri: string;
      width: number;
      height: number;
    } | null>(null);
    const [inlineCanvasWidth, setInlineCanvasWidth] = useState(0);

    useEffect(() => {
      let isActive = true;
      setImageDimensions(null);

      Image.getSize(
        uri,
        (width, height) => {
          if (isActive && width > 0 && height > 0) {
            setImageDimensions({ uri, width, height });
          }
        },
        () => {
          if (isActive) {
            onImageError?.();
          }
        }
      );

      return () => {
        isActive = false;
      };
    }, [onImageError, uri]);

    const dimensions =
      imageDimensions?.uri === uri ? imageDimensions : undefined;
    const canvasWidth = offscreen
      ? OFFSCREEN_CAPTURE_WIDTH
      : inlineCanvasWidth;
    const offscreenHeight = dimensions
      ? Math.min(
          (OFFSCREEN_CAPTURE_WIDTH * dimensions.height) / dimensions.width,
          MAX_OFFSCREEN_CAPTURE_HEIGHT
        )
      : 0;

    const watermarkText = useMemo(() => {
      const formattedLat = latitude.toFixed(6);
      const formattedLng = longitude.toFixed(6);
      const formattedTime = formatWatermarkTimestamp(timestamp);
      return `${formattedLat}, ${formattedLng} • ${formattedTime}`;
    }, [latitude, longitude, timestamp]);

    const content = (
      <View
        ref={ref}
        collapsable={false}
        style={[
          styles.container,
          offscreen
            ? [styles.offscreenCanvas, { height: offscreenHeight }]
            : [
                styles.inlineCanvas,
                dimensions
                  ? { aspectRatio: dimensions.width / dimensions.height }
                  : null,
              ],
          style,
        ]}
        onLayout={
          offscreen
            ? undefined
            : (event) => setInlineCanvasWidth(event.nativeEvent.layout.width)
        }
      >
        {dimensions ? (
          <Image
            source={{ uri }}
            resizeMode="contain"
            fadeDuration={0}
            onLoad={onImageLoad}
            onError={onImageError}
            style={[styles.image, imageStyle]}
          />
        ) : null}
        <View
          style={[
            styles.overlayBadge,
            offscreen ? styles.overlayBadgeLarge : styles.overlayBadgeCompact,
          ]}
        >
          <Text
            style={[
              styles.overlayText,
              offscreen ? styles.overlayTextLarge : styles.overlayTextCompact,
              canvasWidth > 0
                ? {
                    fontSize: canvasWidth * (offscreen ? 24 / 1080 : 12 / 300),
                    lineHeight: canvasWidth * (offscreen ? 32 / 1080 : 16 / 300),
                  }
                : null,
            ]}
            numberOfLines={2}
          >
            {watermarkText}
          </Text>
        </View>
      </View>
    );

    if (offscreen) {
      return (
        <View pointerEvents="none" style={styles.offscreenWrapper}>
          {content}
        </View>
      );
    }

    return content;
  }
);

WatermarkedPhotoComponent.displayName = 'WatermarkedPhoto';

export const WatermarkedPhoto = React.memo(WatermarkedPhotoComponent);

const styles = StyleSheet.create({
  offscreenWrapper: {
    position: 'absolute',
    left: -10000,
    top: 0,
    opacity: 1,
  },
  container: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  inlineCanvas: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 12,
  },
  offscreenCanvas: {
    width: OFFSCREEN_CAPTURE_WIDTH,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlayBadge: {
    position: 'absolute',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 8,
  },
  overlayBadgeCompact: {
    left: 10,
    right: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  overlayBadgeLarge: {
    left: 24,
    bottom: 24,
    maxWidth: OFFSCREEN_CAPTURE_WIDTH - 48,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  overlayText: {
    color: '#F8FAFC',
    fontWeight: '600',
  },
  overlayTextCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  overlayTextLarge: {
    fontSize: 24,
    lineHeight: 32,
  },
});
