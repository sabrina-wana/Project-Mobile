import { LocationCoordinate } from '../types/location';

/**
 * Menghitung jarak garis lurus antara dua koordinat GPS
 * menggunakan rumus Haversine.
 *
 * @returns Jarak dalam meter.
 */
export const calculateHaversineDistance = (
  point1: LocationCoordinate,
  point2: LocationCoordinate
): number => {
  const EARTH_RADIUS = 6371000;

  const toRadians = (degrees: number): number => {
    return (degrees * Math.PI) / 180;
  };

  const latitude1 = toRadians(point1.latitude);
  const latitude2 = toRadians(point2.latitude);

  const latitudeDifference = toRadians(
    point2.latitude - point1.latitude
  );

  const longitudeDifference = toRadians(
    point2.longitude - point1.longitude
  );

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(latitude1) *
      Math.cos(latitude2) *
      Math.sin(longitudeDifference / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS * c;
};
