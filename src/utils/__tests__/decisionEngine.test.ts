import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MILK_RANGES,
  validateMilkInput,
  computeRiskScore,
  computeClinicalRiskScore,
  classifyRisk,
  computeBayesThreshold,
  buildNaturalFrequencyText,
  getTopReasonFactors,
  simulate30DayCost,
  buildCostCurve,
  buildAlarmSummary,
  formatRupiah,
  escapeCsvCell,
  exportHerdToCsv,
  exportReadingsToCsv,
  exportCmtToCsv,
  parseReadingsCsv,
} from '../decisionEngine.ts';
import type { CowRecord } from '../../types/mastitis.ts';

test('validateMilkInput accepts valid readings within v4 ranges', () => {
  const result = validateMilkInput({
    tempC: '37.4',
    yieldL: '15.2',
    ecMsCm: '5.38',
    ph: '6.75',
  });
  assert.equal(result.valid, true);
  assert.equal(result.message, null);
  assert.deepEqual(result.parsed, {
    tempC: 37.4,
    yieldL: 15.2,
    ecMsCm: 5.38,
    ph: 6.75,
  });
});

test('validateMilkInput rejects empty, non-numeric, and out-of-range values with "Lengkapi data"', () => {
  const cases = [
    { tempC: '', yieldL: '15', ecMsCm: '5.2', ph: '6.6' },
    { tempC: '29.9', yieldL: '15', ecMsCm: '5.2', ph: '6.6' }, // temp < 30
    { tempC: '42.1', yieldL: '15', ecMsCm: '5.2', ph: '6.6' }, // temp > 42
    { tempC: '37', yieldL: '-0.1', ecMsCm: '5.2', ph: '6.6' }, // yield < 0
    { tempC: '37', yieldL: '40.5', ecMsCm: '5.2', ph: '6.6' }, // yield > 40
    { tempC: '37', yieldL: '15', ecMsCm: '1.9', ph: '6.6' }, // EC < 2
    { tempC: '37', yieldL: '15', ecMsCm: '10.1', ph: '6.6' }, // EC > 10
    { tempC: '37', yieldL: '15', ecMsCm: '5.2', ph: '5.9' }, // pH < 6
    { tempC: '37', yieldL: '15', ecMsCm: '5.2', ph: '7.6' }, // pH > 7.5
    { tempC: 'abc', yieldL: '15', ecMsCm: '5.2', ph: '6.6' },
  ];

  for (const input of cases) {
    const res = validateMilkInput(input);
    assert.equal(res.valid, false, `Expected invalid for ${JSON.stringify(input)}`);
    assert.equal(res.message, 'Lengkapi data');
    assert.ok(res.fieldErrors.length >= 1);
  }
  assert.equal(MILK_RANGES.tempC.min, 30);
  assert.equal(MILK_RANGES.tempC.max, 42);
  assert.equal(MILK_RANGES.yieldL.min, 0);
  assert.equal(MILK_RANGES.yieldL.max, 40);
  assert.equal(MILK_RANGES.ecMsCm.min, 2);
  assert.equal(MILK_RANGES.ecMsCm.max, 10);
  assert.equal(MILK_RANGES.ph.min, 6);
  assert.equal(MILK_RANGES.ph.max, 7.5);
});

test('validateMilkInput handles Indonesian decimal comma gracefully', () => {
  const result = validateMilkInput({
    tempC: '37,4',
    yieldL: '15,2',
    ecMsCm: '5,38',
    ph: '6,75',
  });
  assert.equal(result.valid, true);
  assert.equal(result.parsed?.tempC, 37.4);
  assert.equal(result.parsed?.ecMsCm, 5.38);
});

