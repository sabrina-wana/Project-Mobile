import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { LocationCoordinate } from '../types/location';

export const DEFAULT_MALANG_COORDINATE: LocationCoordinate = {
  latitude: -7.96,
  longitude: 112.63,
  altitude: null,
  accuracy: null,
};

const FIRST_FIX_TIMEOUT_MS = 10000;

interface LocationTrackingState {
  location: LocationCoordinate | null;
  error: string | null;
  isLoading: boolean;
  isTracking: boolean;
  permissionGranted: boolean;
  permissionStatus: Location.PermissionStatus | null;
}

const getAdaptiveDistanceInterval = (
  speed: number | null
): number => {
  if (speed === null || speed < 0) return 5;

  if (speed < 1) return 5;
  if (speed < 5) return 10;
  if (speed < 15) return 20;

  return 30;
};

const getFirstPositionWithTimeout = async (
  timeoutMs: number
): Promise<Location.LocationObject> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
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
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
};

export const useLocationTracking = (): LocationTrackingState => {
  const [location, setLocation] = useState<LocationCoordinate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isTracking, setIsTracking] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionStatus, setPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let isMounted = true;

    const startTracking = async () => {
      if (isMounted) {
        setIsLoading(true);
      }

      try {
        const { status } =
          await Location.requestForegroundPermissionsAsync();

        if (!isMounted) return;

        setPermissionStatus(status);
        console.log('[useLocationTracking] Permission status:', status);

        if (status !== 'granted') {
          setPermissionGranted(false);
          setError('Izin akses lokasi tidak diberikan.');
          return;
        }

        setPermissionGranted(true);

        let resolvedCoordinate: LocationCoordinate = DEFAULT_MALANG_COORDINATE;
        let initialSpeed: number | null = null;

        try {
          const currentLocation = await getFirstPositionWithTimeout(
            FIRST_FIX_TIMEOUT_MS
          );

          resolvedCoordinate = {
            latitude: currentLocation.coords.latitude,
            longitude: currentLocation.coords.longitude,
            altitude: currentLocation.coords.altitude,
            accuracy: currentLocation.coords.accuracy,
          };
          initialSpeed = currentLocation.coords.speed;
          console.log(
            '[useLocationTracking] Fix GPS pertama berhasil:',
            resolvedCoordinate
          );
        } catch (fixErr) {
          console.warn(
            '[useLocationTracking] Fix GPS pertama timeout/gagal, mencoba getLastKnownPositionAsync:',
            fixErr
          );

          try {
            const lastKnown = await Location.getLastKnownPositionAsync();

            if (lastKnown) {
              resolvedCoordinate = {
                latitude: lastKnown.coords.latitude,
                longitude: lastKnown.coords.longitude,
                altitude: lastKnown.coords.altitude,
                accuracy: lastKnown.coords.accuracy,
              };
              initialSpeed = lastKnown.coords.speed;
              console.log(
                '[useLocationTracking] Fallback getLastKnownPositionAsync berhasil:',
                resolvedCoordinate
              );
            } else {
              resolvedCoordinate = DEFAULT_MALANG_COORDINATE;
              console.warn(
                '[useLocationTracking] Last known position kosong, fallback ke koordinat default Malang:',
                resolvedCoordinate
              );
              if (isMounted) {
                setError(
                  'Timeout mendapatkan fix GPS, menggunakan koordinat default Malang.'
                );
              }
            }
          } catch (lastKnownErr) {
            resolvedCoordinate = DEFAULT_MALANG_COORDINATE;
            console.warn(
              '[useLocationTracking] getLastKnownPositionAsync gagal, fallback ke koordinat default Malang:',
              lastKnownErr
            );
            if (isMounted) {
              setError(
                'Gagal mendapatkan lokasi terakhir, menggunakan koordinat default Malang.'
              );
            }
          }
        }

        if (!isMounted) return;

        setLocation(resolvedCoordinate);

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 5000,
            distanceInterval: getAdaptiveDistanceInterval(initialSpeed),
          },
          (newLocation) => {
            if (!isMounted) return;

            setLocation({
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
              altitude: newLocation.coords.altitude,
              accuracy: newLocation.coords.accuracy,
            });
          }
        );

        if (isMounted) {
          setIsTracking(true);
        } else {
          subscription.remove();
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mendapatkan lokasi perangkat.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    startTracking();

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  return {
    location,
    error,
    isLoading,
    isTracking,
    permissionGranted,
    permissionStatus,
  };
};