import type {
  AlarmSummary,
  ClinicalMeta,
  CMTRecord,
  CostSimulationResult,
  CowRecord,
  CsvDatasetFormat,
  MilkDatasetMeta,
  MilkReading,
  MilkReadingInput,
  MilkingSession,
  ReasonFactor,
  RiskActionLabel,
} from '../types/mastitis.ts';

export const STORAGE_KEY = 'sigap_mastitis_v4_state_v1';

export const MILK_RANGES = {
  tempC: { min: 30, max: 42, unit: '°C', label: 'Suhu susu', normalMin: 36.0, normalMax: 37.2 },
  yieldL: { min: 0, max: 40, unit: 'L', label: 'Produksi susu', normalMin: 18.0, normalMax: 26.0 },
  ecMsCm: { min: 2, max: 10, unit: 'mS/cm', label: 'Konduktivitas listrik (EC)', normalMin: 4.5, normalMax: 5.5 },
  ph: { min: 6.0, max: 7.5, unit: 'pH', label: 'pH susu', normalMin: 6.5, normalMax: 6.72 },
} as const;

export interface RawMilkInput {
  tempC: string;
  yieldL: string;
  ecMsCm: string;
  ph: string;
}

export interface MilkValidationResult {
  valid: boolean;
  message: string | null;
  fieldErrors: { field: keyof RawMilkInput; message: string }[];
  parsed: MilkReadingInput | null;
}