test('computeRiskScore orders v4 seed cows sensibly with S01 low and C0693/S05 high', () => {
  const s01 = computeRiskScore({ tempC: 36.6, yieldL: 21.5, ecMsCm: 5.1, ph: 6.62 });
  const s04 = computeRiskScore({ tempC: 37.3, yieldL: 16.8, ecMsCm: 5.2, ph: 6.66 });
  const s02 = computeRiskScore({ tempC: 36.8, yieldL: 20.2, ecMsCm: 5.95, ph: 6.7 });
  const c0693 = computeRiskScore({ tempC: 37.4, yieldL: 15.2, ecMsCm: 5.38, ph: 6.75 });
  const s05 = computeRiskScore({ tempC: 38.1, yieldL: 12.4, ecMsCm: 6.6, ph: 6.95 });

  assert.ok(s01 < 0.091, `Expected S01 (${s01}) < 0.091`);
  assert.ok(s04 > s01 && s04 < 0.5, `Expected 0.091-ish < S04 (${s04}) < 0.5`);
  assert.ok(s02 > s01 && s02 < 0.5, `Expected S02 (${s02}) elevated below 0.5`);
  assert.ok(c0693 >= 0.5, `Expected C0693 (${c0693}) >= 0.5 so alarm flags it segera`);
  assert.ok(s05 > c0693 && s05 <= 0.99, `Expected S05 (${s05}) > C0693 (${c0693})`);
});

test('classifyRisk respects active threshold and distinguishes vs 0.50 default', () => {
  // High score (>= 0.50): always immediate check
  assert.equal(classifyRisk(0.62, 0.5), 'Perlu cek CMT segera');
  assert.equal(classifyRisk(0.62, 0.091), 'Perlu cek CMT segera');

  // Borderline score (0.20): not flagged at 0.50, flagged at 0.091
  assert.equal(classifyRisk(0.2, 0.5), 'Tidak perlu tindakan');
  assert.equal(classifyRisk(0.2, 0.091), 'Perlu cek CMT');

  // Clearly low score (0.04): normal at both
  assert.equal(classifyRisk(0.04, 0.5), 'Tidak perlu tindakan');
  assert.equal(classifyRisk(0.04, 0.091), 'Tidak perlu tindakan');
});

test('computeBayesThreshold equals C_FP / (C_FN + C_FP)', () => {
  const t = computeBayesThreshold(500000, 50000);
  assert.ok(Math.abs(t - 0.090909) < 0.001);
  assert.equal(computeBayesThreshold(0, 0), 0.5);
});

test('buildNaturalFrequencyText uses plain natural frequency phrasing', () => {
  const text = buildNaturalFrequencyText(0.62);
  assert.match(text, /^Sekitar \d+ dari 10 sapi dengan kondisi serupa/);
  assert.doesNotMatch(text, /SHAP|Positif mastitis|Sapi sakit/i);
});

test('getTopReasonFactors returns at most 3 qualitative reasons without raw SHAP numbers', () => {
  const reasons = getTopReasonFactors({ tempC: 38.1, yieldL: 12.4, ecMsCm: 6.6, ph: 6.95 });
  assert.ok(reasons.length >= 1 && reasons.length <= 3);
  for (const r of reasons) {
    assert.doesNotMatch(r.label, /SHAP/i);
    assert.doesNotMatch(r.label, /[+-]\d+[.,]\d+/);
    assert.ok(r.relativeWidth >= 10 && r.relativeWidth <= 100);
  }
});

test('simulate30DayCost follows C_FN * FN + C_FP * FP and handles zero costs safely', () => {
  const atDefault = simulate30DayCost(0.5, 500000, 50000);
  const atBayes = simulate30DayCost(0.091, 500000, 50000);

  assert.equal(atDefault.totalCost, 500000 * atDefault.fn + 50000 * atDefault.fp);
  assert.equal(atBayes.totalCost, 500000 * atBayes.fn + 50000 * atBayes.fp);
  assert.ok(atBayes.totalCost < atDefault.totalCost, 'Lower tuned threshold should cut 30-day cost at 10:1 ratio');
  assert.ok(atBayes.recall >= atDefault.recall);

  const zeroCost = simulate30DayCost(0.091, 0, 0);
  assert.equal(zeroCost.totalCost, 0);
  assert.ok(Number.isFinite(zeroCost.costPer100));

  const clampedNegative = simulate30DayCost(0.091, -100, -50);
  assert.equal(clampedNegative.totalCost, 0);
});

