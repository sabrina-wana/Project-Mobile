/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Modul Scoped Storage / Document Vault oleh Dilla (Anggota 3)
 *
 * Mengelola penyimpanan permanen foto laporan di dalam direktori dokumen aplikasi
 * menggunakan API klasik expo-file-system (Expo SDK 52).
 */

import {
  copyAsync,
  deleteAsync,
  documentDirectory,
  getInfoAsync,
  makeDirectoryAsync,
  readDirectoryAsync,
} from 'expo-file-system';

/**
 * Direktori utama penyimpanan foto laporan permanen.
 */
export const VAULT_DIR: string = documentDirectory
  ? documentDirectory + 'reports/'
  : '';

/**
 * Kode error terstruktur untuk operasi Document Vault.
 */
export type VaultErrorCode = 'NOT_FOUND' | 'STORAGE_FULL' | 'IO_ERROR';

/**
 * Metadata file yang tersedia di dalam Document Vault.
 */
export interface VaultFileInfo {
  exists: true;
  uri: string;
  size: number;
  isDirectory: boolean;
  modificationTime: number;
  md5?: string;
}

/**
 * Error khusus modul Document Vault dengan pesan Bahasa Indonesia yang jelas.
 */
export class VaultError extends Error {
  public readonly code: VaultErrorCode;
  public readonly cause?: unknown;

  constructor(code: VaultErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, VaultError.prototype);
  }
}

const ensureVaultDirAvailable = (): string => {
  if (!documentDirectory || !VAULT_DIR) {
    throw new VaultError(
      'IO_ERROR',
      'Direktori penyimpanan dokumen perangkat tidak tersedia.'
    );
  }

  return VAULT_DIR;
};

const toVaultError = (error: unknown, fallbackMessage: string): VaultError => {
  if (error instanceof VaultError) {
    return error;
  }

  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes('enospc') ||
    normalized.includes('no space') ||
    normalized.includes('disk full') ||
    normalized.includes('storage full') ||
    normalized.includes('insufficient storage')
  ) {
    return new VaultError(
      'STORAGE_FULL',
      'Penyimpanan perangkat penuh. Kosongkan ruang penyimpanan lalu coba lagi.',
      error
    );
  }

  if (
    normalized.includes('enoent') ||
    normalized.includes('no such file') ||
    normalized.includes('not found') ||
    normalized.includes('does not exist') ||
    normalized.includes('filenotfound')
  ) {
    return new VaultError(
      'NOT_FOUND',
      'File atau folder yang diminta tidak ditemukan.',
      error
    );
  }

  return new VaultError('IO_ERROR', fallbackMessage, error);
};

const extractExtension = (uri: string): string => {
  const cleanUri = uri.split('?')[0].split('#')[0];
  const fileName = cleanUri.split('/').pop() ?? '';
  const dotIndex = fileName.lastIndexOf('.');

  if (dotIndex === -1 || dotIndex === fileName.length - 1) {
    return 'jpg';
  }

  const rawExt = fileName.slice(dotIndex + 1).toLowerCase();
  const sanitizedExt = rawExt.replace(/[^a-z0-9]/g, '');

  return sanitizedExt.length > 0 && sanitizedExt.length <= 10
    ? sanitizedExt
    : 'jpg';
};

const sanitizeReportId = (reportId: string): string => {
  const sanitized = reportId.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return sanitized.length > 0 ? sanitized : 'report';
};

/**
 * Menginisialisasi folder penyimpanan laporan jika belum ada (idempotent).
 */
export const initVault = async (): Promise<void> => {
  try {
    const vaultDir = ensureVaultDirAvailable();
    const dirInfo = await getInfoAsync(vaultDir);

    if (dirInfo.exists) {
      if (!dirInfo.isDirectory) {
        throw new VaultError(
          'IO_ERROR',
          'Lokasi folder laporan sudah ditempati oleh file lain.'
        );
      }
      return;
    }

    await makeDirectoryAsync(vaultDir, { intermediates: true });
  } catch (error) {
    throw toVaultError(
      error,
      'Gagal menyiapkan folder penyimpanan foto laporan.'
    );
  }
};

/**
 * Menyalin foto sementara (misalnya dari kamera atau galeri) ke vault permanen
 * dengan nama file unik dan mengembalikan URI permanennya.
 */
