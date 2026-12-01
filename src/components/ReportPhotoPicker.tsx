/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Frontend & Performance Specialist: Naila (Anggota 2)
 *
 * ReportPhotoPicker Component
 * Komponen presentasional deklaratif untuk pemilihan, preview, penggantian,
 * dan penghapusan foto lampiran pada form laporan warga.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export interface ReportPhotoPickerProps {
  imageUri: string | null;
  isPicking: boolean;
  isDisabled?: boolean;
  errorMessage: string | null;
  onPickFromGallery: () => void;
  onTakePhoto: () => void;
  onRemovePhoto: () => void;
  onDismissError?: () => void;
}

const ReportPhotoPickerComponent: React.FC<ReportPhotoPickerProps> = ({
  imageUri,
  isPicking,
  isDisabled = false,
  errorMessage,
  onPickFromGallery,
  onTakePhoto,
  onRemovePhoto,
  onDismissError,
}) => {
  const [showReplaceOptions, setShowReplaceOptions] = useState(false);
  const [previewLoadError, setPreviewLoadError] = useState(false);

  const controlsDisabled = isPicking || isDisabled;

  useEffect(() => {
    setShowReplaceOptions(false);
    setPreviewLoadError(false);
  }, [imageUri]);

  const handleToggleReplace = () => {
    if (controlsDisabled) return;
    setShowReplaceOptions((prev) => !prev);
  };

  const handleChooseGallery = () => {
    if (controlsDisabled) return;
    setShowReplaceOptions(false);
    onPickFromGallery();
  };

  const handleChooseCamera = () => {
    if (controlsDisabled) return;
    setShowReplaceOptions(false);
    onTakePhoto();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Foto Kondisi Lapangan (Opsional)</Text>

      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{errorMessage}</Text>
          {onDismissError ? (
            <TouchableOpacity
              onPress={onDismissError}
              disabled={controlsDisabled}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Tutup pesan error foto"
              style={styles.errorDismissButton}
            >
              <Text style={styles.errorDismissText}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {isPicking ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#0284C7" />
          <Text style={styles.loadingText}>Memproses akses & foto...</Text>
        </View>
      ) : imageUri ? (
        <View style={styles.previewCard}>
          {previewLoadError ? (
            <View style={styles.previewFallback}>
              <Text style={styles.previewFallbackIcon}>🖼️</Text>
              <Text style={styles.previewFallbackText}>
                Preview gambar tidak dapat ditampilkan, tetapi URI foto tetap terlampir.
              </Text>
            </View>
          ) : (
            <Image
              source={{ uri: imageUri }}
              style={styles.previewImage}
              resizeMode="cover"
              onError={() => setPreviewLoadError(true)}
              accessible={true}
              accessibilityLabel="Preview foto kondisi lapangan yang dipilih"
            />
          )}

          <View style={styles.localUriNoteRow}>
            <Text style={styles.localUriNoteText}>
              Lampiran URI lokal sementara perangkat (belum disimpan permanen).
            </Text>
          </View>

          <View style={styles.previewActionsRow}>
            <TouchableOpacity
              style={[
                styles.replaceButton,
                controlsDisabled && styles.buttonDisabled,
              ]}
              onPress={handleToggleReplace}
              disabled={controlsDisabled}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Ganti foto laporan"
            >
              <Text style={styles.replaceButtonText}>
                {showReplaceOptions ? 'Tutup Pilihan' : 'Ganti Foto'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.removeButton,
                controlsDisabled && styles.buttonDisabled,
              ]}
              onPress={onRemovePhoto}
              disabled={controlsDisabled}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Hapus foto laporan"
            >
              <Text style={styles.removeButtonText}>Hapus Foto</Text>
            </TouchableOpacity>
          </View>

          {showReplaceOptions ? (
            <View style={styles.replaceSourceRow}>
              <TouchableOpacity
                style={[
                  styles.sourceOptionButton,
                  controlsDisabled && styles.buttonDisabled,
                ]}
                onPress={handleChooseGallery}
                disabled={controlsDisabled}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Pilih foto pengganti dari galeri"
              >
                <Text style={styles.sourceOptionText}>🖼️ Dari Galeri</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sourceOptionButton,
                  controlsDisabled && styles.buttonDisabled,
                ]}
                onPress={handleChooseCamera}
                disabled={controlsDisabled}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Ambil foto pengganti dengan kamera"
              >
                <Text style={styles.sourceOptionText}>📷 Dari Kamera</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>📷</Text>
          <Text style={styles.emptyTitle}>Belum ada foto dipilih</Text>
          <Text style={styles.emptySubtitle}>
            Tambahkan foto dari galeri atau kamera untuk memperjelas kondisi lapangan.
          </Text>

          <View style={styles.emptyActionsRow}>
            <TouchableOpacity
              style={[
                styles.pickButton,
                controlsDisabled && styles.buttonDisabled,
              ]}
              onPress={onPickFromGallery}
              disabled={controlsDisabled}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Pilih foto dari galeri"
            >
              <Text style={styles.pickButtonText}>🖼️ Pilih Galeri</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.pickButton,
                styles.cameraButton,
                controlsDisabled && styles.buttonDisabled,
              ]}
              onPress={onTakePhoto}
              disabled={controlsDisabled}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Ambil foto dengan kamera"
            >
              <Text style={styles.cameraButtonText}>📷 Ambil Foto</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

export const ReportPhotoPicker = React.memo(ReportPhotoPickerComponent);

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: '#B91C1C',
    fontWeight: '600',
  },
  errorDismissButton: {
    padding: 4,
  },
  errorDismissText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 14,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369A1',
  },
  emptyBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  emptySubtitle: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 10,
    lineHeight: 15,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  pickButton: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  pickButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  cameraButton: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  cameraButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  previewCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 170,
    backgroundColor: '#E2E8F0',
  },
  previewFallback: {
    width: '100%',
    height: 130,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  previewFallbackIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  previewFallbackText: {
    fontSize: 11,
    color: '#475569',
    textAlign: 'center',
  },
  localUriNoteRow: {
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  localUriNoteText: {
    fontSize: 10,
    color: '#64748B',
    fontStyle: 'italic',
  },
  previewActionsRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
  },
  replaceButton: {
    flex: 1,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  replaceButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  removeButton: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  removeButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  replaceSourceRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  sourceOptionButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  sourceOptionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
