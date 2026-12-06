/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Hook Pengambilan Foto Laporan Ber-Watermark & Penyimpanan Vault oleh Dilla (Anggota 3)
 *
 * Alur:
 * 1. Meminta izin kamera dan lokasi secara Just-In-Time (usePermissions).
 * 2. Mengambil foto via kamera (expo-image-picker) & koordinat GPS (timeout 10 detik + fallback).
 * 3. Merender WatermarkedPhoto, melakukan captureRef (JPG, 0.9), dan menyimpan ke fileVault.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import {
  captureWatermarkedPhoto,
  WatermarkedPhotoProps,
} from '../components/WatermarkedPhoto';
import { savePhoto, VaultError } from '../services/fileVault';
import { usePermissions } from './usePermissions';

const GPS_FIX_TIMEOUT_MS = 10000;
const WATERMARK_RENDER_TIMEOUT_MS = 5000;

export interface CapturedReportPhoto {
  uri: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

export interface GalleryReportPhoto extends CapturedReportPhoto {
  coordinateSource: 'exif' | 'device';
}

export interface WatermarkedPhotoRenderProps extends WatermarkedPhotoProps {
  ref: React.RefObject<View | null>;
}

export interface UseReportPhotoState {
  takePhoto: (reportId?: string) => Promise<CapturedReportPhoto | null>;
  pickFromGallery: (reportId?: string) => Promise<GalleryReportPhoto | null>;
  loading: boolean;
  error: string | null;
  watermarkProps: WatermarkedPhotoRenderProps | null;
  clearError: () => void;
}

interface SelectedReportPhoto {
  rawUri: string;
  latitude?: number;
  longitude?: number;
  timestamp?: string;
}

interface PendingRenderCallbacks {
  resolve: () => void;
  reject: (reason: Error) => void;
}

const generateFallbackReportId = (): string => {
  return `rep-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
};

const formatReportPhotoError = (err: unknown): string => {
  if (err instanceof VaultError) {
    if (err.code === 'STORAGE_FULL') {
      return 'Penyimpanan perangkat penuh. Kosongkan ruang penyimpanan sebelum mengambil foto.';
    }
    return err.message;
  }

  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }

  return 'Terjadi kesalahan saat mengambil dan menyimpan foto laporan.';
};

const getExifValue = (exif: unknown, key: string): unknown => {
  if (typeof exif !== 'object' || exif === null) {
    return undefined;
  }
  return (exif as Record<string, unknown>)[key];
};

const parseExifCoordinateValue = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (
    Array.isArray(value) &&
    value.length >= 3 &&
    value.slice(0, 3).every((part) => typeof part === 'number')
  ) {
    return (
      value[0] +
      value[1] / 60 +
      value[2] / 3600
    );
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

const getExifCoordinates = (
  exif: unknown
): { latitude: number; longitude: number } | undefined => {
  let latitude = parseExifCoordinateValue(getExifValue(exif, 'GPSLatitude'));
  let longitude = parseExifCoordinateValue(getExifValue(exif, 'GPSLongitude'));
  if (latitude === undefined || longitude === undefined) {
    return undefined;
  }

  const latitudeRef = getExifValue(exif, 'GPSLatitudeRef');
  const longitudeRef = getExifValue(exif, 'GPSLongitudeRef');
  if (latitudeRef === 'S') latitude = -Math.abs(latitude);
  if (longitudeRef === 'W') longitude = -Math.abs(longitude);

  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return undefined;
  }
  return { latitude, longitude };
};

const getExifTimestamp = (exif: unknown): string | undefined => {
  const rawTimestamp =
    getExifValue(exif, 'DateTimeOriginal') ??
    getExifValue(exif, 'DateTimeDigitized') ??
    getExifValue(exif, 'DateTime');
  if (typeof rawTimestamp !== 'string' || !rawTimestamp.trim()) {
    return undefined;
  }

  const normalizedTimestamp = rawTimestamp.replace(
    /^(\d{4}):(\d{2}):(\d{2})\s+/,
    '$1-$2-$3T'
  );
  const date = new Date(normalizedTimestamp);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/**
 * Hook untuk mengambil foto laporan lengkap dengan watermark GPS + waktu
 * dan menyimpannya ke Document Vault lokal.
 */
export const useReportPhoto = (): UseReportPhotoState => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watermarkProps, setWatermarkProps] =
    useState<WatermarkedPhotoRenderProps | null>(null);

  const { requestCamera, requestLocation } = usePermissions();

  const viewShotRef = useRef<View | null>(null);
  const isMountedRef = useRef(true);
  const pendingRenderRef = useRef<PendingRenderCallbacks | null>(null);
  const activeTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(
    new Set()
  );
  const activeFramesRef = useRef<Set<number>>(new Set());

  const scheduleTimeout = useCallback(
    (callback: () => void, delayMs: number): ReturnType<typeof setTimeout> => {
      const id = setTimeout(() => {
        activeTimeoutsRef.current.delete(id);
        callback();
      }, delayMs);
      activeTimeoutsRef.current.add(id);
      return id;
    },
    []
  );

  const cancelTrackedTimeout = useCallback(
    (id: ReturnType<typeof setTimeout> | undefined) => {
      if (id === undefined) return;
      clearTimeout(id);
      activeTimeoutsRef.current.delete(id);
    },
    []
  );

  const scheduleAnimationFrame = useCallback(
    (callback: () => void): number => {
      const frameId = requestAnimationFrame(() => {
        activeFramesRef.current.delete(frameId);
        callback();
      });
      activeFramesRef.current.add(frameId);
      return frameId;
    },
    []
  );

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;

      activeTimeoutsRef.current.forEach((timeoutId) => {
        clearTimeout(timeoutId);
      });
      activeTimeoutsRef.current.clear();

      activeFramesRef.current.forEach((frameId) => {
        cancelAnimationFrame(frameId);
      });
      activeFramesRef.current.clear();

      if (pendingRenderRef.current) {
        pendingRenderRef.current.reject(
          new Error('Komponen ditutup sebelum proses foto selesai.')
        );
        pendingRenderRef.current = null;
      }
    };
  }, []);

  const clearError = useCallback(() => {
    if (isMountedRef.current) {
      setError(null);
    }
  }, []);

  const getCurrentPositionWithTimeout = useCallback(
    async (timeoutMs: number): Promise<Location.LocationObject> => {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = scheduleTimeout(() => {
          reject(new Error(`Timeout fix GPS (${timeoutMs / 1000} detik)`));
        }, timeoutMs);
      });

      try {
        return await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          timeoutPromise,
        ]);
      } finally {
        cancelTrackedTimeout(timeoutId);
      }
    },
    [cancelTrackedTimeout, scheduleTimeout]
  );

  const resolveCoordinates = useCallback(async (): Promise<{
    latitude: number;
    longitude: number;
  }> => {
    const gpsEnabled = await Location.hasServicesEnabledAsync();
    if (!gpsEnabled) {
      throw new Error(
        'GPS perangkat dalam keadaan mati. Aktifkan layanan lokasi (GPS) lalu coba lagi.'
      );
    }

    try {
      const current = await getCurrentPositionWithTimeout(GPS_FIX_TIMEOUT_MS);
      return {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
    } catch (fixErr) {
      console.warn(
        '[useReportPhoto] Fix GPS pertama timeout/gagal, mencoba getLastKnownPositionAsync:',
        fixErr
      );

      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) {
        return {
          latitude: lastKnown.coords.latitude,
          longitude: lastKnown.coords.longitude,
        };
      }

      throw new Error(
        'Gagal memperoleh koordinat GPS (timeout 10 detik) dan lokasi terakhir tidak tersedia.'
      );
    }
  }, [getCurrentPositionWithTimeout]);

  const renderAndCaptureWatermark = useCallback(
    async (
      rawUri: string,
      latitude: number,
      longitude: number,
      timestamp: string
    ): Promise<string> => {
      let renderTimeoutId: ReturnType<typeof setTimeout> | undefined;

      try {
        await new Promise<void>((resolve, reject) => {
          pendingRenderRef.current = { resolve, reject };

          renderTimeoutId = scheduleTimeout(() => {
            if (pendingRenderRef.current) {
              pendingRenderRef.current = null;
              reject(
                new Error(
                  'Komponen WatermarkedPhoto belum terpasang atau gambar gagal dimuat tepat waktu.'
                )
              );
            }
          }, WATERMARK_RENDER_TIMEOUT_MS);

          const handleImageLoad = () => {
            scheduleAnimationFrame(() => {
              scheduleAnimationFrame(() => {
                if (pendingRenderRef.current) {
                  const callbacks = pendingRenderRef.current;
                  pendingRenderRef.current = null;
                  callbacks.resolve();
                }
              });
            });
          };

          const handleImageError = () => {
            if (pendingRenderRef.current) {
              const callbacks = pendingRenderRef.current;
              pendingRenderRef.current = null;
              callbacks.reject(
                new Error('Gagal memuat foto untuk proses watermark.')
              );
            }
          };

          if (isMountedRef.current) {
            setWatermarkProps({
              ref: viewShotRef,
              uri: rawUri,
              latitude,
              longitude,
              timestamp,
              offscreen: true,
              onImageLoad: handleImageLoad,
              onImageError: handleImageError,
            });
          } else {
            pendingRenderRef.current = null;
            reject(new Error('Komponen sudah tidak aktif.'));
          }
        });

        return await captureWatermarkedPhoto(viewShotRef);
      } finally {
        cancelTrackedTimeout(renderTimeoutId);
        pendingRenderRef.current = null;
      }
    },
    [cancelTrackedTimeout, scheduleAnimationFrame, scheduleTimeout]
  );

  const runPhotoWorkflow = useCallback(
    async (
      selectPhoto: () => Promise<SelectedReportPhoto>,
      reportId?: string
    ): Promise<GalleryReportPhoto | null> => {
      if (isMountedRef.current) {
        setLoading(true);
        setError(null);
      }

      try {
        const selectedPhoto = await selectPhoto();
        let { latitude, longitude } = selectedPhoto;
        const coordinateSource =
          latitude !== undefined && longitude !== undefined ? 'exif' : 'device';
        if (latitude === undefined || longitude === undefined) {
          const locationPermission = await requestLocation();
          if (locationPermission !== 'granted') {
            throw new Error(
              locationPermission === 'blocked'
                ? 'Izin lokasi diblokir. Aktifkan izin lokasi melalui Pengaturan aplikasi.'
                : 'Izin lokasi ditolak. Berikan izin lokasi agar koordinat foto dapat direkam.'
            );
          }
          ({ latitude, longitude } = await resolveCoordinates());
        }
        const timestamp = selectedPhoto.timestamp ?? new Date().toISOString();

        const watermarkedTempUri = await renderAndCaptureWatermark(
          selectedPhoto.rawUri,
          latitude,
          longitude,
          timestamp
        );

        const targetReportId = reportId?.trim() || generateFallbackReportId();
        const permanentUri = await savePhoto(watermarkedTempUri, targetReportId);

        return {
          uri: permanentUri,
          latitude,
          longitude,
          timestamp,
          coordinateSource,
        };
      } catch (err) {
        const errorMessage = formatReportPhotoError(err);
        console.warn('[useReportPhoto] Proses foto gagal:', err);

        if (isMountedRef.current) {
          setError(errorMessage);
        }

        return null;
      } finally {
        if (isMountedRef.current) {
          setWatermarkProps(null);
          setLoading(false);
        }
      }
    },
    [
      renderAndCaptureWatermark,
      requestLocation,
      resolveCoordinates,
    ]
  );

  /**
   * Meminta izin JIT, mengambil foto kamera + GPS, menambahkan watermark,
   * menyimpannya ke vault, dan mengembalikan metadata foto permanen.
   */
  const takePhoto = useCallback(
    async (reportId?: string): Promise<CapturedReportPhoto | null> => {
      const photo = await runPhotoWorkflow(async () => {
        const cameraPermission = await requestCamera();
        if (cameraPermission !== 'granted') {
          throw new Error(
            cameraPermission === 'blocked'
              ? 'Izin kamera diblokir. Aktifkan izin kamera melalui Pengaturan aplikasi.'
              : 'Izin kamera ditolak. Berikan izin kamera untuk mengambil foto laporan.'
          );
        }

        const cameraResult = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.9,
          allowsEditing: false,
        });
        if (cameraResult.canceled || !cameraResult.assets?.length) {
          throw new Error('Pengambilan foto dibatalkan.');
        }
        return { rawUri: cameraResult.assets[0].uri };
      }, reportId);

      if (!photo) return null;
      const { coordinateSource: _coordinateSource, ...capturedPhoto } = photo;
      return capturedPhoto;
    },
    [requestCamera, runPhotoWorkflow]
  );

  const pickFromGallery = useCallback(
    async (reportId?: string): Promise<GalleryReportPhoto | null> =>
      runPhotoWorkflow(async () => {
        const galleryResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.9,
          exif: true,
        });
        if (galleryResult.canceled || !galleryResult.assets?.length) {
          throw new Error('Pemilihan foto dibatalkan.');
        }

        const asset = galleryResult.assets[0];
        const coordinates = getExifCoordinates(asset.exif);
        return {
          rawUri: asset.uri,
          ...coordinates,
          timestamp: getExifTimestamp(asset.exif),
        };
      }, reportId),
    [runPhotoWorkflow]
  );

  return {
    takePhoto,
    pickFromGallery,
    loading,
    error,
    watermarkProps,
    clearError,
  };
};
