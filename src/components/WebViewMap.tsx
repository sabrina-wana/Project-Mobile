import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { LocationCoordinate } from '../types/location';

export interface WebViewMapReport {
  id: string;
  lat: number;
  lng: number;
  category: string;
  emoji?: string;
  title?: string;
}

export interface WebViewMapHandle {
  flyToReport: (lat: number, lng: number, id?: string) => void;
}

export interface WebViewMapProps {
  reports: WebViewMapReport[];
  userLocation?: LocationCoordinate | null;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  setScrollEnabled?: (enabled: boolean) => void;
}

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

const getCategoryColor = (category: string): string => {
  switch (category) {
    case 'flood':
      return '#2563EB';
    case 'landslide':
      return '#92400E';
    case 'road_damage':
      return '#DC2626';
    case 'public_facility':
      return '#7C3AED';
    default:
      return '#64748B';
  }
};

const LEAFLET_HTML = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
    />
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    />
    <style>
      html,
      body,
      #map {
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        background: #e2e8f0;
        overflow: hidden;
        touch-action: none;
      }
      .emoji-marker {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 2.5px solid #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
        transition: transform 0.2s ease, border-color 0.2s ease;
      }
      .emoji-marker.selected {
        transform: scale(1.22);
        border-color: #0284c7;
        box-shadow: 0 0 0 4px rgba(2, 132, 199, 0.28);
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      (function () {
        var map = L.map('map', {
          zoomControl: true,
          attributionControl: true,
          dragging: true,
          touchZoom: true,
          scrollWheelZoom: true,
          doubleClickZoom: true
        }).setView([-7.96, 112.63], 13);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        var markersLayer = L.layerGroup().addTo(map);
        var userLayer = L.layerGroup().addTo(map);
        var currentState = {
          reports: [],
          userLocation: null,
          selectedId: null
        };
        var hasFittedInitial = false;

        function renderMarkers(reports, selectedId) {
          markersLayer.clearLayers();

          reports.forEach(function (item) {
            if (typeof item.lat !== 'number' || typeof item.lng !== 'number') {
              return;
            }

            var isSelected = selectedId && item.id === selectedId;
            var iconHtml =
              '<div class="emoji-marker ' +
              (isSelected ? 'selected' : '') +
              '" style="background-color:' +
              (item.color || '#64748B') +
              ';">' +
              (item.emoji || '📍') +
              '</div>';

            var icon = L.divIcon({
              className: '',
              html: iconHtml,
              iconSize: [34, 34],
              iconAnchor: [17, 17]
            });

            var marker = L.marker([item.lat, item.lng], {
              icon: icon,
              zIndexOffset: isSelected ? 1000 : 0
            });

            if (item.title) {
              marker.bindTooltip(item.title, {
                direction: 'top',
                offset: [0, -16]
              });
            }

            marker.on('click', function () {
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(
                  JSON.stringify({ type: 'SELECT_REPORT', id: item.id })
                );
              }
            });

            markersLayer.addLayer(marker);
          });
        }

        function renderUserLocation(userLocation) {
          userLayer.clearLayers();
          if (
            !userLocation ||
            typeof userLocation.latitude !== 'number' ||
            typeof userLocation.longitude !== 'number'
          ) {
            return;
          }

          var halo = L.circleMarker(
            [userLocation.latitude, userLocation.longitude],
            {
              radius: 14,
              color: '#3B82F6',
              weight: 1,
              fillColor: '#3B82F6',
              fillOpacity: 0.18
            }
          );

          var dot = L.circleMarker(
            [userLocation.latitude, userLocation.longitude],
            {
              radius: 7,
              color: '#FFFFFF',
              weight: 2.5,
              fillColor: '#2563EB',
              fillOpacity: 1
            }
          ).bindTooltip('Lokasi Anda', { direction: 'top' });

          userLayer.addLayer(halo);
          userLayer.addLayer(dot);
        }

        function fitAllPoints(reports, userLocation) {
          var points = [];
          reports.forEach(function (r) {
            if (typeof r.lat === 'number' && typeof r.lng === 'number') {
              points.push([r.lat, r.lng]);
            }
          });
          if (
            userLocation &&
            typeof userLocation.latitude === 'number' &&
            typeof userLocation.longitude === 'number'
          ) {
            points.push([userLocation.latitude, userLocation.longitude]);
          }

          if (points.length === 1) {
            map.setView(points[0], 14);
          } else if (points.length > 1) {
            map.fitBounds(L.latLngBounds(points), {
              padding: [48, 48],
              maxZoom: 15
            });
          } else {
            map.setView([-7.96, 112.63], 13);
          }
        }

        function applySyncData(payload) {
          if (!payload) return;

          var prevSelectedId = currentState.selectedId;
          currentState.reports = Array.isArray(payload.reports)
            ? payload.reports
            : [];
          currentState.userLocation = payload.userLocation || null;
          currentState.selectedId = payload.selectedId || null;

          renderMarkers(currentState.reports, currentState.selectedId);
          renderUserLocation(currentState.userLocation);

          if (!hasFittedInitial && currentState.reports.length > 0) {
            hasFittedInitial = true;
            fitAllPoints(currentState.reports, currentState.userLocation);
          }

          if (
            currentState.selectedId &&
            currentState.selectedId !== prevSelectedId
          ) {
            var target = currentState.reports.find(function (r) {
              return r.id === currentState.selectedId;
            });
            if (target) {
              map.flyTo([target.lat, target.lng], 15, { duration: 0.7 });
            }
          }
        }

        function handleIncomingMessage(rawData) {
          try {
            var msg =
              typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
            if (!msg || !msg.type) return;

            if (msg.type === 'SYNC_DATA') {
              applySyncData(msg.payload);
            } else if (msg.type === 'FLY_TO') {
              if (
                msg.payload &&
                typeof msg.payload.lat === 'number' &&
                typeof msg.payload.lng === 'number'
              ) {
                if (msg.payload.id) {
                  currentState.selectedId = msg.payload.id;
                  renderMarkers(currentState.reports, currentState.selectedId);
                }
                map.flyTo([msg.payload.lat, msg.payload.lng], 15, {
                  duration: 0.7
                });
              }
            }
          } catch (e) {
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(
                JSON.stringify({ type: 'MAP_ERROR', message: String(e) })
              );
            }
          }
        }

        window.__APPLY_RN_MAP_DATA__ = applySyncData;
        window.__HANDLE_RN_MESSAGE__ = handleIncomingMessage;

        window.addEventListener('message', function (event) {
          handleIncomingMessage(event.data);
        });
        document.addEventListener('message', function (event) {
          handleIncomingMessage(event.data);
        });

        if (window.__INITIAL_MAP_DATA__) {
          applySyncData(window.__INITIAL_MAP_DATA__);
        }

        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'MAP_READY' })
          );
        }
      })();
    </script>
  </body>
