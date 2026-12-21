import type {
  AppState,
  CMTRecord,
  CowRecord,
  MilkReading,
  MilkReadingInput,
  ThresholdPreset,
  TrendPoint,
} from '../types/mastitis.ts';
import { computeRiskScore } from '../utils/decisionEngine.ts';

export const V4_THRESHOLD_PRESETS: ThresholdPreset[] = [
  {
    id: 'rf-tuned',
    label: 'RF@tuned 0.240',
    shortLabel: 'RF@tuned',
    threshold: 0.24,
    description: 'Ambang tuned simulasi Random Forest v4 (keseimbangan beban cek & kepekaan).',
  },
  {
    id: 'lgbm-tuned',
    label: 'LightGBM@tuned 0.145',
    shortLabel: 'LightGBM@tuned',
    threshold: 0.145,
    description: 'Ambang tuned simulasi LightGBM v4 (lebih sensitif untuk skrining dini).',
  },
  {
    id: 'bayes',
    label: 'Bayes 0.091',
    shortLabel: 'Bayes',
    threshold: 0.091,
    description: 'Ambang optimal teoritis rasio biaya 10:1 (500rb : 50rb → 0,091).',
  },
  {
    id: 'default',
    label: 'Default 0.500',
    shortLabel: 'Default',
    threshold: 0.5,
    description: 'Ambang baku klasik 0,500 (pembanding dasar pada simulasi).',
  },
];

export interface V4SummaryRow {
  cohort: 'D1-A' | 'D1-B' | 'D1-C';
  title: string;
  scenario: string;
  sampleLabel: string;
  threshold: string;
  totalCost: number;
  costPer100: number;
  recall: number;
  rocAuc: number;
  ece: number;
  sourceNote: string;
}

/**
 * Ringkasan v4 (D1-A, D1-B, D1-C) untuk perbandingan skenario biaya & kalibrasi.
 * Ditandai eksplisit sebagai Simulasi / Data Contoh v4 karena file lokal hanya
 * memuat ringkasan eksperimen sebelumnya (`hasil_d1/ringkasan_rasio_10.csv`).
 */
export const V4_SUMMARY_ROWS: V4SummaryRow[] = [
  {
    cohort: 'D1-A',
    title: 'Baseline Default (Tanpa Penyesuaian Ambang)',
    scenario: 'CS-XGB+Kal @ 0,500',
    sampleLabel: 'n = 5.964 (994 sapi)',
    threshold: '0,500',
    totalCost: 38_000_000,
    costPer100: 637_156,
    recall: 0.848,
    rocAuc: 0.992,
    ece: 0.007,
    sourceNote: 'Mengacu baris CS-XGB+Kal@0,50 pada hasil_d1/ringkasan_rasio_10.csv',
  },
  {
    cohort: 'D1-B',
    title: 'Tuned Biaya-Sensitif (Tanpa Kalibrasi)',
    scenario: 'CS-XGB @ 0,118',
    sampleLabel: 'n = 5.964 (994 sapi)',
    threshold: '0,118',
    totalCost: 26_400_000,
    costPer100: 442_656,
    recall: 0.932,
    rocAuc: 0.991,
    ece: 0.0086,
    sourceNote: 'Mengacu baris CS-XGB pada hasil_d1/ringkasan_rasio_10.csv',
  },
  {
    cohort: 'D1-C',
    title: 'Tuned Biaya-Sensitif + Kalibrasi Probabilitas',
    scenario: 'CS-XGB+Kal @ 0,062',
    sampleLabel: 'n = 5.964 (994 sapi)',
    threshold: '0,062',
    totalCost: 23_550_000,
    costPer100: 394_869,
    recall: 0.926,
    rocAuc: 0.992,
    ece: 0.007,
    sourceNote: 'Mengacu baris CS-XGB+Kal pada hasil_d1/ringkasan_rasio_10.csv',
  },
];

export interface LocalBenchmarkRow {
  model: string;
  threshold: number;
  recall: number;
  fn: number;
  fp: number;
  totalCost: number;
  rocAuc: number;
  prAuc: number;
  brier: number;
  ece: number;
}

