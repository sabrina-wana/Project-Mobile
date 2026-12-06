
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  ListRenderItem,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FilterBar,
  InteractiveMap,
  InteractiveMapHandle,
  OfflineBanner,
  ReportCard,
  StatsOverview,
  WatermarkedPhoto,
} from '../components';
import {
  useLocationTracking,
  useNetworkStatus,
  useRealtimeSync,
  useReportPhoto,
  useReportSearch,
} from '../hooks';
import { useReports } from '../hooks/useReports';
import { calculateHaversineDistance } from '../utils/haversine';
import {
  Report,
  ReportCategory,
  ReportStatus,
  ReportUrgency,
} from '../types/report';

export default function CivicPulseDashboard() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  // Mengambil state & action dari Custom Hook
  const {
    reports,
    filteredReports,
    selectedReport,
    filter,
    stats,
    isLoading,
    error,
    addReport,
    updateStatus,
    selectReport,
    setCategoryFilter,
    setStatusFilter,
    setSearchQuery,
    resetFilters,
    refresh,
  } = useReports(true);

  const flatListRef = useRef<FlatList<Report>>(null);
  const mapRef = useRef<InteractiveMapHandle>(null);
  const mapOffsetYRef = useRef<number>(0);
  const [scrollEnabled, setScrollEnabled] = useState(true);

  const {
    location: userLocation,
    error: locationError,
    isLoading: isLocationLoading,
    isTracking: isLocationTracking,
    permissionGranted,
    permissionStatus,
  } = useLocationTracking();

  const { isOffline } = useNetworkStatus();
  useRealtimeSync(!isOffline);
  const { searchInput, onSearchChange, clearSearch } = useReportSearch();
  const {
    takePhoto,
    pickFromGallery,
    loading: isPhotoCapturing,
    error: photoError,
    watermarkProps,
    clearError: clearPhotoError,
  } = useReportPhoto();

  // Local state untuk Modal Tambah Laporan Warga
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] =
    useState<ReportCategory>('road_damage');
  const [newUrgency, setNewUrgency] =
    useState<ReportUrgency>('high');
  const [newAddress, setNewAddress] = useState('');
  const [newLat, setNewLat] = useState('-7.9600');
  const [newLng, setNewLng] = useState('112.6300');
  const [reporterName, setReporterName] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined);
  const [newImageAspectRatio, setNewImageAspectRatio] = useState<number>();
  const [newCoordinateSource, setNewCoordinateSource] = useState<
    'exif' | 'device' | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status apakah filter saat ini sedang aktif
  const isFilterActive = useMemo(() => {
    return Boolean(
      (filter.category && filter.category !== 'all') ||
      (filter.status && filter.status !== 'all') ||
      (filter.searchQuery && filter.searchQuery.trim().length > 0)
    );
  }, [filter]);

  // Menghitung jumlah laporan per kategori
  const categoryCounts = useMemo(() => {
    const counts: Record<ReportCategory | 'all', number> = {
      all: reports.length,
      road_damage: 0,
      flood: 0,
      landslide: 0,
      public_facility: 0,
    };

    reports.forEach((item) => {
      if (counts[item.category] !== undefined) {
        counts[item.category] += 1;
      }
    });

    return counts;
  }, [reports]);

  // Handler: Mengubah status laporan
  const handleStatusChange = useCallback(
    async (id: string, nextStatus: ReportStatus) => {
      try {
        await updateStatus(id, nextStatus);
      } catch (err: unknown) {
        Alert.alert(
          'Gagal Memperbarui Status',
          err instanceof Error ? err.message : 'Terjadi kesalahan sistem.'
        );
      }
    },
    [updateStatus]
  );

  // Handler: Refresh laporan (dijeda saat offline agar tidak memunculkan error)
  const handleRefresh = useCallback(async () => {
    if (isOffline) {
      return;
    }
    await refresh();
  }, [isOffline, refresh]);

  // Handler: Reset seluruh filter termasuk kueri RxJS search pipeline
  const handleResetFilters = useCallback(() => {
    resetFilters();
    clearSearch();
  }, [resetFilters, clearSearch]);

  // Handler: Ambil foto bukti ber-watermark ke sandbox lokal
  const handleAttachPhoto = useCallback(async () => {
    clearPhotoError();
    const captured = await takePhoto();
    if (captured?.uri) {
      setNewImageUrl(captured.uri);
      setNewImageAspectRatio(undefined);
      setNewLat(captured.latitude.toFixed(6));
      setNewLng(captured.longitude.toFixed(6));
      setNewCoordinateSource('device');
    }
  }, [clearPhotoError, takePhoto]);

  const handlePickPhotoFromGallery = useCallback(async () => {
    clearPhotoError();
    const selected = await pickFromGallery();
    if (selected?.uri) {
      setNewImageUrl(selected.uri);
      setNewImageAspectRatio(undefined);
      setNewLat(selected.latitude.toFixed(6));
      setNewLng(selected.longitude.toFixed(6));
      setNewCoordinateSource(selected.coordinateSource);
    }
  }, [clearPhotoError, pickFromGallery]);

  // Handler: Memilih laporan
  const handleSelectReport = useCallback(
    (id: string) => {
      if (selectedReport?.id === id) {
        selectReport(null);
      } else {
        selectReport(id);
      }
    },
    [selectedReport?.id, selectReport]
  );

  // Handler: Ketuk lokasi kartu laporan -> pilih, fokus peta, dan scroll ke peta
  const handleLocationPress = useCallback(
    (report: Report) => {
      console.log('[CivicPulseDashboard] Fokus peta ke laporan:', {
        id: report.id,
        title: report.title,
        coordinate: report.location,
      });
      selectReport(report.id);
      mapRef.current?.focusReport(report);
      flatListRef.current?.scrollToOffset({
        offset: mapOffsetYRef.current,
        animated: true,
      });
    },
    [selectReport]
  );

  // Handler: Reset fokus peta
  const handleClearSelection = useCallback(() => {
    selectReport(null);
  }, [selectReport]);

  // Handler: Pengiriman Laporan Baru
  const handleCreateReport = useCallback(async () => {
    if (!newTitle.trim()) {
      Alert.alert('Perhatian', 'Judul laporan warga wajib diisi.');
      return;
    }

    const lat = parseFloat(newLat);
    const lng = parseFloat(newLng);

    if (isNaN(lat) || isNaN(lng)) {
      Alert.alert(
        'Format Salah',
        'Koordinat Latitude dan Longitude harus berupa angka yang valid.'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      await addReport({
        title: newTitle.trim(),
        description: newDesc.trim(),
        category: newCategory,
        urgency: newUrgency,
        location: {
          latitude: lat,
          longitude: lng,
          address: newAddress.trim() || 'Lokasi Laporan Warga',
        },
        reporter: {
          name: reporterName.trim() || 'Warga Peduli',
          isAnonymous: !reporterName.trim(),
        },
        imageUrl: newImageUrl,
      });

      // Reset form input
      setNewTitle('');
      setNewDesc('');
      setNewAddress('');
      setReporterName('');
      setNewImageUrl(undefined);
      setNewImageAspectRatio(undefined);
      setNewCoordinateSource(null);
      setIsModalOpen(false);

      Alert.alert(
        'Berhasil',
        'Laporan warga berhasil dicatat dan dipublikasikan!'
      );
    } catch (err: unknown) {
      Alert.alert(
        'Gagal Menyimpan',
        err instanceof Error ? err.message : 'Gagal mengirimkan laporan warga.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [
    newTitle,
    newDesc,
    newCategory,
    newUrgency,
    newLat,
    newLng,
    newAddress,
    reporterName,
    newImageUrl,
    addReport,
  ]);

  // Key extractor untuk FlatList
  const keyExtractor = useCallback((item: Report) => item.id, []);

  // Item renderer untuk ReportCard
  const renderItem: ListRenderItem<Report> = useCallback(
    ({ item }) => {
      const distanceMeters =
        userLocation &&
        typeof item.location?.latitude === 'number' &&
        Number.isFinite(item.location.latitude) &&
        typeof item.location?.longitude === 'number' &&
        Number.isFinite(item.location.longitude)
          ? calculateHaversineDistance(userLocation, item.location)
          : null;

      return (
        <View style={styles.cardItemWrapper}>
          <ReportCard
            report={item}
            isSelected={selectedReport?.id === item.id}
            distanceMeters={distanceMeters}
            onPress={() => handleSelectReport(item.id)}
            onLocationPress={() => handleLocationPress(item)}
            onStatusChange={handleStatusChange}
          />
        </View>
      );
    },
    [
      selectedReport?.id,
      userLocation,
      handleSelectReport,
      handleLocationPress,
      handleStatusChange,
    ]
  );

  // Header gabungan FlatList
  const renderListHeader = useMemo(() => {
    return (
      <View>
        {/* 1. Header Banner & SDG 11 Context */}
        <View style={styles.heroBanner}>
          <View style={styles.bannerInfo}>
            <View style={styles.badgeSdgRow}>
              <View style={styles.sdgTag}>
                <Text style={styles.sdgTagText}>SDG 11</Text>
              </View>
              <Text style={styles.sdgSubText}>
                SUSTAINABLE CITIES & COMMUNITIES
              </Text>
            </View>

            <Text style={styles.heroTitle}>Civic Pulse Hub</Text>
            <Text style={styles.heroSubtitle}>
              Platform Pelaporan Warga Berbasis LBS & Real-time State
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setIsModalOpen(true)}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Buat Laporan Baru"
            style={styles.heroAddButton}
          >
            <Text style={styles.heroAddButtonIcon}>＋</Text>
            <Text style={styles.heroAddButtonText}>Lapor</Text>
          </TouchableOpacity>
        </View>

        {/* 2. Ringkasan Status Laporan */}
        <StatsOverview
          stats={stats}
          activeStatus={filter.status || 'all'}
          onSelectStatus={setStatusFilter}
        />

        {/* 3. Interactive Map GIS - Integrasi Dilla */}
        <View
          onLayout={(event) => {
            mapOffsetYRef.current = event.nativeEvent.layout.y;
          }}
        >
          <InteractiveMap
            ref={mapRef}
            reports={filteredReports}
            selectedReport={selectedReport}
            userLocation={userLocation}
            locationError={locationError}
            permissionGranted={permissionGranted}
            permissionStatus={permissionStatus}
            isLocationLoading={isLocationLoading}
            isLocationTracking={isLocationTracking}
            onSelectReport={(report) => selectReport(report.id)}
            setScrollEnabled={setScrollEnabled}
          />
        </View>

        {/* 4. Bilah Pencarian (RxJS) & Chip Filter Kategori */}
        <FilterBar
          searchQuery={searchInput}
          onSearchChange={onSearchChange}
          activeCategory={filter.category || 'all'}
          onSelectCategory={setCategoryFilter}
          categoryCounts={categoryCounts}
          activeStatus={filter.status || 'all'}
          onSelectStatus={setStatusFilter}
          onResetFilters={handleResetFilters}
          isFilterActive={isFilterActive}
        />

        {/* 5. Header Seksi Daftar Laporan */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrapper}>
            <Text style={styles.sectionHeading}>
              Daftar Laporan Warga
            </Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>
                {filteredReports.length}
              </Text>
            </View>
          </View>

          {isFilterActive && (
            <View style={styles.filterActiveBadge}>
              <Text style={styles.filterActiveBadgeText}>
                Filter Diterapkan
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }, [
    stats,
    filter.status,
    filter.category,
    searchInput,
    onSearchChange,
    filteredReports,
    selectedReport,
    userLocation,
    locationError,
    permissionGranted,
    permissionStatus,
    isLocationLoading,
    isLocationTracking,
    categoryCounts,
    isFilterActive,
    setStatusFilter,
    setCategoryFilter,
    handleResetFilters,
    selectReport,
  ]);

  const listContentStyle = useMemo(
    () => [styles.listContent, isTablet && styles.listContentTablet],
    [isTablet]
  );

  const emptyListComponent = useMemo(
    () => (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🔍</Text>
        <Text style={styles.emptyTitle}>Laporan Tidak Ditemukan</Text>
        <Text style={styles.emptySubtitle}>
          Tidak ada laporan yang sesuai dengan kriteria filter atau pencarian Anda.
        </Text>

        {isFilterActive && (
          <TouchableOpacity
            style={styles.emptyResetButton}
            onPress={handleResetFilters}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Reset seluruh filter"
          >
            <Text style={styles.emptyResetText}>Reset Seluruh Filter</Text>
          </TouchableOpacity>
        )}
      </View>
    ),
    [isFilterActive, handleResetFilters]
  );

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.safeArea}>
      <OfflineBanner isOffline={isOffline} />
      {watermarkProps ? (
        <WatermarkedPhoto
          ref={watermarkProps.ref as React.RefObject<View>}
          uri={watermarkProps.uri}
          latitude={watermarkProps.latitude}
          longitude={watermarkProps.longitude}
          timestamp={watermarkProps.timestamp}
          offscreen={watermarkProps.offscreen}
          style={watermarkProps.style}
          imageStyle={watermarkProps.imageStyle}
          onImageLoad={watermarkProps.onImageLoad}
          onImageError={watermarkProps.onImageError}
        />
      ) : null}

      {/* State: Loading Data Awal */}
      {isLoading && reports.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0284C7" />
          <Text style={styles.loadingTitle}>
            Memuat Civic Pulse...
          </Text>
          <Text style={styles.loadingSubtitle}>
            Menghubungkan ke Service Layer dan Single Source of Truth
          </Text>
        </View>
      ) : error && reports.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Terjadi Kesalahan</Text>
          <Text style={styles.errorDescription}>{error}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRefresh}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Muat ulang laporan"
          >
            <Text style={styles.retryButtonText}>Muat Ulang Data</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={filteredReports}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListHeaderComponent={renderListHeader}
          scrollEnabled={scrollEnabled}
          nestedScrollEnabled={true}
          contentContainerStyle={listContentStyle}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshing={isLoading}
          onRefresh={handleRefresh}
          // Optimasi performa FlatList
          initialNumToRender={6}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          ListEmptyComponent={emptyListComponent}
        />
      )}

      {/* Modal Form: Buat Laporan Warga Baru */}
      <Modal
        visible={isModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, isTablet && styles.modalCardTablet]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalHeading}>
                  Buat Laporan Warga
                </Text>
                <Text style={styles.modalSubheading}>
                  Kontribusi untuk Ketangguhan Kota (SDG 11)
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setIsModalOpen(false)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir"
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Modal Body Scroll */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              {/* 1. Judul Laporan */}
              <Text style={styles.formLabel}>Judul Laporan *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Contoh: Tanggul Jebol di Kawasan Blimbing"
                placeholderTextColor="#94A3B8"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              {/* 2. Deskripsi Detail */}
              <Text style={styles.formLabel}>
                Deskripsi Situasi / Kerusakan
              </Text>
              <TextInput
                style={[styles.formInput, styles.formTextArea]}
                placeholder="Jelaskan kondisi di lapangan secara spesifik..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={newDesc}
                onChangeText={setNewDesc}
              />

              {/* 3. Pilihan Kategori */}
              <Text style={styles.formLabel}>
                Kategori Bencana / Fasilitas *
              </Text>
              <View style={styles.formCategoryRow}>
                {(
                  [
                    { key: 'road_damage', label: '🚧 Jalan' },
                    { key: 'flood', label: '🌊 Banjir' },
                    { key: 'landslide', label: '⚠️ Longsor' },
                    { key: 'public_facility', label: '💡 Fasilitas' },
                  ] as { key: ReportCategory; label: string }[]
                ).map((cat) => {
                  const isSelected = newCategory === cat.key;

                  return (
                    <TouchableOpacity
                      key={cat.key}
                      style={[
                        styles.formCategoryChip,
                        isSelected && styles.formCategoryChipActive,
                      ]}
                      onPress={() => setNewCategory(cat.key)}
                    >
                      <Text
                        style={[
                          styles.formCategoryChipText,
                          isSelected && styles.formCategoryChipTextActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 4. Tingkat Urgensi */}
              <Text style={styles.formLabel}>Tingkat Urgensi *</Text>
              <View style={styles.formUrgencyRow}>
                {(
                  [
                    { key: 'low', label: 'Rendah', color: '#64748B' },
                    { key: 'medium', label: 'Sedang', color: '#CA8A04' },
                    { key: 'high', label: 'Tinggi', color: '#EA580C' },
                    { key: 'critical', label: 'Kritis', color: '#DC2626' },
                  ] as {
                    key: ReportUrgency;
                    label: string;
                    color: string;
                  }[]
                ).map((urg) => {
                  const isSelected = newUrgency === urg.key;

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
                      onPress={() => setNewUrgency(urg.key)}
                    >
                      <Text
                        style={[
                          styles.formUrgencyText,
                          isSelected && styles.formUrgencyTextActive,
                        ]}
                      >
                        {urg.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 5. Alamat / Patokan Lokasi */}
              <Text style={styles.formLabel}>
                Alamat / Patokan Lapangan
              </Text>
              <TextInput
                style={styles.formInput}
                placeholder="Contoh: Jl. Soekarno Hatta No. 45"
                placeholderTextColor="#94A3B8"
                value={newAddress}
                onChangeText={setNewAddress}
              />

              {/* 6. Koordinat Spasial */}
              <Text style={styles.formLabel}>
                Koordinat Spasial LBS (Lat, Lng) *
              </Text>
              <View style={styles.formCoordRow}>
                <View style={styles.formCoordCol}>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Latitude"
                    placeholderTextColor="#94A3B8"
                    value={newLat}
                    onChangeText={setNewLat}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.formCoordCol}>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Longitude"
                    placeholderTextColor="#94A3B8"
                    value={newLng}
                    onChangeText={setNewLng}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* 7. Foto Bukti Laporan (Sandbox Lokal) */}
              <Text style={styles.formLabel}>
                Foto Bukti Lapangan (Opsional)
              </Text>
              <View style={styles.photoActionRow}>
                <TouchableOpacity
                  style={styles.photoCaptureButton}
                  onPress={handleAttachPhoto}
                  disabled={isPhotoCapturing || isSubmitting}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Ambil foto bukti laporan"
                >
                  <Text style={styles.photoCaptureText}>
                    {isPhotoCapturing ? 'Menyiapkan Foto...' : '📷 Ambil Foto Ber-Watermark'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.photoCaptureButton}
                  onPress={handlePickPhotoFromGallery}
                  disabled={isPhotoCapturing || isSubmitting}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih foto dari galeri"
                >
                  <Text style={styles.photoCaptureText}>Pilih Galeri</Text>
                </TouchableOpacity>
                {newImageUrl ? (
                  <TouchableOpacity
                    style={styles.photoClearButton}
                    onPress={() => {
                      setNewImageUrl(undefined);
                      setNewImageAspectRatio(undefined);
                      setNewCoordinateSource(null);
                    }}
                  >
                    <Text style={styles.photoClearText}>Hapus</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {photoError ? (
                <Text style={styles.photoErrorText}>{photoError}</Text>
              ) : null}
              {newImageUrl ? (
                <Image
                  source={{ uri: newImageUrl }}
                  style={[
                    styles.modalPhotoPreview,
                    { aspectRatio: newImageAspectRatio ?? 4 / 3 },
                  ]}
                  resizeMode="contain"
                  onLoad={({ nativeEvent }) => {
                    const { width: imageWidth, height: imageHeight } =
                      nativeEvent.source;
                    if (imageWidth > 0 && imageHeight > 0) {
                      setNewImageAspectRatio(imageWidth / imageHeight);
                    }
                  }}
                />
              ) : null}
              {newImageUrl ? (
                <>
                  <Text style={styles.photoStorageText}>
                    Foto tersimpan di penyimpanan aplikasi.
                  </Text>
                  {newCoordinateSource === 'device' ? (
                    <Text style={styles.photoStorageText}>
                      Koordinat memakai posisi perangkat saat ini.
                    </Text>
                  ) : null}
                </>
              ) : null}

              {/* 8. Nama Pelapor */}
              <Text style={styles.formLabel}>
                Nama Pelapor (Kosongkan jika Anonim)
              </Text>
              <TextInput
                style={styles.formInput}
                placeholder="Nama Anda atau Komunitas"
                placeholderTextColor="#94A3B8"
                value={reporterName}
                onChangeText={setReporterName}
              />
            </ScrollView>

            {/* Modal Actions */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSubmitButton}
                onPress={handleCreateReport}
                disabled={isSubmitting}
              >
                <Text style={styles.modalSubmitText}>
                  {isSubmitting ? 'Mengirim...' : 'Kirim Laporan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  heroBanner: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerInfo: {
    flex: 1,
    paddingRight: 12,
  },
  badgeSdgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  sdgTag: {
    backgroundColor: '#FD9D24',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 6,
  },
  sdgTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  sdgSubText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#E0F2FE',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  heroSubtitle: {
    fontSize: 11,
    color: '#BAE6FD',
    marginTop: 2,
    lineHeight: 15,
  },
  heroAddButton: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  heroAddButtonIcon: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0284C7',
    marginRight: 4,
  },
  heroAddButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  sectionTitleWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  countPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterActiveBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  filterActiveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  listContent: {
    paddingBottom: 24,
  },
  listContentTablet: {
    maxWidth: 800,
    alignSelf: 'center',
    width: '100%',
  },
  cardItemWrapper: {
    paddingHorizontal: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 12,
  },
  loadingSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  errorIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#DC2626',
  },
  errorDescription: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
    maxWidth: 280,
  },
  emptyResetButton: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyResetText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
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
    maxHeight: '85%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  modalCardTablet: {
    maxWidth: 540,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubheading: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#94A3B8',
  },
  modalScrollContent: {
    padding: 18,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
    marginTop: 8,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  formTextArea: {
    height: 65,
    textAlignVertical: 'top',
  },
  formCategoryRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  formCategoryChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  formCategoryChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  formCategoryChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  formCategoryChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  formUrgencyRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  formUrgencyChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  formUrgencyText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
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
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FAFAFC',
  },
  modalCancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modalSubmitButton: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  modalSubmitText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  photoCaptureButton: {
    flex: 1,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  photoCaptureText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  photoClearButton: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  photoClearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  photoErrorText: {
    fontSize: 11,
    color: '#B45309',
    marginBottom: 6,
  },
  modalPhotoPreview: {
    width: '100%',
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    marginBottom: 8,
  },
  photoStorageText: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 4,
  },
});
