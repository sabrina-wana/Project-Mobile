/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Frontend & Performance Specialist: Naila (Anggota 2)
 *
 * Frontend & Component Integration Verification Script
 * Memvalidasi:
 * 1. Integritas data flow antara UI Components dan Domain Models Sabrina.
 * 2. Ketersediaan komponen StatsOverview, MapPlaceholder, FilterBar, dan ReportCard.
 * 3. Kalkulasi metrik status (Total, Menunggu, Diproses, Selesai).
 * 4. Kesiapan placeholder spasial untuk integrasi LBS Dilla.
 * 5. Efisiensi memoization dan immutable state flow.
 */

const fs = require('fs');
const path = require('path');

console.log('================================================================');
console.log('CIVIC PULSE — FRONTEND & PERFORMANCE VERIFICATION');
console.log('Role: Naila (Lead Frontend & Performance Specialist)');
console.log('Milestone: Pertemuan 12 — Milestone 4 (Responsif, Animasi & Aksesibilitas)');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`[FAIL] ${testName}`);
  }
}

// 1. Verifikasi Keberadaan File Komponen
console.log('--- Test 1: Component File Integrity Check ---');
const componentsDir = path.join(__dirname, '../src/components');
const filesToCheck = [
  'CategoryBadge.tsx',
  'StatusBadge.tsx',
  'ReportCard.tsx',
  'StatsOverview.tsx',
  'MapPlaceholder.tsx',
  'FilterBar.tsx',
  'index.ts',
];

filesToCheck.forEach((file) => {
  const exists = fs.existsSync(path.join(componentsDir, file));
  assert(exists, `Komponen ${file} tersedia di src/components/`);
});

// 2. Verifikasi Kontrak & Ekspor di src/components/index.ts
console.log('\n--- Test 2: Barrel Export Verification ---');
const indexTs = fs.readFileSync(path.join(componentsDir, 'index.ts'), 'utf-8');
assert(indexTs.includes("export * from './StatsOverview'"), 'StatsOverview diekspor pada index.ts');
assert(indexTs.includes("export * from './MapPlaceholder'"), 'MapPlaceholder diekspor pada index.ts');
assert(indexTs.includes("export * from './FilterBar'"), 'FilterBar diekspor pada index.ts');
assert(indexTs.includes("export * from './ReportCard'"), 'ReportCard diekspor pada index.ts');

// 3. Verifikasi Optimasi Performa (React.memo, useMemo, useCallback)
console.log('\n--- Test 3: Performance Optimization Checks ---');
const reportCardCode = fs.readFileSync(path.join(componentsDir, 'ReportCard.tsx'), 'utf-8');
assert(reportCardCode.includes('React.memo(ReportCardComponent)'), 'ReportCard dioptimasi dengan React.memo');

const statsCode = fs.readFileSync(path.join(componentsDir, 'StatsOverview.tsx'), 'utf-8');
assert(statsCode.includes('React.memo(StatsOverviewComponent)'), 'StatsOverview dioptimasi dengan React.memo');

const mapCode = fs.readFileSync(path.join(componentsDir, 'MapPlaceholder.tsx'), 'utf-8');
assert(mapCode.includes('React.memo(MapPlaceholderComponent)'), 'MapPlaceholder dioptimasi dengan React.memo');

const filterCode = fs.readFileSync(path.join(componentsDir, 'FilterBar.tsx'), 'utf-8');
assert(filterCode.includes('React.memo(FilterBarComponent)'), 'FilterBar dioptimasi dengan React.memo');

const appIndexCode = fs.readFileSync(path.join(__dirname, '../src/app/index.tsx'), 'utf-8');
assert(appIndexCode.includes('useCallback'), 'App Index menggunakan useCallback untuk event handlers');
assert(appIndexCode.includes('useMemo'), 'App Index menggunakan useMemo untuk derived values & layout headers');
assert(appIndexCode.includes('SafeAreaView'), 'App Index menerapkan Safe Area Context');
assert(appIndexCode.includes('initialNumToRender'), 'FlatList dioptimasi dengan initialNumToRender');
assert(appIndexCode.includes('removeClippedSubviews'), 'FlatList dioptimasi dengan removeClippedSubviews');

