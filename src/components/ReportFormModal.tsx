import React, { useCallback, useEffect } from 'react';
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { ReportCategory, ReportUrgency } from '../types/report';

export interface ReportFormModalProps {
  visible: boolean;
  title: string;
  description: string;
  category: ReportCategory;
  urgency: ReportUrgency;
  address: string;
  latitude: string;
  longitude: string;
  reporterName: string;
  imageUrl?: string;
  isPhotoCapturing: boolean;
  photoError: string | null;
  isSubmitting: boolean;
  onChangeTitle: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onSelectCategory: (category: ReportCategory) => void;
  onSelectUrgency: (urgency: ReportUrgency) => void;
  onChangeAddress: (value: string) => void;
  onChangeLatitude: (value: string) => void;
  onChangeLongitude: (value: string) => void;
  onChangeReporterName: (value: string) => void;
  onAttachPhoto: () => void;
  onClearPhoto: () => void;
  onClose: () => void;
  onSubmit: () => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ key: ReportCategory; label: string }> = [
  { key: 'road_damage', label: '🚧 Jalan' },
  { key: 'flood', label: '🌊 Banjir' },
  { key: 'landslide', label: '⚠️ Longsor' },
  { key: 'public_facility', label: '💡 Fasilitas' },
];

const URGENCY_OPTIONS: ReadonlyArray<{
  key: ReportUrgency;
  label: string;
  color: string;
  symbol: string;
}> = [
  { key: 'low', label: 'Rendah', color: '#475569', symbol: '🟢' },
  { key: 'medium', label: 'Sedang', color: '#A16207', symbol: '⚠️' },
  { key: 'high', label: 'Tinggi', color: '#C2410C', symbol: '🔥' },
  { key: 'critical', label: 'Kritis', color: '#B91C1C', symbol: '⚡' },
];

const PRESS_SPRING_CONFIG = { damping: 16, stiffness: 280, mass: 0.6 };

/**
 * Formulir laporan warga.
 *
 * Catatan arsitektur: formulir dirender sebagai lapisan (overlay) di dalam pohon
 * komponen layar, bukan memakai <Modal> native. Pada Expo Go SDK 52 (mode
 * Bridgeless) <Modal> sempat menghasilkan jendela berukuran nol yang menelan
 * seluruh sentuhan. Tombol Back Android ditangani lewat BackHandler dengan
 * cleanup saat ditutup atau unmount.
 */