function parseLocaleNumber(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

export function validateMilkInput(raw: RawMilkInput): MilkValidationResult {
  const fieldErrors: { field: keyof RawMilkInput; message: string }[] = [];
  const parsed: Partial<MilkReadingInput> = {};

  (Object.keys(MILK_RANGES) as (keyof typeof MILK_RANGES)[]).forEach((field) => {
    const spec = MILK_RANGES[field];
    const value = parseLocaleNumber(raw[field] ?? '');
    if (!Number.isFinite(value)) {
      fieldErrors.push({
        field,
        message: `${spec.label} harus diisi angka (${spec.min}–${spec.max} ${spec.unit}).`,
      });
      return;
    }
    if (value < spec.min || value > spec.max) {
      fieldErrors.push({
        field,
        message: `${spec.label} di luar rentang ${spec.min}–${spec.max} ${spec.unit}.`,
      });
      return;
    }
    parsed[field] = Number(value.toFixed(2));
  });

  if (fieldErrors.length > 0) {
    return {
      valid: false,
      message: 'Lengkapi data',
      fieldErrors,
      parsed: null,
    };
  }

  return {
    valid: true,
    message: null,
    fieldErrors: [],
    parsed: parsed as MilkReadingInput,
  };
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

/**
 * Transparent illustrative logistic scorer calibrated for v4 simulation seed.
 * NOT a clinical diagnostic model.
 */
export function computeRiskScore(input: MilkReadingInput): number {
  const z =
    -2.85 +
    1.4 * (input.tempC - 36.7) +
    0.36 * (19.5 - input.yieldL) +
    2.3 * (input.ecMsCm - 5.2) +
    6.5 * (input.ph - 6.65);

  const p = sigmoid(z);
  return Number(Math.max(0.01, Math.min(0.98, p)).toFixed(3));
}

/**
 * Transparent illustrative scorer for Dataset 1 (clinical udder observations).
 * Uses only observable clinical signs (hardness, pain, milk visibility, quarter
 * readings, previous history, raw temperature) — never uses label column `class1`.
 * NOT a clinical diagnostic model.
 */
export function computeClinicalRiskScore(meta: ClinicalMeta): number {
  const maxQ = Math.max(
    meta.quarterMax.FL,
    meta.quarterMax.FR,
    meta.quarterMax.RL,
    meta.quarterMax.RR
  );
  let z = -3.3;
  if (meta.hardness > 0) z += 1.65;
  if (meta.pain > 0) z += 1.75;
  if (meta.milkVisibility > 0) z += 1.9;
  if (meta.previousMastitis > 0) z += 0.85;
  if (maxQ >= 295) {
    z += Math.min(2.2, (maxQ - 285) / 35);
  } else if (maxQ >= 260) {
    z += (maxQ - 260) / 70;
  }
  if (meta.temperatureRaw >= 45) {
    z += Math.min(1.2, (meta.temperatureRaw - 44) * 0.25);
  }
  const p = sigmoid(z);
  return Number(Math.max(0.01, Math.min(0.98, p)).toFixed(3));
}

export function getClinicalReasonFactors(meta: ClinicalMeta): ReasonFactor[] {
  const candidates: (ReasonFactor & { impact: number })[] = [];
  const maxQ = Math.max(
    meta.quarterMax.FL,
    meta.quarterMax.FR,
    meta.quarterMax.RL,
    meta.quarterMax.RR
  );

  if (meta.milkVisibility > 0) {
    candidates.push({
      id: 'clinical-visibility',
      label: 'Perubahan tampilan susu teramati',
      direction: 'up',
      impact: 1.9,
      relativeWidth: 92,
      note: 'Perubahan fisik susu menjadi tanda awal yang perlu segera diperiksa.',
    });
  }
  if (meta.pain > 0) {
    candidates.push({
      id: 'clinical-pain',
      label: 'Tanda nyeri pada area ambing',
      direction: 'up',
      impact: 1.75,
      relativeWidth: 85,
      note: 'Respon nyeri saat pemeriksaan fisik mendukung perlunya uji CMT.',
    });
  }
  if (meta.hardness > 0) {
    candidates.push({
      id: 'clinical-hardness',
      label: 'Kekerasan ambing terdeteksi',
      direction: 'up',
      impact: 1.65,
      relativeWidth: 80,
      note: 'Tekstur ambing yang mengeras perlu dipantau dan dicek lebih lanjut.',
    });
  }
  if (maxQ >= 260) {
    const elevated = maxQ >= 295;
    candidates.push({
      id: 'clinical-quarter',
      label: 'Nilai sensor kuartir ambing meningkat',
      direction: 'up',
      impact: elevated ? 1.5 : 0.7,
      relativeWidth: elevated ? Math.min(100, Math.round(((maxQ - 250) / 140) * 100)) : 45,
      note: 'Terdapat perbedaan nilai ukur yang lebih tinggi pada salah satu kuartir.',
    });
  }
  if (meta.temperatureRaw >= 45) {
    candidates.push({
      id: 'clinical-temp',
      label: 'Suhu pemeriksaan di atas rata-rata',
      direction: 'up',
      impact: 0.9,
      relativeWidth: Math.min(100, Math.max(35, Math.round((meta.temperatureRaw - 40) * 9))),
      note: 'Nilai suhu pemeriksaan tercatat lebih tinggi dari pola rutin dataset.',
    });
  }
  if (meta.previousMastitis > 0) {
    candidates.push({
      id: 'clinical-prev',
      label: 'Memiliki riwayat pemeriksaan sebelumnya',
      direction: 'up',
      impact: 0.85,
      relativeWidth: 50,
      note: 'Riwayat sebelumnya menjadi pertimbangan kehati-hatian ekstra.',
    });
  }

  if (candidates.length === 0) {
    return [
      {
        id: 'clinical-normal',
        label: 'Tanda klinis ambing dalam batas wajar',
        direction: 'up',
        relativeWidth: 20,
        note: 'Tidak ada tanda kekerasan, nyeri, atau perubahan tampilan susu.',
      },
    ];
  }

  candidates.sort((a, b) => b.impact - a.impact);
  return candidates.slice(0, 3).map(({ impact: _impact, ...rest }) => rest);
}

export function classifyRisk(
  riskScore: number,
  activeThreshold: number
): RiskActionLabel {
  const t = Math.max(0.01, Math.min(0.9, activeThreshold));
  const immediateCut = Math.max(0.5, t);
  if (riskScore >= immediateCut) {
    return 'Perlu cek CMT segera';
  }
  if (riskScore >= t) {
    return 'Perlu cek CMT';
  }
  return 'Tidak perlu tindakan';
}

export function computeBayesThreshold(costFN: number, costFP: number): number {
  const cfn = Math.max(0, Number.isFinite(costFN) ? costFN : 0);
  const cfp = Math.max(0, Number.isFinite(costFP) ? costFP : 0);
  const total = cfn + cfp;
  if (total <= 0) return 0.5;
  return Number(Math.max(0.01, Math.min(0.9, cfp / total)).toFixed(3));
}

export function buildNaturalFrequencyText(riskScore: number): string {
  const outOfTen = Math.max(0, Math.min(10, Math.round(riskScore * 10)));
  if (outOfTen <= 1) {
    return `Sekitar ${Math.max(1, outOfTen)} dari 10 sapi dengan kondisi serupa perlu pemeriksaan lanjutan; tetap pantau rutin.`;
  }
  return `Sekitar ${outOfTen} dari 10 sapi dengan kondisi serupa perlu pemeriksaan CMT lebih lanjut.`;
}

/**
 * Generates up to 3 plain-language qualitative reason bars for mobile M2.
 * Never outputs raw SHAP values or clinical diagnosis wording.
 */
export function getTopReasonFactors(input: MilkReadingInput): ReasonFactor[] {
  const candidates: (ReasonFactor & { impact: number })[] = [];

  const ecDelta = input.ecMsCm - 5.2;
  if (ecDelta > 0.1) {
    candidates.push({
      id: 'ec-high',
      label: 'Konduktivitas susu di atas pita normal',
      direction: 'up',
      impact: ecDelta * 2.3,
      relativeWidth: Math.min(100, Math.max(22, Math.round(ecDelta * 58))),
      note: 'Nilai EC cenderung naik saat komposisi susu berubah.',
    });
  }

  const tempDelta = input.tempC - 36.8;
  if (tempDelta > 0.15) {
    candidates.push({
      id: 'temp-high',
      label: 'Suhu susu lebih tinggi dari biasanya',
      direction: 'up',
      impact: tempDelta * 1.4,
      relativeWidth: Math.min(100, Math.max(22, Math.round(tempDelta * 62))),
      note: 'Kenaikan suhu susu sering menyertai perubahan kondisi ambing.',
    });
  }

  const yieldDrop = 19.5 - input.yieldL;
  if (yieldDrop > 0.8) {
    candidates.push({
      id: 'yield-low',
      label: 'Produksi susu menurun dibanding patokan',
      direction: 'down',
      impact: yieldDrop * 0.36,
      relativeWidth: Math.min(100, Math.max(22, Math.round(yieldDrop * 12))),
      note: 'Penurunan produksi menjadi tanda awal untuk dicek langsung.',
    });
  }

  const phDelta = input.ph - 6.66;
  if (phDelta > 0.04) {
    candidates.push({
      id: 'ph-high',
      label: 'pH susu sedikit bergeser ke arah basa',
      direction: 'up',
      impact: phDelta * 6.5,
      relativeWidth: Math.min(100, Math.max(22, Math.round(phDelta * 300))),
      note: 'Pergeseran pH melengkapi pertimbangan untuk uji CMT.',
    });
  }

  if (candidates.length === 0) {
    return [
      {
        id: 'all-normal',
        label: 'Keempat ukuran susu masih di pita normal',
        direction: 'up',
        relativeWidth: 20,
        note: 'Lanjutkan pemantauan rutin sesuai jadwal pemerahan.',
      },
    ];
  }

  candidates.sort((a, b) => b.impact - a.impact);
  return candidates.slice(0, 3).map(({ impact: _impact, ...rest }) => rest);
}

/**
 * Error function approximation (Abramowitz & Stegun) for smooth normal CDF.
 */
function normalCdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / (sd * Math.SQRT2);
  const sign = z >= 0 ? 1 : -1;
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.3275911 * absZ);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-absZ * absZ);
  return 0.5 * (1 + sign * erf);
}