/** Data nyata hasil_d1/ringkasan_rasio_10.csv (Rasio biaya 10:1). */
export const LOCAL_D1_BENCHMARK: LocalBenchmarkRow[] = [
  { model: 'CS-XGB+Kal', threshold: 0.062, recall: 0.926, fn: 35, fp: 121, totalCost: 23_550_000, rocAuc: 0.992, prAuc: 0.947, brier: 0.0153, ece: 0.007 },
  { model: 'SMOTE+XGB', threshold: 0.5, recall: 0.909, fn: 43, fp: 87, totalCost: 25_850_000, rocAuc: 0.991, prAuc: 0.947, brier: 0.0179, ece: 0.016 },
  { model: 'CS-XGB', threshold: 0.118, recall: 0.932, fn: 32, fp: 208, totalCost: 26_400_000, rocAuc: 0.991, prAuc: 0.949, brier: 0.0163, ece: 0.0086 },
  { model: 'CS-XGB+Kal@0,50', threshold: 0.5, recall: 0.848, fn: 72, fp: 40, totalCost: 38_000_000, rocAuc: 0.992, prAuc: 0.947, brier: 0.0153, ece: 0.007 },
  { model: 'RF', threshold: 0.5, recall: 0.823, fn: 84, fp: 33, totalCost: 43_650_000, rocAuc: 0.991, prAuc: 0.943, brier: 0.0166, ece: 0.0122 },
  { model: 'XGB', threshold: 0.5, recall: 0.814, fn: 88, fp: 32, totalCost: 45_600_000, rocAuc: 0.992, prAuc: 0.952, brier: 0.0146, ece: 0.0076 },
  { model: 'LR', threshold: 0.5, recall: 0.675, fn: 154, fp: 48, totalCost: 79_400_000, rocAuc: 0.941, prAuc: 0.798, brier: 0.029, ece: 0.0084 },
];

/** Ringkasan efek langit-langit dari hasil_d2/ringkasan_rasio_10.csv (n = 686, 55 kasus). */
export const LOCAL_D2_NOTE = {
  rows: 686,
  cases: 55,
  prevalence: 0.0802,
  bestAuc: 1.0,
  summary:
    'Pada Dataset 2 (n = 686 baris, 55 kejadian, prevalensi 8,02%), hampir seluruh model mencapai AUC = 1,000 sehingga terjadi efek langit-langit. Oleh karena itu aplikasi ini hanya mendemonstrasikan alur peringatan risiko dan bukan diagnosis klinis.',
};

function makeTrend(
  today: MilkReadingInput,
  deltas: { temp: number[]; yield: number[]; ec: number[]; ph: number[] }
): TrendPoint[] {
  const labels = ['15/12', '16/12', '17/12', '18/12', '19/12', '20/12', '21/12'];
  const dates = [
    '2026-12-15',
    '2026-12-16',
    '2026-12-17',
    '2026-12-18',
    '2026-12-19',
    '2026-12-20',
    '2026-12-21',
  ];
  return labels.map((label, idx) => ({
    date: dates[idx],
    label,
    tempC: Number((today.tempC + deltas.temp[idx]).toFixed(2)),
    yieldL: Number(Math.max(0, today.yieldL + deltas.yield[idx]).toFixed(2)),
    ecMsCm: Number(Math.max(2, today.ecMsCm + deltas.ec[idx]).toFixed(2)),
    ph: Number(Math.max(6, Math.min(7.5, today.ph + deltas.ph[idx])).toFixed(2)),
  }));
}

