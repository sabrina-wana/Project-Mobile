import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  LayoutChangeEvent,
  ListRenderItem,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FilterBar,
  InteractiveMap,
  InteractiveMapHandle,
  OfflineBanner,
  ReportCard,
  ReportFormModal,
  SkeletonCard,
  SkeletonStats,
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
import {
  Report,
  ReportCategory,
  ReportStatus,
  ReportUrgency,
} from '../types/report';
import { calculateHaversineDistance } from '../utils/haversine';

const ADD_BUTTON_SPRING = { damping: 16, stiffness: 280, mass: 0.6 };

export default function CivicPulseDashboard() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = width >= 768;
  const numColumns = isLandscape || isTablet ? 2 : 1;
  const mapHeight = isLandscape
    ? Math.min(200, Math.max(150, Math.round(height * 0.4)))
    : 300;

  const reduceMotion = useReducedMotion();
  const addButtonScale = useSharedValue(1);
  const addButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addButtonScale.value }],
  }));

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
  const [newUrgency, setNewUrgency] = useState<ReportUrgency>('high');
  const [newAddress, setNewAddress] = useState('');
  const [newLat, setNewLat] = useState('-7.9600');
  const [newLng, setNewLng] = useState('112.6300');
  const [reporterName, setReporterName] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isFilterActive = useMemo(() => {
    return Boolean(
      (filter.category && filter.category !== 'all') ||
        (filter.status && filter.status !== 'all') ||
        (filter.searchQuery && filter.searchQuery.trim().length > 0)
    );
  }, [filter]);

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

  const handleOpenModal = useCallback(() => {
    console.log('[DEBUG] tombol lapor ditekan');
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleClearPhoto = useCallback(() => {
    setNewImageUrl(undefined);
  }, []);

  const handleOpenSecurity = useCallback(() => {
    router.push('/security');
  }, [router]);

  const handleAddPressIn = useCallback(() => {
    if (!reduceMotion) {
      addButtonScale.value = withSpring(0.95, ADD_BUTTON_SPRING);
    }
  }, [addButtonScale, reduceMotion]);

  const handleAddPressOut = useCallback(() => {
    if (!reduceMotion) {
      addButtonScale.value = withSpring(1, ADD_BUTTON_SPRING);
    }
  }, [addButtonScale, reduceMotion]);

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

  const handleRefresh = useCallback(async () => {
    if (isOffline) {
      return;
    }
    await refresh();
  }, [isOffline, refresh]);

  const handleResetFilters = useCallback(() => {
    resetFilters();
    clearSearch();
  }, [resetFilters, clearSearch]);

  const handleAttachPhoto = useCallback(async () => {
    clearPhotoError();
    const captured = await takePhoto();
    if (captured?.uri) {
      setNewImageUrl(captured.uri);
      setNewLat(captured.latitude.toFixed(6));
      setNewLng(captured.longitude.toFixed(6));
    }
  }, [clearPhotoError, takePhoto]);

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

  const handleMapSelectReport = useCallback(
    (report: Report) => {
      selectReport(report.id);
    },
    [selectReport]
  );

  const handleMapContainerLayout = useCallback((event: LayoutChangeEvent) => {
    mapOffsetYRef.current = event.nativeEvent.layout.y;
  }, []);

  const handleLocationPress = useCallback(
    (report: Report) => {
      selectReport(report.id);
      mapRef.current?.focusReport(report);
      flatListRef.current?.scrollToOffset({
        offset: mapOffsetYRef.current,
        animated: true,
      });
    },
    [selectReport]
  );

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

      setNewTitle('');
      setNewDesc('');
      setNewAddress('');
      setReporterName('');
      setNewImageUrl(undefined);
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

  const keyExtractor = useCallback((item: Report) => item.id, []);

  const renderItem: ListRenderItem<Report> = useCallback(
    ({ item, index }) => {
      const distanceMeters =
        userLocation &&
        typeof item.location?.latitude === 'number' &&
        Number.isFinite(item.location.latitude) &&
        typeof item.location?.longitude === 'number' &&
        Number.isFinite(item.location.longitude)
          ? calculateHaversineDistance(userLocation, item.location)
          : null;

      return (
        <View
          style={
            numColumns === 2
              ? styles.cardItemWrapperGrid
              : styles.cardItemWrapper
          }
        >
          <ReportCard
            report={item}
            index={index}
            isSelected={selectedReport?.id === item.id}
            distanceMeters={distanceMeters}
            onPressReport={handleSelectReport}
            onLocationPressReport={handleLocationPress}
            onStatusChange={handleStatusChange}
          />
        </View>
      );
    },
    [
      numColumns,
      selectedReport?.id,
      userLocation,
      handleSelectReport,
      handleLocationPress,
      handleStatusChange,
    ]
  );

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
              <Text style={styles.sdgSubText} numberOfLines={1}>
                SUSTAINABLE CITIES & COMMUNITIES
              </Text>
            </View>

            <Text style={styles.heroTitle}>Civic Pulse Hub</Text>
            <Text style={styles.heroSubtitle}>
              Platform Pelaporan Warga Berbasis LBS & Real-time State
            </Text>
          </View>

          <View style={styles.heroActionsRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleOpenSecurity}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Buka layar Sesi dan Keamanan"
              style={styles.securityNavButton}
            >
              <Text style={styles.securityNavText}>🔒 Sesi</Text>
            </TouchableOpacity>

            <Animated.View style={addButtonAnimatedStyle}>
              <Pressable
                onPress={handleOpenModal}
                onPressIn={handleAddPressIn}
                onPressOut={handleAddPressOut}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Buat Laporan Baru"
                style={styles.heroAddButton}
              >
                <Text style={styles.heroAddButtonIcon}>＋</Text>
                <Text style={styles.heroAddButtonText}>Lapor</Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>

        {/* 2. Ringkasan Status Laporan */}
        <StatsOverview
          stats={stats}
          activeStatus={filter.status || 'all'}
          onSelectStatus={setStatusFilter}
        />

        {/* 3. Interactive Map GIS - Responsif terhadap rotasi */}
        <View onLayout={handleMapContainerLayout}>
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
            mapHeight={mapHeight}
            onSelectReport={handleMapSelectReport}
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
            <Text style={styles.sectionHeading}>Daftar Laporan Warga</Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{filteredReports.length}</Text>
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
    mapHeight,
    categoryCounts,
    isFilterActive,
    addButtonAnimatedStyle,
    handleAddPressIn,
    handleAddPressOut,
    handleOpenModal,
    handleOpenSecurity,
    handleMapContainerLayout,
    handleMapSelectReport,
    setStatusFilter,
    setCategoryFilter,
    handleResetFilters,
  ]);

  const listContentStyle = useMemo(
    () => [
      styles.listContent,
      (isTablet || isLandscape) && styles.listContentWide,
    ],
    [isLandscape, isTablet]
  );

  const emptyListComponent = useMemo(
    () => (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🔍</Text>
        <Text style={styles.emptyTitle}>Laporan Tidak Ditemukan</Text>
        <Text style={styles.emptySubtitle}>
          Tidak ada laporan yang sesuai dengan kriteria filter atau pencarian
          Anda.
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

      {/* State: Loading Data Awal (Skeleton Loader) */}
      {isLoading && reports.length === 0 ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={listContentStyle}
        >
          <View style={styles.skeletonHeroStub} />
          <SkeletonStats />
          <View
            style={
              numColumns === 2
                ? styles.skeletonGridTwoCol
                : styles.skeletonGridSingle
            }
          >
            <SkeletonCard compact={numColumns === 2} />
            <SkeletonCard compact={numColumns === 2} />
            <SkeletonCard compact={numColumns === 2} />
          </View>
        </ScrollView>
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
          key={`reports-grid-${numColumns}`}
          ref={flatListRef}
          data={filteredReports}
          numColumns={numColumns}
          columnWrapperStyle={
            numColumns === 2 ? styles.columnWrapper : undefined
          }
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

      <ReportFormModal
        visible={isModalOpen}
        title={newTitle}
        description={newDesc}
        category={newCategory}
        urgency={newUrgency}
        address={newAddress}
        latitude={newLat}
        longitude={newLng}
        reporterName={reporterName}
        imageUrl={newImageUrl}
        isPhotoCapturing={isPhotoCapturing}
        photoError={photoError}
        isSubmitting={isSubmitting}
        onChangeTitle={setNewTitle}
        onChangeDescription={setNewDesc}
        onSelectCategory={setNewCategory}
        onSelectUrgency={setNewUrgency}
        onChangeAddress={setNewAddress}
        onChangeLatitude={setNewLat}
        onChangeLongitude={setNewLng}
        onChangeReporterName={setReporterName}
        onAttachPhoto={handleAttachPhoto}
        onClearPhoto={handleClearPhoto}
        onClose={handleCloseModal}
        onSubmit={handleCreateReport}
      />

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
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  bannerInfo: {
    flex: 1,
    minWidth: 190,
    paddingRight: 8,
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
    flexShrink: 1,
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
  heroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  securityNavButton: {
    minHeight: 44,
    minWidth: 68,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  securityNavText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroAddButton: {
    minHeight: 44,
    minWidth: 84,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    color: '#0369A1',
    marginRight: 4,
  },
  heroAddButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369A1',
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
  listContentWide: {
    maxWidth: 1024,
    alignSelf: 'center',
    width: '100%',
  },
  columnWrapper: {
    paddingHorizontal: 16,
    gap: 12,
    alignItems: 'flex-start',
  },
  cardItemWrapper: {
    paddingHorizontal: 16,
  },
  cardItemWrapperGrid: {
    flex: 1,
  },
  skeletonHeroStub: {
    height: 80,
    backgroundColor: '#0284C7',
    marginBottom: 4,
  },
  skeletonGridSingle: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  skeletonGridTwoCol: {
    paddingHorizontal: 16,
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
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
    minHeight: 44,
    backgroundColor: '#0369A1',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: 'center',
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
    color: '#475569',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
    maxWidth: 280,
  },
  emptyResetButton: {
    minHeight: 44,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
  },
  emptyResetText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },

});