/**
 * Simulates 30-day screening outcomes for a representative 600 cow-day cohort
 * (~8% prevalence = 48 events needing veterinary attention, 552 routine cow-days).
 * Uses formula: totalCost = C_FN * FN + C_FP * FP.
 */
export function simulate30DayCost(
  threshold: number,
  costFN: number,
  costFP: number
): CostSimulationResult {
  const t = Math.max(0.01, Math.min(0.9, Number.isFinite(threshold) ? threshold : 0.5));
  const cfn = Math.max(0, Number.isFinite(costFN) ? costFN : 0);
  const cfp = Math.max(0, Number.isFinite(costFP) ? costFP : 0);

  const totalCases = 600;
  const positives = 48; // ~8% prevalence matching D1/D2 ratio
  const negatives = totalCases - positives;

  // Map probability threshold to logit for smooth calibrated score distributions
  // Approximates real Dataset 1 calibrated CS-XGB+Kal behavior (~AUC 0.99, ~8% prevalence)
  const logitT = Math.log(t / (1 - t));
  const fnRate = normalCdf(logitT, 2.25, 2.15);
  const fpRate = 1 - normalCdf(logitT, -5.05, 1.5);

  const fn = Math.max(0, Math.min(positives, Math.round(positives * fnRate)));
  const tp = positives - fn;
  const fp = Math.max(0, Math.min(negatives, Math.round(negatives * fpRate)));
  const tn = negatives - fp;

  const totalCost = cfn * fn + cfp * fp;
  const costPer100 = Math.round((totalCost / totalCases) * 100);
  const checkLoad = tp + fp;
  const recall = positives > 0 ? tp / positives : 0;
  const precision = checkLoad > 0 ? tp / checkLoad : 0;

  return {
    threshold: Number(t.toFixed(3)),
    totalCases,
    tp,
    fp,
    fn,
    tn,
    recall,
    precision,
    checkLoad,
    totalCost,
    costPer100,
  };
}

