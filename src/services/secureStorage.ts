/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead System Architect: Sabrina (Anggota 1)
 *
 * Secure Storage Service Layer (Milestone 2 - Pertemuan 10)
 *
 * Service Isolation:
 * Satu-satunya file di seluruh proyek yang diizinkan mengimpor `expo-secure-store`.
 * Menggunakan hardware-backed keystore/keychain dengan kebijakan akses
 * `WHEN_UNLOCKED_THIS_DEVICE_ONLY` dan error handling defensif.
 */

import * as SecureStore from 'expo-secure-store';

/**
 * Daftar key terpusat untuk SecureStore.
 * Karakter yang diizinkan: huruf, angka, ".", "-", "_".
 */
export const SECURE_KEYS = {
  auth_token: 'civic_pulse.auth_token',
  reporter_nik: 'civic_pulse.reporter_nik',
  reporter_profile: 'civic_pulse.reporter_profile',
} as const;

export type SecureKey = (typeof SECURE_KEYS)[keyof typeof SECURE_KEYS];

const VALID_SECURE_KEY_REGEX = /^[a-zA-Z0-9._-]+$/;

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function isValidSecureKey(key: string): boolean {
  return typeof key === 'string' && key.length > 0 && VALID_SECURE_KEY_REGEX.test(key);
}

/**
 * Memeriksa apakah SecureStore tersedia pada perangkat saat ini.
 */
export async function isSecureStoreAvailable(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Menyimpan nilai string terenkripsi ke SecureStore.
 * Mengembalikan `true` jika berhasil, `false` jika gagal.
 */
export async function secureSet(key: SecureKey, value: string): Promise<boolean> {
  try {
    if (!isValidSecureKey(key) || typeof value !== 'string') {
      return false;
    }

    const available = await isSecureStoreAvailable();
    if (!available) {
      return false;
    }

    await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Membaca nilai string terenkripsi dari SecureStore.
 * Mengembalikan `null` jika tidak ditemukan, tidak tersedia, atau gagal.
 */
export async function secureGet(key: SecureKey): Promise<string | null> {
  try {
    if (!isValidSecureKey(key)) {
      return null;
    }

    const available = await isSecureStoreAvailable();
    if (!available) {
      return null;
    }

    return await SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS);
  } catch {
    return null;
  }
}

/**
 * Menghapus entri dari SecureStore berdasarkan key.
 * Mengembalikan `true` jika berhasil, `false` jika gagal.
 */
export async function secureDelete(key: SecureKey): Promise<boolean> {
  try {
    if (!isValidSecureKey(key)) {
      return false;
    }

    const available = await isSecureStoreAvailable();
    if (!available) {
      return false;
    }

    await SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Menyimpan objek JSON secara terenkripsi ke SecureStore.
 * Mengembalikan `true` jika berhasil, `false` jika serialisasi atau penyimpanan gagal.
 */
export async function secureSetJson<T>(key: SecureKey, value: T): Promise<boolean> {
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== 'string') {
      return false;
    }

    return await secureSet(key, serialized);
  } catch {
    return false;
  }
}

/**
 * Membaca dan mem-parse objek JSON dari SecureStore.
 * Mengembalikan `null` jika key kosong, data korup, atau gagal.
 */
export async function secureGetJson<T>(key: SecureKey): Promise<T | null> {
  try {
    const raw = await secureGet(key);
    if (raw === null) {
      return null;
    }

    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
