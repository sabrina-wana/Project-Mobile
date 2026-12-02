/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 (Pertemuan 11)
 *
 * Hook Pemantau Status Koneksi Jaringan (NetInfo)
 * Memberikan status koneksi terstruktur dengan cleanup listener saat unmount.
 */

import NetInfo, {
  NetInfoState,
  NetInfoStateType,
} from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export interface NetworkStatusState {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  isOffline: boolean;
  connectionType: NetInfoStateType | null;
}

function mapNetInfoState(state: NetInfoState): NetworkStatusState {
  const isOffline =
    state.isConnected === false || state.isInternetReachable === false;

  return {
    isConnected: state.isConnected,
    isInternetReachable: state.isInternetReachable,
    isOffline,
    connectionType: state.type,
  };
}

export function useNetworkStatus(): NetworkStatusState {
  const [networkState, setNetworkState] = useState<NetworkStatusState>({
    isConnected: null,
    isInternetReachable: null,
    isOffline: false,
    connectionType: null,
  });

  useEffect(() => {
    let isMounted = true;

    NetInfo.fetch()
      .then((initialState) => {
        if (!isMounted) return;
        setNetworkState(mapNetInfoState(initialState));
      })
      .catch(() => {
        // Fallback aman jika pembacaan awal NetInfo gagal
      });

    const unsubscribe = NetInfo.addEventListener((nextState) => {
      if (!isMounted) return;
      setNetworkState(mapNetInfoState(nextState));
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  return networkState;
}
