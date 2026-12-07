/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead System Architect: Sabrina (Anggota 1)
 *
 * Session & Identity Types (Milestone 2 - Pertemuan 10)
 * Kontrak tipe untuk profil pelapor terautentikasi dan payload sesi.
 * NIK mentah tidak pernah disimpan ke dalam state aplikasi maupun AsyncStorage.
 */

export interface ReporterProfile {
  id: string;
  name: string;
  role: 'citizen' | 'volunteer' | 'responder';
  district?: string;
  isAnonymous?: boolean;
}

export interface SignInPayload {
  token: string;
  nik: string;
  profile: ReporterProfile;
}