test('buildAlarmSummary highlights C0693 perlu cek CMT segera when present', () => {
  const makeCow = (id: string, riskScore: number): CowRecord => ({
    id,
    name: id,
    group: 'Grup A',
    lactationStage: 'Awal',
    latestReading: { tempC: 37.4, yieldL: 15.2, ecMsCm: 5.38, ph: 6.75 },
    lastUpdated: '2026-12-21T07:00:00Z',
    riskScore,
    checkedToday: false,
    trend7d: [],
    cmtHistory: [],
  });

  const summary = buildAlarmSummary(
    [makeCow('S05', 0.95), makeCow('C0693', 0.62), makeCow('S02', 0.35), makeCow('S01', 0.03)],
    0.091
  );
  assert.equal(summary.headline, 'C0693 perlu cek CMT segera');
  assert.equal(summary.primaryCowId, 'C0693');
  assert.equal(summary.immediateCount, 2);
  assert.equal(summary.moderateCount, 1);
});

test('escapeCsvCell and exportHerdToCsv obey RFC 4180 and avoid forbidden terms', () => {
  assert.equal(escapeCsvCell('Biasa'), 'Biasa');
  assert.equal(escapeCsvCell('Ada, koma'), '"Ada, koma"');
  assert.equal(escapeCsvCell('Ada "kutip"'), '"Ada ""kutip"""');

  const csv = exportHerdToCsv(
    [
      {
        id: 'C0693',
        name: 'C0693, "Laktasi 2"',
        group: 'Kandang A',
        lactationStage: 'Puncak',
        latestReading: { tempC: 37.4, yieldL: 15.2, ecMsCm: 5.38, ph: 6.75 },
        lastUpdated: '2026-12-21T07:00:00Z',
        riskScore: 0.62,
        checkedToday: false,
        trend7d: [],
        cmtHistory: [],
      },
    ],
    0.091
  );

  assert.ok(csv.includes('ID_Sapi,Nama,Grup,Suhu_C,Produksi_L,Konduktivitas_mScm,pH,Skor_Risiko,Status_Tindakan,Sudah_Dicek_Hari_Ini'));
  assert.ok(csv.includes('"C0693, ""Laktasi 2"""'));
  assert.ok(csv.includes('Perlu cek CMT segera'));
  assert.doesNotMatch(csv, /Sapi sakit|Positif mastitis|Alarm salah|Prediksi keliru/i);
});

test('formatRupiah formats Indonesian currency without decimals', () => {
  assert.match(formatRupiah(500000), /Rp\s?500\.000/);
});

test('buildCostCurve returns sorted points across 0.01..0.90 matching simulate30DayCost', () => {
  const curve = buildCostCurve(500000, 50000, 15);
  assert.equal(curve.length, 15);
  assert.equal(curve[0].threshold, 0.01);
  assert.equal(curve[curve.length - 1].threshold, 0.9);
  for (const pt of curve) {
    const check = simulate30DayCost(pt.threshold, 500000, 50000);
    assert.equal(pt.totalCost, check.totalCost);
  }
});

test('exportReadingsToCsv and exportCmtToCsv output valid CSV headers and escaped rows', () => {
  const rCsv = exportReadingsToCsv([
    {
      id: 'r1',
      cowId: 'C0693',
      date: '2026-12-21',
      session: 'Pagi',
      recordedAt: '2026-12-21T06:35:00+07:00',
      tempC: 37.4,
      yieldL: 15.2,
      ecMsCm: 5.38,
      ph: 6.75,
      riskScore: 0.677,
      syncState: 'Tersinkron',
    },
  ]);
  assert.ok(rCsv.startsWith('ID_Catatan,ID_Sapi,Tanggal,Sesi,Waktu,Suhu_C,Produksi_L,Konduktivitas_mScm,pH,Skor_Risiko,Status_Sinkron'));
  assert.ok(rCsv.includes('C0693,2026-12-21,Pagi'));

  const cCsv = exportCmtToCsv([
    {
      id: 'c1',
      cowId: 'S05',
      recordedAt: '2026-12-21T07:15:00+07:00',
      quarters: { FL: '1', FR: '2', RL: 'Neg', RR: 'Trace' },
      followUp: 'Hubungi dokter hewan',
      note: 'Kirim sampel, ulangi besok',
      syncState: 'Tersinkron',
    },
  ]);
  assert.ok(cCsv.startsWith('ID_CMT,ID_Sapi,Waktu,FL,FR,RL,RR,Tindak_Lanjut,Catatan,Status_Sinkron'));
  assert.ok(cCsv.includes('"Kirim sampel, ulangi besok"'));
});

