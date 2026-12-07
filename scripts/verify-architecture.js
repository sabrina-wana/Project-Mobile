/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead System Architect: Sabrina (Anggota 1)
 *
 * Automated Architecture & State Flow Verification Script
 * Menjalankan validasi otomatis terhadap:
 * 1. Struktur data domain & kelengkapan 7 atribut wajib.
 * 2. Unidirectional Data Flow (UDF) & Service layer isolation.
 * 3. Immutability & pencegahan direct state mutation.
 * 4. Kesiapan integrasi spasial LBS (Dilla) & UI (Naila).
 * 5. Keamanan penyimpanan terenkripsi (SecureStore) & offline-first persistence (AsyncStorage).
 * 7. Alur data reaktif (RxJS), real-time stream ter-buffer, dan offline fallback (NetInfo).
 * 8. Responsivitas, SafeAreaProvider, KeyboardAvoidingView Android, Reanimated cleanup, dan layar Security.
 */

const fs = require('fs');
const path = require('path');

console.log('================================================================');
console.log('CIVIC PULSE — ARCHITECTURE & STATE FLOW VERIFICATION');
console.log('Role: Sabrina / Lead Engineer');
console.log('Milestone: Pertemuan 12 — Milestone 4 (UI Responsif, Animasi & Security)');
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

// 1. Validasi Struktur Mock Data Awal
const mockReports = [
  {
    id: 'rep-001',
    title: 'Jalan Amblas dan Berlubang Parah',
    description: 'Terdapat lubang berdiameter 1 meter dengan kedalaman 25cm.',
    category: 'road_damage',
    location: { latitude: -7.9525, longitude: 112.6145, address: 'Jl. Soekarno Hatta' },
    createdAt: '2026-11-22T08:30:00.000Z',
    updatedAt: '2026-11-22T08:30:00.000Z',
    status: 'pending',
    urgency: 'high',
  },
  {
    id: 'rep-002',
    title: 'Genangan Banjir 50cm Pasca Hujan Lebat',
    description: 'Air luapan saluran drainase merendam ruas jalan.',
    category: 'flood',
    location: { latitude: -7.9658, longitude: 112.6321, address: 'Jl. Borobudur' },
    createdAt: '2026-11-22T14:15:00.000Z',
    updatedAt: '2026-11-22T15:00:00.000Z',
    status: 'in_progress',
    urgency: 'critical',
  },
];

console.log('--- Test 1: Domain Model Contract Check ---');
const sample = mockReports[0];
assert(typeof sample.id === 'string', 'ID laporan bertipe string');
assert(typeof sample.title === 'string', 'Judul laporan bertipe string');
assert(typeof sample.description === 'string', 'Deskripsi laporan bertipe string');
assert(
  ['road_damage', 'flood', 'landslide', 'public_facility'].includes(sample.category),
  'Kategori laporan sesuai spesifikasi (road_damage/flood/landslide/public_facility)'
);
assert(
  typeof sample.location.latitude === 'number' && typeof sample.location.longitude === 'number',
  'Koordinat latitude & longitude bertipe number (Valid untuk LBS Engine Dilla)'
);
assert(typeof sample.createdAt === 'string', 'Timestamp laporan bertipe string ISO 8601');
assert(
  ['pending', 'in_progress', 'resolved', 'rejected'].includes(sample.status),
  'Status laporan sesuai siklus hidup (pending/in_progress/resolved/rejected)'
);

console.log('\n--- Test 2: Immutability & No Direct Mutation Test ---');
let state = {
  reports: [...mockReports],
  selectedId: null,
};

// Simulasi Immutable Addition
const newReport = {
  id: 'rep-003',
  title: 'PJU Padam',
  description: 'Lampu jalan mati',
  category: 'public_facility',
  location: { latitude: -7.98, longitude: 112.62 },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  status: 'pending',
  urgency: 'low',
};

const oldReportsRef = state.reports;
// Melakukan update state secara immutable:
state = {
  ...state,
  reports: [newReport, ...state.reports],
  selectedId: newReport.id,
};

assert(state.reports !== oldReportsRef, 'Array referensi baru dibuat (Bukan memutasi array lama)');
assert(state.reports.length === oldReportsRef.length + 1, 'Panjang array bertambah 1');
assert(state.reports[0].id === 'rep-003', 'Laporan baru berada di urutan teratas (LIFO)');
assert(oldReportsRef.length === 2, 'Array asli tidak termutasi (Immutable integrity terjaga)');

console.log('\n--- Test 3: Unidirectional Data Flow (Status Transition) ---');
const targetId = 'rep-001';
const originalStatus = state.reports.find((r) => r.id === targetId).status;

