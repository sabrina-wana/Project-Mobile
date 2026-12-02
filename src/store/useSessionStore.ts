/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead System Architect: Sabrina (Anggota 1)
 *
 * Central Session Store (Milestone 2 - Pertemuan 10)
 *
 * Arsitektur:
 * 1. Unidirectional Data Flow (UDF): UI -> Action -> SecureStorage -> Immutable State Update.
 * 2. Hardware-Backed Encryption: Seluruh pembacaan/penulisan sensitif diisolasi melalui `secureStorage.ts`.
 * 3. Data Minimization: NIK mentah tidak pernah masuk ke Zustand state, hanya versi masking.
 * 4. Graceful Fallbacks: Jika SecureStore tidak tersedia atau data korup, sesi kembali ke signed-out tanpa crash.
 */

import { create } from 'zustand';
import {
  isSecureStoreAvailable,
  SECURE_KEYS,
  secureDelete,
  secureGet,
  secureGetJson,
  secureSet,
  secureSetJson,
} from '../services/secureStorage';
import { ReporterProfile, SignInPayload } from '../types/session';

export interface SessionState {
  token: string | null;
  profile: ReporterProfile | null;
  nikMasked: string | null;
  isHydrated: boolean;
  error: string | null;
}

export interface SessionActions {
  hydrate: () => Promise<void>;
  signIn: (payload: SignInPayload) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export type SessionStore = SessionState & SessionActions;

/**
 * Menyamarkan NIK menjadi format: 4 digit awal + bintang + 4 digit akhir.
 * Contoh: "3573011205980001" -> "3573********0001".
 */
export function maskNik(rawNik: string): string {
  const normalized = rawNik.replace(/\s+/g, '');
  if (normalized.length <= 8) {
    return '*'.repeat(Math.max(normalized.length, 4));
  }
  const prefix = normalized.slice(0, 4);
  const suffix = normalized.slice(-4);
  const stars = '*'.repeat(normalized.length - 8);
  return `${prefix}${stars}${suffix}`;
}

function isValidProfile(value: unknown): value is ReporterProfile {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<ReporterProfile>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    (candidate.role === 'citizen' ||
      candidate.role === 'volunteer' ||
      candidate.role === 'responder')
  );
}

const SIGNED_OUT_STATE: Omit<SessionState, 'isHydrated'> = {
  token: null,
  profile: null,
  nikMasked: null,
  error: null,
};

export const useSessionStore = create<SessionStore>((set) => ({
  ...SIGNED_OUT_STATE,
  isHydrated: false,

  hydrate: async () => {
    try {
      const available = await isSecureStoreAvailable();
      if (!available) {
        set({
          ...SIGNED_OUT_STATE,
          isHydrated: true,
        });
        return;
      }

      const [storedToken, storedNik, storedProfile] = await Promise.all([
        secureGet(SECURE_KEYS.auth_token),
        secureGet(SECURE_KEYS.reporter_nik),
        secureGetJson<unknown>(SECURE_KEYS.reporter_profile),
      ]);

      // Belum ada sesi tersimpan -> fallback signed-out normal
      if (!storedToken && !storedNik && storedProfile === null) {
        set({
          ...SIGNED_OUT_STATE,
          isHydrated: true,
        });
        return;
      }

      // Data sesi tidak lengkap atau korup -> kembali ke signed-out tanpa crash
      if (!storedToken || !storedNik || !isValidProfile(storedProfile)) {
        await Promise.all([
          secureDelete(SECURE_KEYS.auth_token),
          secureDelete(SECURE_KEYS.reporter_nik),
          secureDelete(SECURE_KEYS.reporter_profile),
        ]);
        set({
          token: null,
          profile: null,
          nikMasked: null,
          isHydrated: true,
          error: 'Data sesi tersimpan tidak valid. Silakan masuk kembali.',
        });
        return;
      }

      const masked = maskNik(storedNik);

      set({
        token: storedToken,
        profile: { ...storedProfile },
        nikMasked: masked,
        isHydrated: true,
        error: null,
      });
    } catch {
      set({
        token: null,
        profile: null,
        nikMasked: null,
        isHydrated: true,
        error: 'Gagal memulihkan sesi dari penyimpanan aman.',
      });
    }
  },

  signIn: async (payload: SignInPayload): Promise<boolean> => {
    try {
      const trimmedToken = payload.token?.trim();
      const trimmedNik = payload.nik?.replace(/\s+/g, '');

      if (!trimmedToken || !trimmedNik || !isValidProfile(payload.profile)) {
        set({
          error: 'Kredensial atau profil pelapor tidak valid.',
        });
        return false;
      }

      const available = await isSecureStoreAvailable();
      if (!available) {
        set({
          error: 'Penyimpanan aman perangkat (SecureStore) tidak tersedia.',
        });
        return false;
      }

      const profileSnapshot: ReporterProfile = { ...payload.profile };
      const [tokenSaved, nikSaved, profileSaved] = await Promise.all([
        secureSet(SECURE_KEYS.auth_token, trimmedToken),
        secureSet(SECURE_KEYS.reporter_nik, trimmedNik),
        secureSetJson(SECURE_KEYS.reporter_profile, profileSnapshot),
      ]);

      if (!tokenSaved || !nikSaved || !profileSaved) {
        await Promise.all([
          secureDelete(SECURE_KEYS.auth_token),
          secureDelete(SECURE_KEYS.reporter_nik),
          secureDelete(SECURE_KEYS.reporter_profile),
        ]);
        set({
          ...SIGNED_OUT_STATE,
          isHydrated: true,
          error: 'Gagal menyimpan sesi ke penyimpanan terenkripsi perangkat.',
        });
        return false;
      }

      const masked = maskNik(trimmedNik);

      set({
        token: trimmedToken,
        profile: profileSnapshot,
        nikMasked: masked,
        isHydrated: true,
        error: null,
      });
      return true;
    } catch {
      set({
        ...SIGNED_OUT_STATE,
        isHydrated: true,
        error: 'Terjadi kesalahan saat menyimpan sesi aman.',
      });
      return false;
    }
  },

  signOut: async () => {
    try {
      const results = await Promise.all([
        secureDelete(SECURE_KEYS.auth_token),
        secureDelete(SECURE_KEYS.reporter_nik),
        secureDelete(SECURE_KEYS.reporter_profile),
      ]);

      const allCleared = results.every(Boolean);

      set({
        token: null,
        profile: null,
        nikMasked: null,
        isHydrated: true,
        error: allCleared ? null : 'Sebagian data sesi gagal dihapus dari perangkat.',
      });
    } catch {
      set({
        token: null,
        profile: null,
        nikMasked: null,
        isHydrated: true,
        error: 'Gagal keluar dari sesi secara bersih.',
      });
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