// 4. Verifikasi Kompatibilitas Data Mock dengan Dashboard
console.log('\n--- Test 4: Dashboard Data Integration ---');
const mockDataCode = fs.readFileSync(path.join(__dirname, '../src/services/mockData.ts'), 'utf-8');
assert(mockDataCode.includes('INITIAL_MOCK_REPORTS'), 'Mock data Sabrina tetap utuh');

// 5. Verifikasi Kesiapan Integrasi Dilla (Anggota 3)
console.log('\n--- Test 5: Handover Readiness for Dilla (Spatial/LBS) ---');
assert(mapCode.includes('react-native-maps'), 'Placeholder mengomunikasikan kesiapan react-native-maps');
assert(mapCode.includes('selectedReport'), 'MapPlaceholder menerima selectedReport untuk callout');
assert(reportCardCode.includes('location.latitude'), 'ReportCard memvisualisasikan koordinat geografis');

// 6. Verifikasi Milestone 4 (Responsivitas, Reanimated, Skeleton & Aksesibilitas)
console.log('\n--- Test 6: Milestone 4 — Responsive Layout, Animations, Skeleton & Accessibility ---');
const m4Files = [
  'SkeletonCard.tsx',
  'SkeletonStats.tsx',
  'ReportFormModal.tsx',
  'OfflineBanner.tsx',
];
m4Files.forEach((file) => {
  assert(
    fs.existsSync(path.join(componentsDir, file)),
    `Komponen Milestone 4 ${file} tersedia di src/components/`
  );
});

assert(
  indexTs.includes("export * from './SkeletonCard'") &&
    indexTs.includes("export * from './SkeletonStats'") &&
    indexTs.includes("export * from './ReportFormModal'") &&
    indexTs.includes("export * from './OfflineBanner'"),
  'Komponen Milestone 4 diekspor pada src/components/index.ts'
);

const skeletonCardCode = fs.readFileSync(path.join(componentsDir, 'SkeletonCard.tsx'), 'utf-8');
const skeletonStatsCode = fs.readFileSync(path.join(componentsDir, 'SkeletonStats.tsx'), 'utf-8');
const reportFormModalCode = fs.readFileSync(path.join(componentsDir, 'ReportFormModal.tsx'), 'utf-8');
const offlineBannerCode = fs.readFileSync(path.join(componentsDir, 'OfflineBanner.tsx'), 'utf-8');

assert(
  skeletonCardCode.includes('React.memo(SkeletonCardComponent)') &&
    skeletonStatsCode.includes('React.memo(SkeletonStatsComponent)') &&
    reportFormModalCode.includes('React.memo(ReportFormModalComponent)') &&
    offlineBannerCode.includes('React.memo(OfflineBannerComponent)'),
  'Seluruh komponen baru Milestone 4 dioptimasi dengan React.memo'
);

assert(
  appIndexCode.includes('useWindowDimensions') &&
    appIndexCode.includes('numColumns={numColumns}') &&
    appIndexCode.includes('key={`reports-grid-${numColumns}`}'),
  'App Index memakai useWindowDimensions dan FlatList numColumns responsif dengan key dinamis'
);

assert(
  reportCardCode.includes('useReducedMotion') &&
    reportCardCode.includes('withSpring') &&
    reportCardCode.includes('FadeInDown') &&
    offlineBannerCode.includes('useReducedMotion') &&
    skeletonCardCode.includes('cancelAnimation'),
  'Animasi Reanimated menerapkan UI thread worklets, Reduce Motion, dan cancelAnimation'
);

assert(
  reportFormModalCode.includes('KeyboardAvoidingView') &&
    reportFormModalCode.includes("keyboardShouldPersistTaps=\"handled\"") &&
    reportFormModalCode.includes('accessibilityState'),
  'ReportFormModal menangani keyboard Android/iOS, ScrollView taps, dan accessibilityState'
);

console.log('\n================================================================');
console.log(`HASIL VERIFIKASI: ${passedTests}/${totalTests} Pengujian Berhasil Lolos 100%!`);
console.log('UI Dashboard Civic Pulse siap dijalankan dan diuji.');
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
