/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Modul Manajemen Izin Just-In-Time (JIT) oleh Dilla (Anggota 3)
 *
 * Mengelola status dan permintaan izin Kamera (expo-image-picker)
 * serta Lokasi (expo-location) sesuai Expo SDK 52.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

export type PermissionType = 'camera' | 'location';

export type AppPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export type OnPermissionStatusChange = (
  permission: PermissionType,
  status: AppPermissionStatus
) => void;

export interface UsePermissionsOptions {
  onStatusChange?: OnPermissionStatusChange;
}

export interface UsePermissionsState {
  cameraStatus: AppPermissionStatus;
  locationStatus: AppPermissionStatus;
  requestCamera: () => Promise<AppPermissionStatus>;
  requestLocation: () => Promise<AppPermissionStatus>;
  openSettings: () => Promise<void>;
}

const mapPermissionStatus = (
  status: string,
  canAskAgain: boolean
): AppPermissionStatus => {
  if (status === 'granted') {
    return 'granted';
  }

  if (status === 'denied') {
    return canAskAgain ? 'denied' : 'blocked';
  }

  return 'undetermined';
};

/**
 * Hook untuk memeriksa status izin awal secara senyap dan meminta izin
 * kamera/lokasi hanya saat fitur digunakan (Just-In-Time).
 */
export const usePermissions = (
  optionsOrCallback?: UsePermissionsOptions | OnPermissionStatusChange
): UsePermissionsState => {
  const [cameraStatus, setCameraStatus] =
    useState<AppPermissionStatus>('undetermined');
  const [locationStatus, setLocationStatus] =
    useState<AppPermissionStatus>('undetermined');

  const onStatusChange =
    typeof optionsOrCallback === 'function'
      ? optionsOrCallback
      : optionsOrCallback?.onStatusChange;

  const onStatusChangeRef = useRef<OnPermissionStatusChange | undefined>(
    onStatusChange
  );
  onStatusChangeRef.current = onStatusChange;

  const cameraStatusRef = useRef<AppPermissionStatus>('undetermined');
  const locationStatusRef = useRef<AppPermissionStatus>('undetermined');
  const isMountedRef = useRef(true);

  const applyStatus = useCallback(
    (
      permission: PermissionType,
      nextStatus: AppPermissionStatus,
      notifyAlways = false
    ) => {
      if (!isMountedRef.current) return;

      if (permission === 'camera') {
        const hasChanged = cameraStatusRef.current !== nextStatus;
        cameraStatusRef.current = nextStatus;
        setCameraStatus(nextStatus);

        if (notifyAlways || hasChanged) {
          onStatusChangeRef.current?.('camera', nextStatus);
        }
        return;
      }

      const hasChanged = locationStatusRef.current !== nextStatus;
      locationStatusRef.current = nextStatus;
      setLocationStatus(nextStatus);

      if (notifyAlways || hasChanged) {
        onStatusChangeRef.current?.('location', nextStatus);
      }
    },
    []
  );

  const checkInitialPermissions = useCallback(
    async (notifyAlways: boolean) => {
      try {
        const cameraPermission = await ImagePicker.getCameraPermissionsAsync();
        const mappedCamera = mapPermissionStatus(
          cameraPermission.status,
          cameraPermission.canAskAgain
        );
        applyStatus('camera', mappedCamera, notifyAlways);
      } catch (err) {
        console.warn(
          '[usePermissions] Gagal memeriksa status awal izin kamera:',
          err
        );
      }

      try {
        const locationPermission =
          await Location.getForegroundPermissionsAsync();
        const mappedLocation = mapPermissionStatus(
          locationPermission.status,
          locationPermission.canAskAgain
        );
        applyStatus('location', mappedLocation, notifyAlways);
      } catch (err) {
        console.warn(
          '[usePermissions] Gagal memeriksa status awal izin lokasi:',
          err
        );
      }
    },
    [applyStatus]
  );

  useEffect(() => {
    isMountedRef.current = true;

    // Cek status awal tanpa memunculkan dialog sistem (JIT tetap terjaga).
    checkInitialPermissions(true);

    let appStateSubscription: { remove: () => void } | null = null;
    try {
      if (typeof AppState?.addEventListener === 'function') {
        appStateSubscription = AppState.addEventListener(
          'change',
          (nextAppState) => {
            if (nextAppState === 'active') {
              checkInitialPermissions(false);
            }
          }
        );
      }
    } catch (err) {
      console.warn(
        '[usePermissions] Gagal memasang listener AppState:',
        err
      );
    }

    return () => {
      isMountedRef.current = false;
      appStateSubscription?.remove();
    };
  }, [checkInitialPermissions]);

  /**
   * Meminta izin kamera secara Just-In-Time saat pengguna membuka fitur kamera.
   */
  const requestCamera = useCallback(async (): Promise<AppPermissionStatus> => {
    try {
      const response = await ImagePicker.requestCameraPermissionsAsync();
      const mappedStatus = mapPermissionStatus(
        response.status,
        response.canAskAgain
      );
      applyStatus('camera', mappedStatus, true);
      console.log('[usePermissions] Status izin kamera:', mappedStatus);
      return mappedStatus;
    } catch (err) {
      console.warn('[usePermissions] Gagal meminta izin kamera:', err);
      return cameraStatusRef.current;
    }
  }, [applyStatus]);

  /**
   * Meminta izin lokasi secara Just-In-Time saat pengguna mengaktifkan fitur lokasi.
   */
  const requestLocation =
    useCallback(async (): Promise<AppPermissionStatus> => {
      try {
        const response = await Location.requestForegroundPermissionsAsync();
        const mappedStatus = mapPermissionStatus(
          response.status,
          response.canAskAgain
        );
        applyStatus('location', mappedStatus, true);
        console.log('[usePermissions] Status izin lokasi:', mappedStatus);
        return mappedStatus;
      } catch (err) {
        console.warn('[usePermissions] Gagal meminta izin lokasi:', err);
        return locationStatusRef.current;
      }
    }, [applyStatus]);

  /**
   * Membuka halaman Pengaturan aplikasi pada OS agar pengguna bisa mengaktifkan izin yang terblokir.
   */
  const openSettings = useCallback(async (): Promise<void> => {
    try {
      await Linking.openSettings();
    } catch (err) {
      console.warn(
        '[usePermissions] Gagal membuka pengaturan aplikasi:',
        err
      );
    }
  }, []);

  return {
    cameraStatus,
    locationStatus,
    requestCamera,
    requestLocation,
    openSettings,
  };
};