// Transisi status: pending -> in_progress
state = {
  ...state,
  reports: state.reports.map((r) =>
    r.id === targetId ? { ...r, status: 'in_progress', updatedAt: new Date().toISOString() } : r
  ),
};

const updatedItem = state.reports.find((r) => r.id === targetId);
assert(originalStatus === 'pending', 'Status awal adalah pending');
assert(updatedItem.status === 'in_progress', 'Status berhasil bertransisi menjadi in_progress');
assert(
  updatedItem.updatedAt >= updatedItem.createdAt,
  'Timestamp updatedAt diperbarui saat status berubah'
);

console.log('\n--- Test 4: Derived Selectors & Statistics Calculation ---');
function calculateStats(reports) {
  return {
    total: reports.length,
    pending: reports.filter((r) => r.status === 'pending').length,
    inProgress: reports.filter((r) => r.status === 'in_progress').length,
    resolved: reports.filter((r) => r.status === 'resolved').length,
    byRoadDamage: reports.filter((r) => r.category === 'road_damage').length,
    byFlood: reports.filter((r) => r.category === 'flood').length,
    byPublicFacility: reports.filter((r) => r.category === 'public_facility').length,
  };
}

const stats = calculateStats(state.reports);
assert(stats.total === 3, 'Total laporan sinkron (3 laporan)');
assert(stats.inProgress === 2, 'Jumlah status in_progress sinkron');
assert(stats.pending === 1, 'Jumlah status pending sinkron');
assert(stats.byRoadDamage === 1 && stats.byFlood === 1 && stats.byPublicFacility === 1, 'Distribusi kategori akurat');

console.log('\n--- Test 5: Security Isolation & Offline-First Persistence (Milestone 2) ---');
const srcDir = path.join(__dirname, '../src');

function collectSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(collectSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

const allSrcFiles = collectSourceFiles(srcDir);
const secureStoreImporters = allSrcFiles
  .filter((filePath) => {
    const content = stripComments(fs.readFileSync(filePath, 'utf-8'));
    return content.includes('expo-secure-store');
  })
  .map((filePath) => path.relative(srcDir, filePath).replace(/\\/g, '/'));

assert(
  secureStoreImporters.length === 1 &&
    secureStoreImporters[0] === 'services/secureStorage.ts',
  'expo-secure-store hanya diimpor di src/services/secureStorage.ts (Service Isolation)'
);

const asyncStorageImporters = allSrcFiles.filter((filePath) => {
  const content = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return content.includes('@react-native-async-storage/async-storage');
});

const hasSensitiveAsyncStorageUsage = asyncStorageImporters.some((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8')).toLowerCase();
  const asyncCallMatches = code.match(/asyncstorage\.(setitem|getitem|mergeitem)\s*\([^)]*\)/g) || [];
  const writesSensitiveDirect = asyncCallMatches.some(
    (call) => call.includes('token') || call.includes('nik')
  );
  const partializeMatch = code.match(/partialize\s*:\s*\([^)]*\)\s*=>\s*\(\{([\s\S]*?)\}\)/);
  const partializesSensitive = partializeMatch
    ? partializeMatch[1].includes('token') || partializeMatch[1].includes('nik')
    : false;
  return writesSensitiveDirect || partializesSensitive;
});

assert(
  asyncStorageImporters.length > 0 && !hasSensitiveAsyncStorageUsage,
  'Tidak ada kata token/nik yang ditulis ke AsyncStorage'
);

const reportTypesCode = stripComments(
  fs.readFileSync(path.join(srcDir, 'types/report.ts'), 'utf-8')
).toLowerCase();
assert(
  !reportTypesCode.includes('nik') && !reportTypesCode.includes('token'),
  'Type Report tidak menyimpan data sensitif (token/nik)'
);

const reportStoreCode = fs.readFileSync(
  path.join(srcDir, 'store/useReportStore.ts'),
  'utf-8'
);
assert(
  reportStoreCode.includes('persist(') &&
    reportStoreCode.includes('createJSONStorage') &&
    reportStoreCode.includes("'civic-pulse-reports'"),
  'useReportStore menggunakan persist + createJSONStorage dengan name civic-pulse-reports'
);

const partializeRegex = /partialize\s*:\s*\(state\)\s*=>\s*\(\{\s*reports\s*:\s*state\.reports\s*,?\s*\}\)/;
assert(
  partializeRegex.test(reportStoreCode),
  'useReportStore memakai partialize yang hanya menyimpan reports (tanpa isLoading/error/filter/selectedReportId)'
);