export function buildAlarmSummary(
  cows: CowRecord[],
  activeThreshold: number
): AlarmSummary {
  const unchecked = cows
    .filter((c) => !c.checkedToday)
    .map((cow) => ({
      cow,
      label: classifyRisk(cow.riskScore, activeThreshold),
    }))
    .sort((a, b) => b.cow.riskScore - a.cow.riskScore);

  const immediate = unchecked.filter((x) => x.label === 'Perlu cek CMT segera');
  const moderate = unchecked.filter((x) => x.label === 'Perlu cek CMT');

  const c0693Immediate = immediate.find((x) => x.cow.id === 'C0693');
  const primary = c0693Immediate ?? immediate[0] ?? moderate[0] ?? null;

  if (!primary) {
    return {
      headline: 'Tidak perlu tindakan saat ini',
      body: 'Semua sapi yang terpantau hari ini berada di bawah ambang peringatan aktif atau sudah dicek CMT.',
      primaryCowId: null,
      immediateCount: 0,
      moderateCount: 0,
    };
  }

  const otherImmediate = immediate.filter((x) => x.cow.id !== primary.cow.id);
  const otherSummaryParts: string[] = [];
  if (otherImmediate.length > 0) {
    otherSummaryParts.push(
      `${otherImmediate.length} sapi lain juga perlu cek CMT segera (${otherImmediate
        .map((x) => x.cow.id)
        .join(', ')})`
    );
  }
  if (moderate.length > 0) {
    const modList = moderate.filter((x) => x.cow.id !== primary.cow.id);
    if (modList.length > 0) {
      otherSummaryParts.push(
        `${modList.length} sapi perlu cek CMT (${modList.map((x) => x.cow.id).join(', ')})`
      );
    }
  }

  const statusText =
    primary.label === 'Perlu cek CMT segera' ? 'perlu cek CMT segera' : 'perlu cek CMT';

  return {
    headline: `${primary.cow.id} ${statusText}`,
    body:
      otherSummaryParts.length > 0
        ? `Ringkasan antrean: ${otherSummaryParts.join('; ')}. Keputusan akhir pada hasil uji CMT & dokter hewan.`
        : 'Buka detail sapi untuk meninjau tren 7 hari dan mencatat hasil uji CMT.',
    primaryCowId: primary.cow.id,
    immediateCount: immediate.length,
    moderateCount: moderate.length,
  };
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDecimalID(value: number, digits = 3): string {
  return value.toFixed(digits).replace('.', ',');
}

export function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportHerdToCsv(cows: CowRecord[], activeThreshold: number): string {
  const headers = [
    'ID_Sapi',
    'Nama',
    'Grup',
    'Suhu_C',
    'Produksi_L',
    'Konduktivitas_mScm',
    'pH',
    'Skor_Risiko',
    'Status_Tindakan',
    'Sudah_Dicek_Hari_Ini',
  ];

  const rows = cows.map((cow) => {
    const status = classifyRisk(cow.riskScore, activeThreshold);
    return [
      cow.id,
      cow.name,
      cow.group,
      cow.latestReading.tempC.toFixed(2),
      cow.latestReading.yieldL.toFixed(2),
      cow.latestReading.ecMsCm.toFixed(2),
      cow.latestReading.ph.toFixed(2),
      cow.riskScore.toFixed(3),
      status,
      cow.checkedToday ? 'Ya' : 'Belum',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function buildCostCurve(
  costFN: number,
  costFP: number,
  steps = 45
): CostSimulationResult[] {
  const count = Math.max(2, Math.floor(steps));
  const minT = 0.01;
  const maxT = 0.9;
  const results: CostSimulationResult[] = [];
  for (let i = 0; i < count; i++) {
    const rawT = minT + (i / (count - 1)) * (maxT - minT);
    const t = Number(rawT.toFixed(3));
    results.push(simulate30DayCost(t, costFN, costFP));
  }
  return results;
}

export function exportReadingsToCsv(readingsLog: MilkReading[]): string {
  const headers = [
    'ID_Catatan',
    'ID_Sapi',
    'Tanggal',
    'Sesi',
    'Waktu',
    'Suhu_C',
    'Produksi_L',
    'Konduktivitas_mScm',
    'pH',
    'Skor_Risiko',
    'Status_Sinkron',
  ];

  const rows = readingsLog.map((r) =>
    [
      r.id,
      r.cowId,
      r.date,
      r.session ?? 'Pagi',
      r.recordedAt,
      r.tempC.toFixed(2),
      r.yieldL.toFixed(2),
      r.ecMsCm.toFixed(2),
      r.ph.toFixed(2),
      r.riskScore.toFixed(3),
      r.syncState,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function exportCmtToCsv(cmtLog: CMTRecord[]): string {
  const headers = [
    'ID_CMT',
    'ID_Sapi',
    'Waktu',
    'FL',
    'FR',
    'RL',
    'RR',
    'Tindak_Lanjut',
    'Catatan',
    'Status_Sinkron',
  ];

  const rows = cmtLog.map((c) =>
    [
      c.id,
      c.cowId,
      c.recordedAt,
      c.quarters.FL,
      c.quarters.FR,
      c.quarters.RL,
      c.quarters.RR,
      c.followUp,
      c.note,
      c.syncState,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export interface ParsedCsvRow extends MilkReadingInput {
  cowId: string;
  session: MilkingSession;
  day?: number;
  riskScore?: number;
  clinicalMeta?: ClinicalMeta;
  milkMeta?: MilkDatasetMeta;
}

export interface ParsedCsvResult {
  format: CsvDatasetFormat;
  rows: ParsedCsvRow[];
  errors: string[];
}

function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  return semiCount > commaCount ? ';' : ',';
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '_');
}

function parseOptionalInt(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const val = parseLocaleNumber(raw);
  return Number.isFinite(val) ? Math.round(val) : undefined;
}

function parseNumberFallback(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const val = parseLocaleNumber(raw);
  return Number.isFinite(val) ? val : fallback;
}

function normalizeBreed(raw: string | undefined): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return 'Tidak tercatat';
  if (/hostlene|holstein/i.test(cleaned)) return 'Holstein';
  if (/jersey/i.test(cleaned)) return 'Jersey';
  return cleaned;
}

export function parseReadingsCsv(csvText: string): ParsedCsvResult {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      format: 'template',
      rows: [],
      errors: ['File CSV kosong. Lengkapi data terlebih dahulu.'],
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const firstCols = splitCsvLine(lines[0], delimiter);
  const normHeaders = firstCols.map(normalizeHeader);

  const isMilkDataset =
    normHeaders.includes('milk_temperature') &&
    normHeaders.includes('milk_conductivity');
  const isClinicalDataset =
    normHeaders.includes('iufl') &&
    (normHeaders.includes('hardness') || normHeaders.includes('milk_visibility'));

  const format: CsvDatasetFormat = isClinicalDataset
    ? 'clinical-dataset'
    : isMilkDataset
      ? 'milk-dataset'
      : 'template';

  const colIndex = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = normHeaders.indexOf(c);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const rows: ParsedCsvRow[] = [];
  const errors: string[] = [];

  if (format === 'clinical-dataset') {
    const idxCow = colIndex(['cow_id', 'id_sapi']);
    const idxDay = colIndex(['day', 'hari']);
    const idxBreed = colIndex(['breed', 'ras']);
    const idxMonths = colIndex(['months_after_giving_birth', 'months_postpartum']);
    const idxPrev = colIndex(['previous_mastits_status', 'previous_mastitis_status']);
    const idxIUFL = colIndex(['iufl']);
    const idxEUFL = colIndex(['eufl']);
    const idxIUFR = colIndex(['iufr']);
    const idxEUFR = colIndex(['eufr']);
    const idxIURL = colIndex(['iurl']);
    const idxEURL = colIndex(['eurl']);
    const idxIURR = colIndex(['iurr']);
    const idxEURR = colIndex(['eurr']);
    const idxTemp = colIndex(['temperature', 'temp']);
    const idxHardness = colIndex(['hardness']);
    const idxPain = colIndex(['pain']);
    const idxVis = colIndex(['milk_visibility']);

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i], delimiter);
      const rowNum = i + 1;
      const rawId = idxCow >= 0 ? cols[idxCow] : cols[0];
      if (!rawId) {
        errors.push(`Baris ${rowNum}: ID Sapi kosong — Lengkapi data.`);
        continue;
      }

      const quarterMax = {
        FL: Math.max(
          parseNumberFallback(idxIUFL >= 0 ? cols[idxIUFL] : undefined),
          parseNumberFallback(idxEUFL >= 0 ? cols[idxEUFL] : undefined)
        ),
        FR: Math.max(
          parseNumberFallback(idxIUFR >= 0 ? cols[idxIUFR] : undefined),
          parseNumberFallback(idxEUFR >= 0 ? cols[idxEUFR] : undefined)
        ),
        RL: Math.max(
          parseNumberFallback(idxIURL >= 0 ? cols[idxIURL] : undefined),
          parseNumberFallback(idxEURL >= 0 ? cols[idxEURL] : undefined)
        ),
        RR: Math.max(
          parseNumberFallback(idxIURR >= 0 ? cols[idxIURR] : undefined),
          parseNumberFallback(idxEURR >= 0 ? cols[idxEURR] : undefined)
        ),
      };

      const sourceDay = parseOptionalInt(idxDay >= 0 ? cols[idxDay] : undefined);
      const clinicalMeta: ClinicalMeta = {
        breed: normalizeBreed(idxBreed >= 0 ? cols[idxBreed] : undefined),
        monthsPostpartum: Math.max(
          0,
          parseNumberFallback(idxMonths >= 0 ? cols[idxMonths] : undefined, 0)
        ),
        previousMastitis:
          parseNumberFallback(idxPrev >= 0 ? cols[idxPrev] : undefined, 0) > 0 ? 1 : 0,
        temperatureRaw: parseNumberFallback(idxTemp >= 0 ? cols[idxTemp] : undefined, 0),
        hardness:
          parseNumberFallback(idxHardness >= 0 ? cols[idxHardness] : undefined, 0) > 0
            ? 1
            : 0,
        pain:
          parseNumberFallback(idxPain >= 0 ? cols[idxPain] : undefined, 0) > 0 ? 1 : 0,
        milkVisibility:
          parseNumberFallback(idxVis >= 0 ? cols[idxVis] : undefined, 0) > 0 ? 1 : 0,
        quarterMax,
        sourceDay,
      };

      rows.push({
        cowId: rawId.trim().toUpperCase(),
        session: 'Pagi',
        day: sourceDay,
        // Neutral placeholder values so milk-sensor views remain type-safe;
        // M2CowDetailView renders clinicalMeta card & reasons when present.
        tempC: 36.6,
        yieldL: 20.0,
        ecMsCm: 5.0,
        ph: 6.62,
        riskScore: computeClinicalRiskScore(clinicalMeta),
        clinicalMeta,
      });
    }

    return { format, rows, errors };
  }

  if (format === 'milk-dataset') {
    const idxCow = colIndex(['cow_id', 'id_sapi']);
    const idxDay = colIndex(['day', 'hari']);
    const idxTemp = colIndex(['milk_temperature', 'suhu_c']);
    const idxPh = colIndex(['milk_ph', 'ph']);
    const idxEc = colIndex(['milk_conductivity', 'konduktivitas_mscm']);
    const idxYield = colIndex(['milk_yield', 'produksi_l']);
    const idxScc = colIndex(['somatic_cell_count', 'scc']);
    const idxClot = colIndex(['clotting']);

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i], delimiter);
      const rowNum = i + 1;
      const rawId = idxCow >= 0 ? cols[idxCow] : cols[0];
      if (!rawId) {
        errors.push(`Baris ${rowNum}: ID Sapi kosong — Lengkapi data.`);
        continue;
      }

      const validation = validateMilkInput({
        tempC: idxTemp >= 0 ? (cols[idxTemp] ?? '') : '',
        yieldL: idxYield >= 0 ? (cols[idxYield] ?? '') : '',
        ecMsCm: idxEc >= 0 ? (cols[idxEc] ?? '') : '',
        ph: idxPh >= 0 ? (cols[idxPh] ?? '') : '',
      });

      if (!validation.valid || !validation.parsed) {
        errors.push(
          `Baris ${rowNum} (${rawId}): Lengkapi data — ${validation.fieldErrors
            .map((f) => f.message)
            .join(' ')}`
        );
        continue;
      }

      const sourceDay = parseOptionalInt(idxDay >= 0 ? cols[idxDay] : undefined);
      const milkMeta: MilkDatasetMeta = {
        scc: parseOptionalInt(idxScc >= 0 ? cols[idxScc] : undefined),
        clotting: parseOptionalInt(idxClot >= 0 ? cols[idxClot] : undefined),
        sourceDay,
      };

      rows.push({
        cowId: rawId.trim().toUpperCase(),
        session: 'Pagi',
        day: sourceDay,
        ...validation.parsed,
        riskScore: computeRiskScore(validation.parsed),
        milkMeta,
      });
    }

    return { format, rows, errors };
  }

  // Default: Template CSV (ID_Sapi,Suhu_C,Produksi_L,Konduktivitas_mScm,pH,Sesi)
  lines.forEach((line, idx) => {
    const cols = splitCsvLine(line, delimiter);
    if (idx === 0 && /id_sapi|cow/i.test(cols[0] ?? '')) {
      return; // skip header row
    }
    const rowNum = idx + 1;
    if (cols.length < 5 || !cols[0]) {
      errors.push(`Baris ${rowNum}: format kolom kurang lengkap — Lengkapi data.`);
      return;
    }

    const validation = validateMilkInput({
      tempC: cols[1] ?? '',
      yieldL: cols[2] ?? '',
      ecMsCm: cols[3] ?? '',
      ph: cols[4] ?? '',
    });

    if (!validation.valid || !validation.parsed) {
      errors.push(
        `Baris ${rowNum} (${cols[0]}): Lengkapi data — ${validation.fieldErrors
          .map((f) => f.message)
          .join(' ')}`
      );
      return;
    }

    const rawSession = (cols[5] ?? 'Pagi').toLowerCase();
    const session: MilkingSession = rawSession.includes('sore') ? 'Sore' : 'Pagi';

    rows.push({
      cowId: cols[0].toUpperCase(),
      session,
      ...validation.parsed,
      riskScore: computeRiskScore(validation.parsed),
    });
  });

  return { format, rows, errors };
}