const ReportFormModalComponent: React.FC<ReportFormModalProps> = ({
  visible,
  title,
  description,
  category,
  urgency,
  address,
  latitude,
  longitude,
  reporterName,
  imageUrl,
  isPhotoCapturing,
  photoError,
  isSubmitting,
  onChangeTitle,
  onChangeDescription,
  onSelectCategory,
  onSelectUrgency,
  onChangeAddress,
  onChangeLatitude,
  onChangeLongitude,
  onChangeReporterName,
  onAttachPhoto,
  onClearPhoto,
  onClose,
  onSubmit,
}) => {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const submitScale = useSharedValue(1);

  const isLandscape = width > height;
  const isWide = width >= 680;

  const submitAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: submitScale.value }],
  }));

  const handleSubmitPressIn = useCallback(() => {
    if (!reduceMotion && !isSubmitting) {
      submitScale.value = withSpring(0.96, PRESS_SPRING_CONFIG);
    }
  }, [isSubmitting, reduceMotion, submitScale]);

  const handleSubmitPressOut = useCallback(() => {
    if (!reduceMotion) {
      submitScale.value = withSpring(1, PRESS_SPRING_CONFIG);
    }
  }, [reduceMotion, submitScale]);

  // Tombol Back Android menutup formulir selama formulir terbuka.
  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!isSubmitting) {
          onClose();
        }
        return true;
      }
    );

    return () => {
      subscription.remove();
    };
  }, [visible, isSubmitting, onClose]);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(150)}
      accessibilityViewIsModal={true}
      style={styles.overlayRoot}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
        style={styles.modalOverlay}
      >
        <View
          style={[
            styles.modalCard,
            isWide && styles.modalCardWide,
            isLandscape && styles.modalCardLandscape,
          ]}
        >
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderText}>
              <Text style={styles.modalHeading}>Buat Laporan Warga</Text>
              <Text style={styles.modalSubheading}>
                Kontribusi untuk Ketangguhan Kota (SDG 11)
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              disabled={isSubmitting}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Tutup formulir buat laporan"
              accessibilityState={{ disabled: isSubmitting }}
              style={styles.modalCloseButton}
            >
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modalScrollContent}
          >
            <Text style={styles.formLabel}>Judul Laporan *</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Contoh: Tanggul Jebol di Kawasan Blimbing"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={onChangeTitle}
              accessible={true}
              accessibilityLabel="Judul laporan warga"
            />

            <Text style={styles.formLabel}>Deskripsi Situasi / Kerusakan</Text>
            <TextInput
              style={[styles.formInput, styles.formTextArea]}
              placeholder="Jelaskan kondisi di lapangan secara spesifik..."
              placeholderTextColor="#64748B"
              multiline
              numberOfLines={3}
              value={description}
              onChangeText={onChangeDescription}
              accessible={true}
              accessibilityLabel="Deskripsi situasi atau kerusakan"
            />

            <Text style={styles.formLabel}>Kategori Bencana / Fasilitas *</Text>
            <View style={styles.formChipWrap}>
              {CATEGORY_OPTIONS.map((cat) => {
                const isSelected = category === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    style={[
                      styles.formCategoryChip,
                      isSelected && styles.formCategoryChipActive,
                    ]}
                    onPress={() => onSelectCategory(cat.key)}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Kategori ${cat.label}`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.formCategoryChipText,
                        isSelected && styles.formCategoryChipTextActive,
                      ]}
                    >
                      {isSelected ? `✓ ${cat.label}` : cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.formLabel}>Tingkat Urgensi *</Text>
            <View style={styles.formChipWrap}>
              {URGENCY_OPTIONS.map((urg) => {
                const isSelected = urgency === urg.key;
                return (
                  <TouchableOpacity
                    key={urg.key}
                    style={[
                      styles.formUrgencyChip,
                      isSelected && {
                        backgroundColor: urg.color,
                        borderColor: urg.color,
                      },
                    ]}
                    onPress={() => onSelectUrgency(urg.key)}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Urgensi ${urg.label}`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.formUrgencyText,
                        isSelected && styles.formUrgencyTextActive,
                      ]}
                    >
                      {isSelected
                        ? `✓ ${urg.symbol} ${urg.label}`
                        : `${urg.symbol} ${urg.label}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.formLabel}>Alamat / Patokan Lapangan</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Contoh: Jl. Soekarno Hatta No. 45"
              placeholderTextColor="#64748B"
              value={address}
              onChangeText={onChangeAddress}
              accessible={true}
              accessibilityLabel="Alamat atau patokan lapangan"
            />

            <Text style={styles.formLabel}>Koordinat Spasial LBS (Lat, Lng) *</Text>
            <View style={styles.formCoordRow}>
              <View style={styles.formCoordCol}>
                <TextInput
                  style={styles.formInput}
                  placeholder="Latitude"
                  placeholderTextColor="#64748B"
                  value={latitude}
                  onChangeText={onChangeLatitude}
                  keyboardType="numeric"
                  accessible={true}
                  accessibilityLabel="Koordinat Latitude"
                />
              </View>

              <View style={styles.formCoordCol}>
                <TextInput
                  style={styles.formInput}
                  placeholder="Longitude"
                  placeholderTextColor="#64748B"
                  value={longitude}
                  onChangeText={onChangeLongitude}
                  keyboardType="numeric"
                  accessible={true}
                  accessibilityLabel="Koordinat Longitude"
                />
              </View>
            </View>

            <Text style={styles.formLabel}>Foto Bukti Lapangan (Opsional)</Text>
            <View style={styles.photoActionRow}>
              <TouchableOpacity
                style={styles.photoCaptureButton}
                onPress={onAttachPhoto}
                disabled={isPhotoCapturing || isSubmitting}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Ambil foto bukti laporan ber-watermark"
                accessibilityState={{
                  disabled: isPhotoCapturing || isSubmitting,
                }}
              >
                <Text style={styles.photoCaptureText}>
                  {isPhotoCapturing
                    ? 'Menyiapkan Foto...'
                    : '📷 Ambil Foto Ber-Watermark'}
                </Text>
              </TouchableOpacity>

              {imageUrl ? (
                <TouchableOpacity
                  style={styles.photoClearButton}
                  onPress={onClearPhoto}
                  disabled={isSubmitting}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus foto bukti laporan"
                  accessibilityState={{ disabled: isSubmitting }}
                >
                  <Text style={styles.photoClearText}>Hapus</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {photoError ? (
              <Text style={styles.photoErrorText}>{photoError}</Text>
            ) : null}

            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.modalPhotoPreview}
                resizeMode="cover"
                accessible={true}
                accessibilityLabel="Pratinjau foto bukti laporan"
              />
            ) : null}

            <Text style={styles.formLabel}>Nama Pelapor (Kosongkan jika Anonim)</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Nama Anda atau Komunitas"
              placeholderTextColor="#64748B"
              value={reporterName}
              onChangeText={onChangeReporterName}
              accessible={true}
              accessibilityLabel="Nama pelapor"
            />
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={onClose}
              disabled={isSubmitting}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Batal membuat laporan"
              accessibilityState={{ disabled: isSubmitting }}
            >
              <Text style={styles.modalCancelText}>Batal</Text>
            </TouchableOpacity>

            <Animated.View style={submitAnimatedStyle}>
              <Pressable
                style={[
                  styles.modalSubmitButton,
                  isSubmitting && styles.modalSubmitButtonDisabled,
                ]}
                onPress={onSubmit}
                onPressIn={handleSubmitPressIn}
                onPressOut={handleSubmitPressOut}
                disabled={isSubmitting}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Kirim laporan warga"
                accessibilityState={{ disabled: isSubmitting }}
              >
                <Text style={styles.modalSubmitText}>
                  {isSubmitting ? 'Mengirim...' : 'Kirim Laporan'}
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
};

export const ReportFormModal = React.memo(ReportFormModalComponent);

const styles = StyleSheet.create({
  // elevation tinggi agar lapisan ini tidak tertimpa kartu laporan (elevation) di Android
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxHeight: '90%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  modalCardWide: {
    maxWidth: 560,
  },
  modalCardLandscape: {
    maxHeight: '96%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderText: {
    flex: 1,
    paddingRight: 8,
  },
  modalHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubheading: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  modalCloseButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  modalCloseText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#475569',
  },
  modalScrollContent: {
    padding: 18,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
    marginTop: 10,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    fontSize: 13,
    color: '#0F172A',
  },
  formTextArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  formChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  formCategoryChip: {
    minWidth: '47%',
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCategoryChipActive: {
    backgroundColor: '#0369A1',
    borderColor: '#0369A1',
  },
  formCategoryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  formCategoryChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  formUrgencyChip: {
    minWidth: '47%',
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formUrgencyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  formUrgencyTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  formCoordRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formCoordCol: {
    flex: 1,
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  photoCaptureButton: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#7DD3FC',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCaptureText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  photoClearButton: {
    minHeight: 44,
    minWidth: 64,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoClearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  photoErrorText: {
    fontSize: 11,
    color: '#92400E',
    marginBottom: 6,
  },
  modalPhotoPreview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    marginBottom: 8,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FAFAFC',
  },
  modalCancelButton: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  modalSubmitButton: {
    minHeight: 44,
    backgroundColor: '#0369A1',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  modalSubmitButtonDisabled: {
    opacity: 0.6,
  },
  modalSubmitText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});