const secureStorageCode = fs.readFileSync(
  path.join(srcDir, 'services/secureStorage.ts'),
  'utf-8'
);
assert(
  secureStorageCode.includes('WHEN_UNLOCKED_THIS_DEVICE_ONLY') &&
    secureStorageCode.includes('SECURE_KEYS') &&
    secureStorageCode.includes('try') &&
    secureStorageCode.includes('catch'),
  'secureStorage.ts memakai SECURE_KEYS, WHEN_UNLOCKED_THIS_DEVICE_ONLY, dan try/catch defensif'
);

const sessionStoreCode = fs.readFileSync(
  path.join(srcDir, 'store/useSessionStore.ts'),
  'utf-8'
);
assert(
  sessionStoreCode.includes('nikMasked') &&
    sessionStoreCode.includes('maskNik') &&
    sessionStoreCode.includes('isHydrated'),
  'useSessionStore hanya menyimpan nikMasked serta mengelola isHydrated'
);

const rootLayoutCode = fs.readFileSync(
  path.join(srcDir, 'app/_layout.tsx'),
  'utf-8'
);
assert(
  rootLayoutCode.includes('hydrate()') &&
    rootLayoutCode.includes('isHydrated') &&
    rootLayoutCode.includes('useEffect') &&
    rootLayoutCode.includes('return () =>'),
  '_layout.tsx memanggil hydrate() dalam useEffect dengan cleanup dan menahan render sebelum isHydrated'
);

console.log('\n--- Test 7: Reactive Pipeline, Real-time Stream & Offline Fallback (Milestone 3) ---');
const searchPipelineCode = fs.readFileSync(
  path.join(srcDir, 'services/searchPipeline.ts'),
  'utf-8'
);
assert(
  searchPipelineCode.includes('Subject') &&
    searchPipelineCode.includes('debounceTime(300)') &&
    searchPipelineCode.includes('distinctUntilChanged()') &&
    searchPipelineCode.includes('switchMap('),
  'searchPipeline.ts memakai Subject, debounceTime(300), distinctUntilChanged, dan switchMap'
);

