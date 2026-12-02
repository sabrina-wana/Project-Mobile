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

export interface WatermarkedPhotoRenderProps extends WatermarkedPhotoProps {
  ref: React.RefObject<View | null>;
}

export interface UseReportPhotoState {
  takePhoto: (reportId?: string) => Promise<CapturedReportPhoto | null>;
  loading: boolean;
  error: string | null;
  watermarkProps: WatermarkedPhotoRenderProps | null;
  clearError: () => void;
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
            console.log('[useReportPhoto] Gambar watermark sudah termuat.');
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

        console.log('[useReportPhoto] Watermark ter-render; gambar siap di-capture.');
        const capturedUri = await captureWatermarkedPhoto(viewShotRef);
        console.log('[useReportPhoto] Capture watermark selesai.');
        return capturedUri;
      } finally {
        cancelTrackedTimeout(renderTimeoutId);
        pendingRenderRef.current = null;
      }
    },
    [cancelTrackedTimeout, scheduleAnimationFrame, scheduleTimeout]
  );

  /**
   * Meminta izin JIT, mengambil foto kamera + GPS, menambahkan watermark,
   * menyimpannya ke vault, dan mengembalikan metadata foto permanen.
   */
  const takePhoto = useCallback(
    async (reportId?: string): Promise<CapturedReportPhoto | null> => {
      if (isMountedRef.current) {
        setLoading(true);
        setError(null);
      }

      try {
        console.log('[useReportPhoto] takePhoto dimulai; meminta izin kamera.');
        const cameraPermission = await requestCamera();
        console.log(`[useReportPhoto] Izin kamera: ${cameraPermission}.`);
        if (cameraPermission !== 'granted') {
          throw new Error(
            cameraPermission === 'blocked'
              ? 'Izin kamera diblokir. Aktifkan izin kamera melalui Pengaturan aplikasi.'
              : 'Izin kamera ditolak. Berikan izin kamera untuk mengambil foto laporan.'
          );
        }

        console.log('[useReportPhoto] Meminta izin lokasi.');
        const locationPermission = await requestLocation();
        console.log(`[useReportPhoto] Izin lokasi: ${locationPermission}.`);
        if (locationPermission !== 'granted') {
          throw new Error(
            locationPermission === 'blocked'
              ? 'Izin lokasi diblokir. Aktifkan izin lokasi melalui Pengaturan aplikasi.'
              : 'Izin lokasi ditolak. Berikan izin lokasi agar koordinat foto dapat direkam.'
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

        const rawPhotoUri = cameraResult.assets[0].uri;
        console.log('[useReportPhoto] Foto kamera diambil.');
        const { latitude, longitude } = await resolveCoordinates();
        console.log('[useReportPhoto] Koordinat GPS didapat.');
        const timestamp = new Date().toISOString();

        const watermarkedTempUri = await renderAndCaptureWatermark(
          rawPhotoUri,
          latitude,
          longitude,
          timestamp
        );

        const targetReportId = reportId?.trim() || generateFallbackReportId();
        const permanentUri = await savePhoto(watermarkedTempUri, targetReportId);
        console.log(
          `[useReportPhoto] Foto ber-watermark tersimpan ke vault: ${permanentUri}`
        );

        return {
          uri: permanentUri,
          latitude,
          longitude,
          timestamp,
        };
      } catch (err) {
        const errorMessage = formatReportPhotoError(err);
        console.warn('[useReportPhoto] takePhoto gagal:', err);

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
      requestCamera,
      requestLocation,
      resolveCoordinates,
    ]
  );

  return {
    takePhoto,
    loading,
    error,
    watermarkProps,
    clearError,
  };
};
