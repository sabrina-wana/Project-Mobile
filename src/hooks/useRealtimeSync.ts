/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 (Pertemuan 11)
 *
 * Hook Sinkronisasi Real-time Ter-buffer (RxJS bufferTime)
 * - Menggabungkan event beruntun dalam jendela ~1 detik sebelum masuk ke Zustand Store
 *   agar FlatList tidak render ulang di setiap event individu.
 * - Otomatis menjeda stream saat offline dan melanjutkan kembali saat online.
 * - Membersihkan seluruh subscription saat unmount atau koneksi berubah.
 */

import { useEffect } from 'react';
import { bufferTime, filter, Subject, Subscription } from 'rxjs';
import {
  RealtimeReportEvent,
  realtimeService,
} from '../services/realtimeService';
import { useReportStore } from '../store/useReportStore';

const EVENT_BUFFER_WINDOW_MS = 1000;

export function useRealtimeSync(enabled: boolean): void {
  const applyRealtimeEvents = useReportStore(
    (state) => state.applyRealtimeEvents
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const eventSubject = new Subject<RealtimeReportEvent>();

    const batchSubscription: Subscription = eventSubject
      .pipe(
        bufferTime(EVENT_BUFFER_WINDOW_MS),
        filter((batch) => batch.length > 0)
      )
      .subscribe({
        next: (batch) => {
          applyRealtimeEvents(batch);
        },
      });

    const unsubscribeStream = realtimeService.subscribe((event) => {
      if (!eventSubject.closed) {
        eventSubject.next(event);
      }
    });

    return () => {
      unsubscribeStream();
      batchSubscription.unsubscribe();
      if (!eventSubject.closed) {
        eventSubject.complete();
      }
    };
  }, [enabled, applyRealtimeEvents]);
}