export function createInitialSeedState(): AppState {
  const s01Reading: MilkReadingInput = { tempC: 36.6, yieldL: 21.5, ecMsCm: 5.1, ph: 6.62 };
  const s02Reading: MilkReadingInput = { tempC: 36.8, yieldL: 20.2, ecMsCm: 5.95, ph: 6.7 };
  const c0693Reading: MilkReadingInput = { tempC: 37.4, yieldL: 15.2, ecMsCm: 5.38, ph: 6.75 };
  const s04Reading: MilkReadingInput = { tempC: 37.3, yieldL: 16.8, ecMsCm: 5.2, ph: 6.66 };
  const s05Reading: MilkReadingInput = { tempC: 38.1, yieldL: 12.4, ecMsCm: 6.6, ph: 6.95 };

  const initialCmtHistory: Record<string, CMTRecord[]> = {
    S01: [
      {
        id: 'cmt-seed-s01-1',
        cowId: 'S01',
        recordedAt: '2026-12-14T06:40:00+07:00',
        quarters: { FL: 'Neg', FR: 'Neg', RL: 'Neg', RR: 'Neg' },
        followUp: 'Pantau',
        note: 'Pemeriksaan rutin mingguan berjalan baik.',
        syncState: 'Tersinkron',
      },
    ],
    S02: [
      {
        id: 'cmt-seed-s02-1',
        cowId: 'S02',
        recordedAt: '2026-12-16T07:05:00+07:00',
        quarters: { FL: 'Neg', FR: 'Trace', RL: 'Neg', RR: 'Neg' },
        followUp: 'Pantau',
        note: 'Kuartir kanan depan Trace, diulang bila EC bertahan tinggi.',
        syncState: 'Tersinkron',
      },
    ],
    C0693: [
      {
        id: 'cmt-seed-c0693-1',
        cowId: 'C0693',
        recordedAt: '2026-12-17T06:50:00+07:00',
        quarters: { FL: 'Trace', FR: '1', RL: 'Neg', RR: 'Neg' },
        followUp: 'Pantau',
        note: 'Saran cek ulang saat jadwal pemerahan pagi berikutnya.',
        syncState: 'Tersinkron',
      },
    ],
    S04: [],
    S05: [
      {
        id: 'cmt-seed-s05-1',
        cowId: 'S05',
        recordedAt: '2026-12-21T07:15:00+07:00',
        quarters: { FL: '1', FR: '2', RL: 'Neg', RR: 'Trace' },
        followUp: 'Hubungi dokter hewan',
        note: 'Tindak lanjut sampel kuartir kanan depan dikirim ke klinik.',
        syncState: 'Tersinkron',
      },
    ],
  };

  const cows: CowRecord[] = [
    {
      id: 'S01',
      name: 'S01 — Laktasi 2 (Stabil)',
      group: 'Kandang A',
      lactationStage: 'Pertengahan',
      latestReading: s01Reading,
      lastUpdated: '2026-12-21T06:10:00+07:00',
      riskScore: computeRiskScore(s01Reading),
      checkedToday: false,
      trend7d: makeTrend(s01Reading, {
        temp: [-0.1, 0.0, 0.1, 0.0, -0.1, 0.0, 0],
        yield: [0.4, 0.2, 0.5, 0.1, 0.3, -0.1, 0],
        ec: [-0.08, -0.05, 0.02, -0.03, 0.01, -0.02, 0],
        ph: [-0.02, -0.01, 0.01, 0.0, -0.01, 0.0, 0],
      }),
      cmtHistory: initialCmtHistory.S01,
    },
    {
      id: 'S02',
      name: 'S02 — Laktasi 3 (EC Naik)',
      group: 'Kandang A',
      lactationStage: 'Puncak',
      latestReading: s02Reading,
      lastUpdated: '2026-12-21T06:22:00+07:00',
      riskScore: computeRiskScore(s02Reading),
      checkedToday: false,
      trend7d: makeTrend(s02Reading, {
        temp: [-0.3, -0.2, -0.2, -0.1, -0.1, -0.05, 0],
        yield: [1.3, 1.1, 0.9, 0.7, 0.5, 0.2, 0],
        ec: [-0.75, -0.62, -0.5, -0.35, -0.22, -0.1, 0],
        ph: [-0.09, -0.08, -0.06, -0.05, -0.03, -0.01, 0],
      }),
      cmtHistory: initialCmtHistory.S02,
    },
    {
      id: 'C0693',
      name: 'C0693 — Laktasi 2 (Prioritas)',
      group: 'Kandang B',
      lactationStage: 'Awal',
      latestReading: c0693Reading,
      lastUpdated: '2026-12-21T06:35:00+07:00',
      riskScore: computeRiskScore(c0693Reading),
      checkedToday: false,
      trend7d: makeTrend(c0693Reading, {
        temp: [-0.8, -0.7, -0.5, -0.4, -0.25, -0.1, 0],
        yield: [4.8, 4.3, 3.6, 2.8, 1.9, 0.9, 0],
        ec: [-0.42, -0.36, -0.3, -0.22, -0.15, -0.07, 0],
        ph: [-0.14, -0.12, -0.1, -0.07, -0.05, -0.02, 0],
      }),
      cmtHistory: initialCmtHistory.C0693,
    },
    {
      id: 'S04',
      name: 'S04 — Laktasi 1 (Pantau)',
      group: 'Kandang B',
      lactationStage: 'Pertengahan',
      latestReading: s04Reading,
      lastUpdated: '2026-12-21T06:42:00+07:00',
      riskScore: computeRiskScore(s04Reading),
      checkedToday: false,
      trend7d: makeTrend(s04Reading, {
        temp: [-0.6, -0.5, -0.4, -0.3, -0.2, -0.1, 0],
        yield: [2.6, 2.2, 1.8, 1.4, 0.9, 0.4, 0],
        ec: [-0.25, -0.2, -0.16, -0.12, -0.08, -0.03, 0],
        ph: [-0.06, -0.05, -0.04, -0.03, -0.02, -0.01, 0],
      }),
      cmtHistory: initialCmtHistory.S04,
    },
    {
      id: 'S05',
      name: 'S05 — Laktasi 4 (Tindak Lanjut)',
      group: 'Kandang C',
      lactationStage: 'Awal',
      latestReading: s05Reading,
      lastUpdated: '2026-12-21T06:55:00+07:00',
      riskScore: computeRiskScore(s05Reading),
      checkedToday: true,
      trend7d: makeTrend(s05Reading, {
        temp: [-1.3, -1.1, -0.9, -0.7, -0.45, -0.2, 0],
        yield: [7.2, 6.4, 5.1, 3.8, 2.5, 1.2, 0],
        ec: [-1.35, -1.15, -0.92, -0.68, -0.42, -0.18, 0],
        ph: [-0.31, -0.27, -0.21, -0.15, -0.1, -0.04, 0],
      }),
      cmtHistory: initialCmtHistory.S05,
    },
  ];

  const readingsLog: MilkReading[] = cows.map((cow) => ({
    id: `read-seed-${cow.id}`,
    cowId: cow.id,
    date: '2026-12-21',
    session: 'Pagi',
    recordedAt: cow.lastUpdated,
    tempC: cow.latestReading.tempC,
    yieldL: cow.latestReading.yieldL,
    ecMsCm: cow.latestReading.ecMsCm,
    ph: cow.latestReading.ph,
    riskScore: cow.riskScore,
    syncState: 'Tersinkron',
  }));

  const cmtLog: CMTRecord[] = Object.values(initialCmtHistory)
    .flat()
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

  return {
    version: 4,
    viewMode: 'web',
    syncStatus: 'Tersinkron',
    lastSyncedAt: '2026-12-21T07:00:00+07:00',
    snoozedUntil: null,
    cows,
    readingsLog,
    cmtLog,
    settings: {
      costFN: 500_000,
      costFP: 50_000,
      activeThreshold: 0.091,
      changedBy: 'Tim Kandang — Kelompok 3',
    },
    auditLog: [
      {
        id: 'audit-seed-1',
        timestamp: '2026-12-21T06:00:00+07:00',
        changedBy: 'Sistem (Seed v4)',
        previousThreshold: 0.5,
        newThreshold: 0.091,
        costFN: 500_000,
        costFP: 50_000,
        note: 'Inisialisasi praset Bayes 0.091 (rasio biaya 10:1).',
      },
    ],
  };
}
