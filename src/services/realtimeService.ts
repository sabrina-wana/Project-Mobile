/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 (Pertemuan 11)
 *
 * Real-time Event Stream Abstraction
 * - Menyediakan kontrak `subscribe(onEvent): () => void` yang dapat ditukar
 *   ke WebSocket / Firebase / Supabase tanpa mengubah store atau komponen UI.
 * - Implementasi default berbasis RxJS `interval` dengan batas minimum 5 detik.
 * - Konfigurasi opsional dibaca melalui `EXPO_PUBLIC_*` dari `.env` tanpa hardcoded credential.
 */

import { interval, map, Subscription } from 'rxjs';
import { Report, ReportStatus } from '../types/report';

export type RealtimeReportEvent =
  | {
      type: 'REPORT_CREATED';
      report: Report;
      emittedAt: string;
    }
  | {
      type: 'REPORT_STATUS_UPDATED';
      reportId: string;
      status: ReportStatus;
      updatedAt: string;
    };

export interface RealtimeService {
  subscribe(onEvent: (event: RealtimeReportEvent) => void): () => void;
}

const MIN_SIMULATION_INTERVAL_MS = 5000;
const DEFAULT_SIMULATION_INTERVAL_MS = 6000;

interface RealtimeConfig {
  endpointUrl: string | undefined;
  intervalMs: number;
}

function readRealtimeConfig(): RealtimeConfig {
  const rawUrl = process.env.EXPO_PUBLIC_REALTIME_URL?.trim();
  const rawInterval = process.env.EXPO_PUBLIC_REALTIME_INTERVAL_MS;
  const parsedInterval = rawInterval ? Number.parseInt(rawInterval, 10) : NaN;

  const safeInterval =
    Number.isFinite(parsedInterval) && parsedInterval >= MIN_SIMULATION_INTERVAL_MS
      ? parsedInterval
      : DEFAULT_SIMULATION_INTERVAL_MS;

  return {
    endpointUrl: rawUrl && rawUrl.length > 0 ? rawUrl : undefined,
    intervalMs: safeInterval,
  };
}

const SIMULATED_EVENTS_CATALOG: ReadonlyArray<
  | { kind: 'create'; report: Omit<Report, 'createdAt' | 'updatedAt'> }
  | { kind: 'status'; reportId: string; status: ReportStatus }
> = [
  {
    kind: 'status',
    reportId: 'rep-001',
    status: 'in_progress',
  },
  {
    kind: 'create',
    report: {
      id: 'rep-rt-101',
      title: 'Drainase Tersumbat di Jl. Veteran',
      description:
        'Aliran selokan meluap ke bahu jalan akibat tumpukan sampah plastik pasca hujan deras.',
      category: 'public_facility',
      location: {
        latitude: -7.9571,
        longitude: 112.6184,
        address: 'Jl. Veteran No. 18, Klojen, Malang',
      },
      status: 'pending',
      urgency: 'high',
      reporter: {
        name: 'Tim Siaga Warga',
        isAnonymous: false,
      },
      upvotes: 6,
    },
  },
  {
    kind: 'status',
    reportId: 'rep-002',
    status: 'resolved',
  },
  {
    kind: 'create',
    report: {
      id: 'rep-rt-102',
      title: 'Genangan Air di Simpang Sulfat',
      description:
        'Tinggi air sekitar 30cm di sisi timur perempatan, pengendara diimbau melambat.',
      category: 'flood',
      location: {
        latitude: -7.9628,
        longitude: 112.6542,
        address: 'Jl. Raya Sulfat, Blimbing, Malang',
      },
      status: 'pending',
      urgency: 'medium',
      reporter: {
        name: 'Relawan SDG 11',
        isAnonymous: false,
      },
      upvotes: 11,
    },
  },
];

function buildRealtimeEvent(tickIndex: number): RealtimeReportEvent {
  const template =
    SIMULATED_EVENTS_CATALOG[tickIndex % SIMULATED_EVENTS_CATALOG.length];
  const now = new Date().toISOString();

  if (template.kind === 'create') {
    return {
      type: 'REPORT_CREATED',
      report: {
        ...template.report,
        location: { ...template.report.location },
        reporter: template.report.reporter
          ? { ...template.report.reporter }
          : undefined,
        createdAt: now,
        updatedAt: now,
      },
      emittedAt: now,
    };
  }

  return {
    type: 'REPORT_STATUS_UPDATED',
    reportId: template.reportId,
    status: template.status,
    updatedAt: now,
  };
}

/**
 * Implementasi default simulasi real-time berbasis RxJS `interval`.
 * Interval dijamin >= 5000 ms agar tidak membebani UI/FlatList.
 */
export function createSimulatedRealtimeService(
  requestedIntervalMs?: number
): RealtimeService {
  const config = readRealtimeConfig();
  const safeIntervalMs =
    typeof requestedIntervalMs === 'number' &&
    Number.isFinite(requestedIntervalMs) &&
    requestedIntervalMs >= MIN_SIMULATION_INTERVAL_MS
      ? requestedIntervalMs
      : config.intervalMs;

  return {
    subscribe: (onEvent: (event: RealtimeReportEvent) => void): (() => void) => {
      const subscription: Subscription = interval(safeIntervalMs)
        .pipe(map((tick) => buildRealtimeEvent(tick)))
        .subscribe({
          next: (event) => {
            onEvent(event);
          },
        });

      return () => {
        subscription.unsubscribe();
      };
    },
  };
}

/**
 * Factory layanan real-time.
 * Jika `EXPO_PUBLIC_REALTIME_URL` tersedia di `.env`, dapat diarahkan ke adapter
 * WebSocket/Supabase/Firebase di masa depan tanpa menyentuh store maupun UI.
 */
export function createRealtimeService(): RealtimeService {
  const config = readRealtimeConfig();
  void config.endpointUrl;
  return createSimulatedRealtimeService(config.intervalMs);
}

export const realtimeService: RealtimeService = createRealtimeService();