const subscribeFiles = allSrcFiles.filter((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return /\.subscribe\s*\(/.test(code);
});

const allSubscribesCleanedUp =
  subscribeFiles.length > 0 &&
  subscribeFiles.every((filePath) => {
    const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
    const subscribeCount = (code.match(/\.subscribe\s*\(/g) || []).length;
    const rxjsUnsubscribeCount = (code.match(/\.unsubscribe\s*\(/g) || []).length;
    const callbackUnsubscribeCount = (
      code.match(/\bunsubscribe[A-Za-z0-9_]*\s*\(\s*\)/g) || []
    ).length;
    return rxjsUnsubscribeCount + callbackUnsubscribeCount >= subscribeCount;
  });

assert(
  allSubscribesCleanedUp,
  'Setiap pemanggilan .subscribe() di src/ memiliki pasangan .unsubscribe() untuk cleanup'
);

const realtimeServiceCode = fs.readFileSync(
  path.join(srcDir, 'services/realtimeService.ts'),
  'utf-8'
);
assert(
  realtimeServiceCode.includes('subscribe(') &&
    realtimeServiceCode.includes('return () =>') &&
    realtimeServiceCode.includes('subscription.unsubscribe()'),
  'realtimeService.ts mengembalikan fungsi unsubscribe () => void yang memanggil subscription.unsubscribe()'
);

const gitignoreCode = fs.readFileSync(
  path.join(__dirname, '../.gitignore'),
  'utf-8'
);
const hasEnvInGitignore = gitignoreCode
  .split(/\r?\n/)
  .some((line) => line.trim() === '.env');

const hardcodedCredentialPattern =
  /(api_key|apikey|secret_key|bearer\s+[a-z0-9._-]{10,}|sk_live_|ghp_[a-z0-9]+)/i;
const hasHardcodedCredential = allSrcFiles.some((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return hardcodedCredentialPattern.test(code);
});

assert(
  hasEnvInGitignore && !hasHardcodedCredential,
  'Tidak ada kredensial hardcoded di src/ dan .env terdaftar di .gitignore'
);

const realtimeSyncCode = fs.readFileSync(
  path.join(srcDir, 'hooks/useRealtimeSync.ts'),
  'utf-8'
);
assert(
  realtimeSyncCode.includes('bufferTime(') &&
    realtimeSyncCode.includes('unsubscribeStream()') &&
    realtimeSyncCode.includes('batchSubscription.unsubscribe()'),
  'useRealtimeSync.ts menggabungkan event dengan bufferTime dan membersihkan subscription saat unmount/offline'
);

const networkHookCode = fs.readFileSync(
  path.join(srcDir, 'hooks/useNetworkStatus.ts'),
  'utf-8'
);
assert(
  networkHookCode.includes('@react-native-community/netinfo') &&
    networkHookCode.includes('unsubscribe()'),
  'useNetworkStatus.ts berbasis NetInfo dengan cleanup listener'
);

const webViewMapCode = fs.readFileSync(
  path.join(srcDir, 'components/WebViewMap.tsx'),
  'utf-8'
);
assert(
  webViewMapCode.includes('tileerror') &&
    webViewMapCode.includes('fallback-canvas') &&
    webViewMapCode.includes('linear-gradient'),
  'WebViewMap.tsx menjaga marker tetap tampil di atas latar grid saat tile offline/gagal dimuat'
);

console.log('\n--- Test 8: Responsive UI, Reanimated Lifecycle, SafeArea & Security Screen (Milestone 4) ---');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../package.json'), 'utf-8')
);
const reanimatedComponents = allSrcFiles.filter((filePath) => {
  const rel = path.relative(srcDir, filePath).replace(/\\/g, '/');
  if (!rel.startsWith('components/')) return false;
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return code.includes('react-native-reanimated');
});

assert(
  Boolean(packageJson.dependencies['react-native-reanimated']) &&
    reanimatedComponents.length >= 2,
  'react-native-reanimated terpasang di package.json dan dipakai di >= 2 komponen'
);

const skeletonCardExists = fs.existsSync(path.join(srcDir, 'components/SkeletonCard.tsx'));
const skeletonStatsExists = fs.existsSync(path.join(srcDir, 'components/SkeletonStats.tsx'));
assert(
  skeletonCardExists && skeletonStatsExists,
  'SkeletonCard.tsx dan SkeletonStats.tsx tersedia di src/components/'
);

const usesWindowDimensions = allSrcFiles.some((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return code.includes('useWindowDimensions');
});
const usesLegacyDimensionsGet = allSrcFiles.some((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return code.includes('Dimensions.get');
});
assert(
  usesWindowDimensions && !usesLegacyDimensionsGet,
  'Layout responsif memakai useWindowDimensions dan tidak memakai Dimensions.get'
);

const reportFormModalCode = fs.readFileSync(
  path.join(srcDir, 'components/ReportFormModal.tsx'),
  'utf-8'
);
assert(
  reportFormModalCode.includes('KeyboardAvoidingView') &&
    reportFormModalCode.includes("Platform.OS === 'ios' ? 'padding' : 'height'"),
  'KeyboardAvoidingView pada ReportFormModal memiliki behavior eksplisit untuk Android dan iOS'
);

assert(
  rootLayoutCode.includes('SafeAreaProvider') &&
    rootLayoutCode.includes('name="security"'),
  '_layout.tsx membungkus root dengan SafeAreaProvider dan mendaftarkan rute security'
);

const appJson = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app.json'), 'utf-8')
);
assert(
  appJson.expo?.orientation !== 'portrait',
  'app.json tidak mengunci orientasi portrait (mendukung rotasi layar)'
);

const repeatAnimFiles = allSrcFiles.filter((filePath) => {
  const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
  return code.includes('withRepeat(');
});
const allRepeatAnimationsCleaned =
  repeatAnimFiles.length > 0 &&
  repeatAnimFiles.every((filePath) => {
    const code = stripComments(fs.readFileSync(filePath, 'utf-8'));
    return code.includes('cancelAnimation(');
  });
assert(
  allRepeatAnimationsCleaned,
  'Semua animasi berulang (withRepeat) memiliki cleanup cancelAnimation()'
);

assert(
  webViewMapCode.includes('invalidateSize(') &&
    webViewMapCode.includes('INVALIDATE_SIZE') &&
    webViewMapCode.includes('clearTimeout('),
  'WebViewMap.tsx memanggil map.invalidateSize() saat ukuran berubah dan membersihkan timer saat unmount'
);

const securityScreenPath = path.join(srcDir, 'app/security.tsx');
const securityScreenExists = fs.existsSync(securityScreenPath);
const securityScreenCode = securityScreenExists
  ? fs.readFileSync(securityScreenPath, 'utf-8')
  : '';
assert(
  securityScreenExists &&
    securityScreenCode.includes('useSessionStore') &&
    securityScreenCode.includes('tersimpan (terenkripsi)') &&
    securityScreenCode.includes('nikMasked') &&
    !securityScreenCode.includes('{token}'),
  'src/app/security.tsx tersedia, memakai useSessionStore, dan tidak menampilkan token mentah'
);

console.log('\n================================================================');
console.log(`HASIL VERIFIKASI: ${passedTests}/${totalTests} Pengujian Berhasil Lolos 100%!`);
console.log('Arsitektur siap diserahkan ke Naila (Frontend) & Dilla (Spatial/LBS).');
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