</html>`;

export const WebViewMap = forwardRef<WebViewMapHandle, WebViewMapProps>(
  (
    {
      reports,
      userLocation = null,
      selectedId = null,
      onSelect,
      setScrollEnabled,
    },
    ref
  ) => {
    const webViewRef = useRef<WebView>(null);
    const [isMapReady, setIsMapReady] = useState(false);

    const normalizedReports = useMemo(
      () =>
        reports
          .filter(
            (r) =>
              typeof r.lat === 'number' &&
              Number.isFinite(r.lat) &&
              typeof r.lng === 'number' &&
              Number.isFinite(r.lng)
          )
          .map((r) => ({
            id: r.id,
            lat: r.lat,
            lng: r.lng,
            category: r.category,
            emoji: r.emoji || getCategoryEmoji(r.category),
            color: getCategoryColor(r.category),
            title: r.title,
          })),
      [reports]
    );

    const syncPayload = useMemo(
      () => ({
        reports: normalizedReports,
        userLocation:
          userLocation &&
          typeof userLocation.latitude === 'number' &&
          Number.isFinite(userLocation.latitude) &&
          typeof userLocation.longitude === 'number' &&
          Number.isFinite(userLocation.longitude)
            ? {
                latitude: userLocation.latitude,
                longitude: userLocation.longitude,
              }
            : null,
        selectedId: selectedId || null,
      }),
      [normalizedReports, userLocation, selectedId]
    );

    const initialInjectedJavaScript = useMemo(
      () =>
        `window.__INITIAL_MAP_DATA__ = ${JSON.stringify(syncPayload)};
         if (window.__APPLY_RN_MAP_DATA__) {
           window.__APPLY_RN_MAP_DATA__(window.__INITIAL_MAP_DATA__);
         }
         true;`,
      []
    );

    const sendSyncToWebView = useCallback(() => {
      if (!webViewRef.current) return;
      const message = JSON.stringify({
        type: 'SYNC_DATA',
        payload: syncPayload,
      });
      webViewRef.current.postMessage(message);
    }, [syncPayload]);

    useEffect(() => {
      if (isMapReady) {
        sendSyncToWebView();
      }
    }, [isMapReady, sendSyncToWebView]);

    useImperativeHandle(
      ref,
      () => ({
        flyToReport: (lat: number, lng: number, id?: string) => {
          if (!webViewRef.current) return;
          console.log('[WebViewMap] flyToReport:', { lat, lng, id });
          webViewRef.current.postMessage(
            JSON.stringify({
              type: 'FLY_TO',
              payload: { lat, lng, id },
            })
          );
        },
      }),
      []
    );

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        try {
          const data = JSON.parse(event.nativeEvent.data);
          if (data?.type === 'MAP_READY') {
            console.log('[WebViewMap] Leaflet map ready, syncing markers:', {
              markerCount: normalizedReports.length,
            });
            setIsMapReady(true);
            sendSyncToWebView();
          } else if (data?.type === 'SELECT_REPORT' && data.id) {
            console.log('[WebViewMap] Marker ditekan:', data.id);
            onSelect(data.id);
          } else if (data?.type === 'MAP_ERROR') {
            console.log('[WebViewMap] WebView error:', data.message);
          }
        } catch (err) {
          console.log('[WebViewMap] Failed parsing message:', err);
        }
      },
      [normalizedReports.length, onSelect, sendSyncToWebView]
    );

    return (
      <View
        style={styles.container}
        onTouchStart={() => setScrollEnabled?.(false)}
        onTouchEnd={() => setScrollEnabled?.(true)}
        onTouchCancel={() => setScrollEnabled?.(true)}
      >
        <WebView
          ref={webViewRef}
          style={styles.webview}
          source={{ html: LEAFLET_HTML }}
          originWhitelist={['*']}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          nestedScrollEnabled={true}
          scrollEnabled={false}
          injectedJavaScript={initialInjectedJavaScript}
          onMessage={handleMessage}
          onLoadEnd={() => {
            console.log('[WebViewMap] WebView onLoadEnd');
            sendSyncToWebView();
          }}
        />
      </View>
    );
  }
);

WebViewMap.displayName = 'WebViewMap';

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 300,
    backgroundColor: '#E2E8F0',
  },
  webview: {
    width: '100%',
    height: 300,
    backgroundColor: '#E2E8F0',
  },
});