export const savePhoto = async (
  tempUri: string,
  reportId: string
): Promise<string> => {
  try {
    if (!tempUri || !tempUri.trim()) {
      throw new VaultError(
        'NOT_FOUND',
        'URI foto sementara tidak valid atau kosong.'
      );
    }

    if (!reportId || !reportId.trim()) {
      throw new VaultError(
        'IO_ERROR',
        'ID laporan wajib diisi untuk menyimpan foto.'
      );
    }

    const vaultDir = ensureVaultDirAvailable();
    await initVault();

    const sourceInfo = await getInfoAsync(tempUri);
    if (!sourceInfo.exists) {
      throw new VaultError(
        'NOT_FOUND',
        'File foto sementara tidak ditemukan atau sudah dihapus.'
      );
    }

    if (sourceInfo.isDirectory) {
      throw new VaultError(
        'IO_ERROR',
        'Sumber foto yang dipilih berupa folder, bukan file gambar.'
      );
    }

    const safeReportId = sanitizeReportId(reportId);
    const extension = extractExtension(tempUri);
    const timestamp = Date.now().toString(36);
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const fileName = `${safeReportId}_${timestamp}_${randomSuffix}.${extension}`;
    const destinationUri = `${vaultDir}${fileName}`;

    await copyAsync({
      from: tempUri,
      to: destinationUri,
    });

    const savedInfo = await getInfoAsync(destinationUri);
    if (!savedInfo.exists) {
      throw new VaultError(
        'IO_ERROR',
        'Foto gagal disimpan ke penyimpanan permanen.'
      );
    }

    return destinationUri;
  } catch (error) {
    throw toVaultError(
      error,
      'Gagal menyalin foto laporan ke penyimpanan permanen.'
    );
  }
};

/**
 * Mengambil daftar seluruh URI file yang tersimpan di dalam folder vault.
 */
export const listFiles = async (): Promise<string[]> => {
  try {
    const vaultDir = ensureVaultDirAvailable();
    await initVault();

    const fileNames = await readDirectoryAsync(vaultDir);
    return fileNames.map((fileName) => `${vaultDir}${fileName}`);
  } catch (error) {
    throw toVaultError(
      error,
      'Gagal membaca daftar file dari penyimpanan laporan.'
    );
  }
};

/**
 * Mengambil metadata lengkap sebuah file berdasarkan URI-nya.
 */
export const getFileInfo = async (uri: string): Promise<VaultFileInfo> => {
  try {
    if (!uri || !uri.trim()) {
      throw new VaultError('NOT_FOUND', 'URI file tidak valid atau kosong.');
    }

    const info = await getInfoAsync(uri);
    if (!info.exists) {
      throw new VaultError(
        'NOT_FOUND',
        'File tidak ditemukan di penyimpanan laporan.'
      );
    }

    return {
      exists: true,
      uri: info.uri,
      size: info.size,
      isDirectory: info.isDirectory,
      modificationTime: info.modificationTime,
      md5: info.md5,
    };
  } catch (error) {
    throw toVaultError(
      error,
      'Gagal membaca informasi file dari penyimpanan.'
    );
  }
};

/**
 * Menghapus file dari vault berdasarkan URI-nya.
 */
export const deleteFile = async (uri: string): Promise<void> => {
  try {
    if (!uri || !uri.trim()) {
      throw new VaultError(
        'NOT_FOUND',
        'URI file yang akan dihapus tidak valid atau kosong.'
      );
    }

    const info = await getInfoAsync(uri);
    if (!info.exists) {
      throw new VaultError(
        'NOT_FOUND',
        'File yang akan dihapus tidak ditemukan.'
      );
    }

    if (info.isDirectory) {
      throw new VaultError(
        'IO_ERROR',
        'Target penghapusan adalah folder, bukan file.'
      );
    }

    await deleteAsync(uri, { idempotent: false });
  } catch (error) {
    throw toVaultError(
      error,
      'Gagal menghapus file dari penyimpanan laporan.'
    );
  }
};

/**
 * Mengecek secara aman apakah file masih tersedia sebelum ditampilkan di UI.
 */
export const isFileAvailable = async (uri: string): Promise<boolean> => {
  try {
    if (!uri || !uri.trim()) {
      return false;
    }

    const info = await getInfoAsync(uri);
    return info.exists && !info.isDirectory;
  } catch (error) {
    console.warn('[fileVault] Gagal memeriksa ketersediaan file:', error);
    return false;
  }
};