test('parseReadingsCsv parses valid rows and reports out-of-range rows cleanly', () => {
  const csv = [
    'ID_Sapi,Suhu_C,Produksi_L,Konduktivitas_mScm,pH,Sesi',
    'S01,36.6,21.5,5.10,6.62,Pagi',
    'S09,45.0,15.0,5.20,6.70,Sore', // invalid temp
    'C0693,37.4,15.2,5.38,6.75,Sore',
  ].join('\n');

  const parsed = parseReadingsCsv(csv);
  assert.equal(parsed.format, 'template');
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].cowId, 'S01');
  assert.equal(parsed.rows[0].session, 'Pagi');
  assert.equal(parsed.rows[1].cowId, 'C0693');
  assert.equal(parsed.rows[1].session, 'Sore');
  assert.equal(parsed.errors.length, 1);
  assert.match(parsed.errors[0], /Baris 3.*Lengkapi data/);
});

test('parseReadingsCsv auto-detects Dataset 2 (cow_milk_mastitis_dataset.csv)', () => {
  const csv = [
    'Cow_ID,Day,Milk_Temperature,Milk_pH,Milk_Conductivity,Somatic_Cell_Count,Milk_Yield,Clotting,class1',
    'C0001,7,35.38,6.49,4.68,148,17.3,0,0',
    'C0008,21,38.48,6.89,7.33,733,6.9,0,1',
    'C0693,3,37.35,6.94,5.38,498,8.9,1,1',
  ].join('\n');

  const parsed = parseReadingsCsv(csv);
  assert.equal(parsed.format, 'milk-dataset');
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows[0].cowId, 'C0001');
  assert.equal(parsed.rows[0].tempC, 35.38);
  assert.equal(parsed.rows[0].ph, 6.49);
  assert.equal(parsed.rows[0].ecMsCm, 4.68);
  assert.equal(parsed.rows[0].yieldL, 17.3);
  assert.equal(parsed.rows[0].milkMeta?.scc, 148);
  assert.equal(parsed.rows[2].milkMeta?.clotting, 1);
});

test('parseReadingsCsv auto-detects Dataset 1 (clinical_mastitis_cows.csv) without false milk-range errors', () => {
  const csv = [
    'Cow_ID,Day,Breed,Months after giving birth,Previous_Mastits_status,IUFL,EUFL,IUFR,EUFR,IURL,EURL,IURR,EURR,Temperature,Hardness,Pain,Milk_visibility,class1',
    'cow1,1,Jersey,1,0,150,180,150,180,150,181,150,181,43,0,0,0,0',
    'cow7,1,hostlene,2,0,300,350,151,181,152,183,152,181,44,1,1,1,1',
    'cow15,6,Jersey,1,0,162,190,306,361,155,187,159,187,49,1,1,1,1',
    'cow226,1,Jersey,6,0,233,273,233,273,233,273,233,274,24,0,0,0,0',
  ].join('\n');

  const parsed = parseReadingsCsv(csv);
  assert.equal(parsed.format, 'clinical-dataset');
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows[0].cowId, 'COW1');
  assert.equal(parsed.rows[0].clinicalMeta?.breed, 'Jersey');
  assert.equal(parsed.rows[1].clinicalMeta?.pain, 1);
  assert.equal(parsed.rows[1].clinicalMeta?.quarterMax.FL, 350);
  assert.equal(parsed.rows[3].clinicalMeta?.temperatureRaw, 24);

  const healthyScore = computeClinicalRiskScore(parsed.rows[0].clinicalMeta!);
  const flaggedScore = computeClinicalRiskScore(parsed.rows[2].clinicalMeta!);
  assert.ok(healthyScore < 0.091, `Expected cow1 clinical score (${healthyScore}) < 0.091`);
  assert.ok(flaggedScore >= 0.5, `Expected cow15 clinical score (${flaggedScore}) >= 0.5`);
});

test('parseReadingsCsv supports semicolon delimiter (Excel Indonesia)', () => {
  const csv = [
    'Cow_ID;Day;Milk_Temperature;Milk_pH;Milk_Conductivity;Somatic_Cell_Count;Milk_Yield;Clotting;class1',
    'C0001;7;35,38;6,49;4,68;148;17,3;0;0',
  ].join('\n');

  const parsed = parseReadingsCsv(csv);
  assert.equal(parsed.format, 'milk-dataset');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].tempC, 35.38);
  assert.equal(parsed.rows[0].ecMsCm, 4.68);
});
