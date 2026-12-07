import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import MapView, { Region, UrlTile } from 'react-native-maps';
import { Report } from '../types/report';
import { LocationCoordinate, ReportMapMarker } from '../types/location';
import { CustomMapMarker } from './CustomMapMarker';
import { WebViewMap, WebViewMapHandle, WebViewMapReport } from './WebViewMap';
import { calculateHaversineDistance } from '../utils/haversine';

export const USE_WEBVIEW_MAP = true;

export interface InteractiveMapHandle {
  focusReport: (report: Report) => void;
}

interface InteractiveMapProps {
  reports: Report[];
  selectedReport?: Report;
  userLocation?: LocationCoordinate | null;
  locationError?: string | null;
  permissionGranted?: boolean;
  permissionStatus?: string | null;
  isLocationLoading?: boolean;
  isLocationTracking?: boolean;
  useDefaultGoogleTiles?: boolean;
  mapHeight?: number;
  onSelectReport: (report: Report) => void;
  setScrollEnabled?: (enabled: boolean) => void;
}

const DEFAULT_REGION: Region = {
  latitude: -7.96,
  longitude: 112.63,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

const CARTO_VOYAGER_TILE_URL =
  'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png';

const isValidCoordinate = (
  coord?: Partial<LocationCoordinate> | null
): coord is LocationCoordinate =>
  Boolean(
    coord &&
      typeof coord.latitude === 'number' &&
      Number.isFinite(coord.latitude) &&
      typeof coord.longitude === 'number' &&
      Number.isFinite(coord.longitude)
  );

const formatDistance = (meters: number): string => {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
};

const getCategoryEmoji = (category: string): string => {
  switch (category) {
    case 'flood':
      return '🌊';
    case 'landslide':
      return '⚠️';
    case 'road_damage':
      return '🚧';
    case 'public_facility':
      return '💡';
    default:
      return '📍';
  }
};

export const InteractiveMap = forwardRef<
  InteractiveMapHandle,
  InteractiveMapProps
>(
  (
    {
      reports,
      selectedReport,
      userLocation = null,
      locationError = null,
      permissionGranted = false,
      permissionStatus = null,
      isLocationLoading = false,
      isLocationTracking = false,
      useDefaultGoogleTiles = false,
      mapHeight = 300,
      onSelectReport,
      setScrollEnabled,
    },
    ref
  ) => {
    const mapRef = useRef<MapView>(null);
    const webViewMapRef = useRef<WebViewMapHandle>(null);
    const [debugGoogleTiles, setDebugGoogleTiles] = useState(
      useDefaultGoogleTiles
    );

    useEffect(() => {
      setDebugGoogleTiles(useDefaultGoogleTiles);
    }, [useDefaultGoogleTiles]);

    useEffect(() => {
      console.log('[InteractiveMap] Status izin & lokasi:', {
        permissionStatus,
        permissionGranted,
        isLocationLoading,
        isLocationTracking,
        userLocation,
        locationError,
      });
    }, [
      permissionStatus,
      permissionGranted,
      isLocationLoading,
      isLocationTracking,
      userLocation,
      locationError,
    ]);

    const markers = useMemo<ReportMapMarker[]>(
      () =>
        reports
          .filter((report) => isValidCoordinate(report.location))
          .map((report) => ({
            id: report.id,
            coordinate: {
              latitude: Number(report.location.latitude),
              longitude: Number(report.location.longitude),
            },
            title: report.title,
            description: report.description,
            category: report.category,
            status: report.status,
          })),
      [reports]
    );

    useEffect(() => {
      console.log('[InteractiveMap] Jumlah marker:', markers.length);
      console.log(
        '[InteractiveMap] Koordinat marker:',
        markers.map((m) => ({
          id: m.id,
          latitude: m.coordinate.latitude,
          longitude: m.coordinate.longitude,
          latType: typeof m.coordinate.latitude,
          lngType: typeof m.coordinate.longitude,
        }))
      );
    }, [markers]);

    const webViewReports = useMemo<WebViewMapReport[]>(
      () =>
        markers.map((marker) => ({
          id: marker.id,
          lat: marker.coordinate.latitude,
          lng: marker.coordinate.longitude,
          category: marker.category,
          emoji: getCategoryEmoji(marker.category),
          title: marker.title,
        })),
      [markers]
    );

    const animateToReport = useCallback((report: Report) => {
      if (!isValidCoordinate(report.location)) return;

      if (USE_WEBVIEW_MAP) {
        console.log('[InteractiveMap] WebView flyTo laporan:', {
          id: report.id,
          latitude: report.location.latitude,
          longitude: report.location.longitude,
        });
        webViewMapRef.current?.flyToReport(
          Number(report.location.latitude),
          Number(report.location.longitude),
          report.id
        );
        return;
      }

      console.log('[InteractiveMap] animateToRegion ke laporan:', {
        id: report.id,
        latitude: report.location.latitude,
        longitude: report.location.longitude,
      });

      mapRef.current?.animateToRegion(
        {
          latitude: Number(report.location.latitude),
          longitude: Number(report.location.longitude),
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        500
      );
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        focusReport: (report: Report) => {
          animateToReport(report);
        },
      }),
      [animateToReport]
    );

    useEffect(() => {
      if (selectedReport) {
        animateToReport(selectedReport);
      }
    }, [selectedReport, animateToReport]);

    const handleMapReady = useCallback(() => {
      console.log('[InteractiveMap] onMapReady: MapView siap digunakan', {
        useDefaultGoogleTiles: debugGoogleTiles,
        markerCount: markers.length,
        markerCoordinates: markers.map((m) => m.coordinate),
      });

      const reportCoordinates = markers.map((marker) => marker.coordinate);

      if (reportCoordinates.length === 0) {
        console.log(
          '[InteractiveMap] Tidak ada marker laporan, fallback ke region Malang'
        );
        mapRef.current?.animateToRegion(DEFAULT_REGION, 500);
        return;
      }

      const coordinatesToFit = isValidCoordinate(userLocation)
        ? [
            ...reportCoordinates,
            {
              latitude: Number(userLocation.latitude),
              longitude: Number(userLocation.longitude),
            },
          ]
        : reportCoordinates;

      console.log(
        '[InteractiveMap] fitToCoordinates dipanggil untuk',
        coordinatesToFit.length,
        'koordinat:',
        coordinatesToFit
      );

      mapRef.current?.fitToCoordinates(coordinatesToFit, {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      });
    }, [debugGoogleTiles, markers, userLocation]);

    const selectedDistanceMeters = useMemo(() => {
      if (
        !isValidCoordinate(userLocation) ||
        !selectedReport ||
        !isValidCoordinate(selectedReport.location)
      ) {
        return null;
      }
      return calculateHaversineDistance(userLocation, selectedReport.location);
    }, [userLocation, selectedReport]);

    const handleWebViewSelect = useCallback(
      (id: string) => {
        const report = reports.find((item) => item.id === id);
        if (report) {
          onSelectReport(report);
        }
      },
      [reports, onSelectReport]
    );

    const sizedHeightStyle = useMemo(
      () => ({ height: mapHeight }),
      [mapHeight]
    );

    return (
      <View style={[styles.container, sizedHeightStyle]}>
        {USE_WEBVIEW_MAP ? (
          <WebViewMap
            ref={webViewMapRef}
            reports={webViewReports}
            userLocation={userLocation}
            selectedId={selectedReport?.id ?? null}
            height={mapHeight}
            onSelect={handleWebViewSelect}
            setScrollEnabled={setScrollEnabled}
          />
        ) : (
          <View
            style={[styles.mapWrapper, sizedHeightStyle]}
            onTouchStart={() => setScrollEnabled?.(false)}
            onTouchEnd={() => setScrollEnabled?.(true)}
            onTouchCancel={() => setScrollEnabled?.(true)}
          >
            <MapView
              ref={mapRef}
              style={[styles.map, sizedHeightStyle]}
              {...(!debugGoogleTiles ? { mapType: 'none' as const } : {})}
              initialRegion={DEFAULT_REGION}
              scrollEnabled={true}
              zoomEnabled={true}
              pitchEnabled={true}
              rotateEnabled={true}
              zoomControlEnabled={true}
              showsUserLocation={permissionGranted}
              showsMyLocationButton={permissionGranted}
              onMapReady={handleMapReady}
              onMapLoaded={() => {
                console.log(
                  '[InteractiveMap] onMapLoaded: Seluruh tile peta selesai dimuat',
                  { useDefaultGoogleTiles: debugGoogleTiles }
                );
              }}
              {...({
                onError: (event: unknown) => {
                  console.log('[InteractiveMap] onError:', event);
                },
              } as Record<string, unknown>)}
            >
              {!debugGoogleTiles && (
                <UrlTile
                  urlTemplate={CARTO_VOYAGER_TILE_URL}
                  maximumZ={19}
                  tileSize={256}
                  zIndex={-1}
                />
              )}

              {markers.map((marker) => (
                <CustomMapMarker
                  key={marker.id}
                  marker={marker}
                  onPress={() => {
                    console.log('[InteractiveMap] onPress marker:', {
                      id: marker.id,
                      title: marker.title,
                      coordinate: marker.coordinate,
                    });

                    const report = reports.find(
                      (item) => item.id === marker.id
                    );

                    if (report) {
                      onSelectReport(report);
                      animateToReport(report);
                    }
                  }}
                />
              ))}
            </MapView>
          </View>
        )}

        <View pointerEvents="box-none" style={styles.overlayLayer}>
          {locationError && (
            <View pointerEvents="none" style={styles.locationNotice}>
              <Text style={styles.locationNoticeText}>
                Lokasi GPS tidak tersedia: {locationError}
              </Text>
            </View>
          )}

          <View
            pointerEvents="none"
            style={[
              styles.pointsBadge,
              USE_WEBVIEW_MAP && styles.pointsBadgeWebView,
            ]}
          >
            <Text style={styles.pointsText}>
              {markers.length} titik laporan
              {selectedDistanceMeters !== null
                ? ` • Jarak: ${formatDistance(selectedDistanceMeters)}`
                : ''}
            </Text>
          </View>

          {!USE_WEBVIEW_MAP && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setDebugGoogleTiles((prev) => {
                  const next = !prev;
                  console.log(
                    '[InteractiveMap] Debug tile toggle -> useDefaultGoogleTiles:',
                    next
                  );
                  return next;
                });
              }}
              style={styles.debugTileButton}
            >
              <Text style={styles.debugTileButtonText}>
                Tile: {debugGoogleTiles ? 'Google' : 'CARTO'}
              </Text>
            </TouchableOpacity>
          )}

          {!USE_WEBVIEW_MAP && !debugGoogleTiles && (
            <View pointerEvents="none" style={styles.attributionBadge}>
              <Text style={styles.attributionText}>
                © OpenStreetMap contributors © CARTO
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }
);

InteractiveMap.displayName = 'InteractiveMap';

const styles = StyleSheet.create({
  container: {
    height: 300,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  mapWrapper: {
    width: '100%',
    height: 300,
  },
  map: {
    width: '100%',
    height: 300,
  },
  overlayLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  pointsBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
  },
  pointsBadgeWebView: {
    left: 52,
  },
  pointsText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  debugTileButton: {
    position: 'absolute',
    top: 44,
    left: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(2, 132, 199, 0.9)',
  },
  debugTileButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  locationNotice: {
    position: 'absolute',
    bottom: 32,
    left: 10,
    right: 10,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  locationNoticeText: {
    color: '#B91C1C',
    fontSize: 11,
  },
  attributionBadge: {
    position: 'absolute',
    bottom: 6,
    right: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  attributionText: {
    color: '#334155',
    fontSize: 10,
  },
});
