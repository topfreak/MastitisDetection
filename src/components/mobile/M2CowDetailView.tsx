import { useState } from 'react';
import { ArrowLeft, ClipboardPlus, History, Info } from 'lucide-react';
import type { CowRecord } from '../../types/mastitis.ts';
import {
  MILK_RANGES,
  buildNaturalFrequencyText,
  classifyRisk,
  getClinicalReasonFactors,
  getTopReasonFactors,
} from '../../utils/decisionEngine.ts';

interface M2CowDetailViewProps {
  cow: CowRecord;
  activeThreshold: number;
  onBack: () => void;
  onRecordCmt: (cowId: string) => void;
}

type TrendMetricKey = 'ecMsCm' | 'tempC' | 'yieldL' | 'ph';

const METRIC_META: Record<
  TrendMetricKey,
  {
    buttonLabel: string;
    title: string;
    unit: string;
    color: string;
    normalMin: number;
    normalMax: number;
  }
> = {
  ecMsCm: {
    buttonLabel: 'Konduktivitas',
    title: 'Konduktivitas Listrik (EC)',
    unit: 'mS/cm',
    color: '#0f766e',
    normalMin: MILK_RANGES.ecMsCm.normalMin,
    normalMax: MILK_RANGES.ecMsCm.normalMax,
  },
  tempC: {
    buttonLabel: 'Suhu',
    title: 'Suhu Susu',
    unit: '°C',
    color: '#b45309',
    normalMin: MILK_RANGES.tempC.normalMin,
    normalMax: MILK_RANGES.tempC.normalMax,
  },
  yieldL: {
    buttonLabel: 'Produksi',
    title: 'Produksi Susu',
    unit: 'L',
    color: '#1d4ed8',
    normalMin: MILK_RANGES.yieldL.normalMin,
    normalMax: MILK_RANGES.yieldL.normalMax,
  },
  ph: {
    buttonLabel: 'pH',
    title: 'pH Susu',
    unit: 'pH',
    color: '#6d28d9',
    normalMin: MILK_RANGES.ph.normalMin,
    normalMax: MILK_RANGES.ph.normalMax,
  },
};

export function M2CowDetailView({
  cow,
  activeThreshold,
  onBack,
  onRecordCmt,
}: M2CowDetailViewProps) {
  const [metric, setMetric] = useState<TrendMetricKey>('ecMsCm');
  const status = classifyRisk(cow.riskScore, activeThreshold);
  const clinical = cow.clinicalMeta;
  const frequencyText = buildNaturalFrequencyText(cow.riskScore);
  const reasons = clinical
    ? getClinicalReasonFactors(clinical)
    : getTopReasonFactors(cow.latestReading);
  const meta = METRIC_META[metric];

  const bannerClasses =
    status === 'Perlu cek CMT segera'
      ? 'border-rose-300 bg-rose-50 text-rose-950'
      : status === 'Perlu cek CMT'
        ? 'border-amber-300 bg-amber-50 text-amber-950'
        : 'border-emerald-300 bg-emerald-50 text-emerald-950';

  const statusPillClasses =
    status === 'Perlu cek CMT segera'
      ? 'bg-rose-700 text-white'
      : status === 'Perlu cek CMT'
        ? 'bg-amber-800 text-white'
        : 'bg-emerald-800 text-white';

  // Build SVG 7-day line chart with normal band
  const points = cow.trend7d;
  const values = points.map((p) => p[metric]);
  const rawMin = Math.min(...values, meta.normalMin);
  const rawMax = Math.max(...values, meta.normalMax);
  const pad = Math.max((rawMax - rawMin) * 0.2, metric === 'ph' ? 0.08 : 0.4);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const width = 320;
  const height = 160;
  const marginLeft = 36;
  const marginRight = 14;
  const marginTop = 14;
  const marginBottom = 26;
  const innerW = width - marginLeft - marginRight;
  const innerH = height - marginTop - marginBottom;

  const toX = (idx: number) =>
    marginLeft + (points.length <= 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
  const toY = (val: number) =>
    marginTop + ((yMax - val) / Math.max(0.0001, yMax - yMin)) * innerH;

  const bandTopY = Math.max(marginTop, Math.min(marginTop + innerH, toY(meta.normalMax)));
  const bandBottomY = Math.max(marginTop, Math.min(marginTop + innerH, toY(meta.normalMin)));
  const polylinePoints = points.map((p, idx) => `${toX(idx)},${toY(p[metric])}`).join(' ');

  return (
    <div className="space-y-5 pb-4">
      {/* Header back button */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke daftar"
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Sapi {cow.id}</h2>
          <p className="text-xs text-slate-600">
            {cow.group} · Laktasi {cow.lactationStage}
          </p>
        </div>
      </div>

      {/* Status banner + natural frequency */}
      <section className={`rounded-2xl border-2 p-4 ${bannerClasses}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusPillClasses}`}>
            {status}
          </span>
          <span className="text-xs font-semibold opacity-90">
            {cow.checkedToday ? 'Sudah dicek CMT hari ini' : 'Belum dicek hari ini'}
          </span>
        </div>
        <p className="mt-3 text-sm font-bold leading-snug">{frequencyText}</p>
        <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-xs font-semibold leading-relaxed">
          {status === 'Tidak perlu tindakan'
            ? 'Langkah selanjutnya: Lanjutkan pemerahan dan pemantauan rutin seperti biasa.'
            : 'Langkah selanjutnya: Lakukan cek CMT pada 4 puting, lalu tekan tombol "Catat hasil CMT" di bawah.'}
        </p>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed opacity-85">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {clinical
              ? 'Hasil ini berdasarkan catatan fisik ambing. Keputusan akhir tetap oleh dokter hewan.'
              : 'Hasil ini panduan awal dari data susu. Keputusan akhir tetap melalui uji CMT & dokter hewan.'}
          </span>
        </p>
      </section>

      {/* Clinical metadata (Dataset 1) OR 4 milk readings (Template / Dataset 2) */}
      {clinical ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Data Klinis Ambing (Dataset 1)
            </h3>
            {clinical.sourceDay !== undefined && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                Hari ke-{clinical.sourceDay}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">Ras</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">{clinical.breed}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">
                Bulan Pasca Melahirkan
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.monthsPostpartum} bln
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">Riwayat Sebelumnya</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.previousMastitis > 0 ? 'Ya' : 'Tidak'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">Suhu (Data D1)</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.temperatureRaw}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">Kekerasan Ambing</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.hardness > 0 ? 'Terdeteksi' : 'Tidak'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">Nyeri Ambing</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.pain > 0 ? 'Terdeteksi' : 'Tidak'}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[11px] font-semibold text-slate-600">
                Perubahan Tampilan Susu
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {clinical.milkVisibility > 0 ? 'Terdeteksi' : 'Tidak'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-bold text-slate-700">
              Skor Kuartir Maks (FL / FR / RL / RR)
            </p>
            <div className="mt-2 grid grid-cols-4 gap-2 text-center">
              {(['FL', 'FR', 'RL', 'RR'] as const).map((q) => {
                const val = clinical.quarterMax[q];
                const pct = Math.max(8, Math.min(100, Math.round((val / 400) * 100)));
                const elevated = val >= 295;
                return (
                  <div key={q} className="space-y-1">
                    <div className="mx-auto flex h-16 w-7 items-end overflow-hidden rounded-lg bg-slate-200">
                      <div
                        className={`w-full rounded-t-lg ${elevated ? 'bg-rose-600' : 'bg-teal-600'}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-extrabold text-slate-900">{val}</p>
                    <p className="text-[10px] font-semibold text-slate-500">{q}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-600">Konduktivitas (EC)</p>
              <p className="text-lg font-extrabold text-slate-900">
                {cow.latestReading.ecMsCm.toFixed(2)}{' '}
                <span className="text-xs font-medium text-slate-600">mS/cm</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-600">Suhu susu</p>
              <p className="text-lg font-extrabold text-slate-900">
                {cow.latestReading.tempC.toFixed(1)}{' '}
                <span className="text-xs font-medium text-slate-600">°C</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-600">Produksi susu</p>
              <p className="text-lg font-extrabold text-slate-900">
                {cow.latestReading.yieldL.toFixed(1)}{' '}
                <span className="text-xs font-medium text-slate-600">L</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-600">pH susu</p>
              <p className="text-lg font-extrabold text-slate-900">
                {cow.latestReading.ph.toFixed(2)}
              </p>
            </div>
          </div>

          {cow.milkMeta &&
            (cow.milkMeta.scc !== undefined || cow.milkMeta.clotting !== undefined) && (
              <div className="grid grid-cols-2 gap-2.5">
                {cow.milkMeta.scc !== undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-600">
                      Sel Somatik (SCC)
                    </p>
                    <p className="text-sm font-extrabold text-slate-900">
                      {cow.milkMeta.scc}
                    </p>
                  </div>
                )}
                {cow.milkMeta.clotting !== undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-600">
                      Penggumpalan Susu
                    </p>
                    <p className="text-sm font-extrabold text-slate-900">
                      {cow.milkMeta.clotting > 0 ? 'Ya' : 'Tidak'}
                    </p>
                  </div>
                )}
              </div>
            )}
        </>
      )}

      {/* Mengapa? — maks 3 bar kualitatif TANPA angka mentah */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-extrabold text-slate-900">Tanda yang Perlu Diperhatikan</h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Penjelasan singkat penyebab sapi ini muncul di daftar cek.
        </p>
        <ul className="mt-3 space-y-3">
          {reasons.map((factor) => (
            <li key={factor.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
                <span>{factor.label}</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${
                    status === 'Tidak perlu tindakan'
                      ? 'bg-emerald-600'
                      : status === 'Perlu cek CMT segera'
                        ? 'bg-rose-700'
                        : 'bg-amber-600'
                  }`}
                  style={{ width: `${factor.relativeWidth}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-600">{factor.note}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Tren 7 hari SVG chart (only for milk sensor records) */}
      {!clinical && (
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">Tren 7 hari</h3>
          <span className="text-[11px] font-semibold text-emerald-900">
            Pita hijau: normal ({meta.normalMin}–{meta.normalMax})
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Pilih ukuran tren">
          {(Object.keys(METRIC_META) as TrendMetricKey[]).map((key) => {
            const active = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                }`}
              >
                {METRIC_META[key].buttonLabel}
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
          <p className="mb-1 px-1 text-[11px] font-semibold text-slate-700">
            {meta.title} ({meta.unit})
          </p>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Grafik tren 7 hari ${meta.title}`}
          >
            {/* Normal range shaded band */}
            <rect
              x={marginLeft}
              y={bandTopY}
              width={innerW}
              height={Math.max(4, bandBottomY - bandTopY)}
              fill="#a7f3d0"
              opacity={0.55}
            />
            <line
              x1={marginLeft}
              x2={marginLeft + innerW}
              y1={bandTopY}
              y2={bandTopY}
              stroke="#059669"
              strokeDasharray="4 3"
              strokeWidth={1}
            />
            <line
              x1={marginLeft}
              x2={marginLeft + innerW}
              y1={bandBottomY}
              y2={bandBottomY}
              stroke="#059669"
              strokeDasharray="4 3"
              strokeWidth={1}
            />

            {/* Y-axis min/max labels */}
            <text
              x={marginLeft - 6}
              y={marginTop + 6}
              textAnchor="end"
              fontSize="10"
              fill="#334155"
            >
              {yMax.toFixed(metric === 'ph' ? 2 : 1)}
            </text>
            <text
              x={marginLeft - 6}
              y={marginTop + innerH}
              textAnchor="end"
              fontSize="10"
              fill="#334155"
            >
              {yMin.toFixed(metric === 'ph' ? 2 : 1)}
            </text>

            {/* Line */}
            <polyline
              fill="none"
              stroke={meta.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {/* Points & X labels */}
            {points.map((p, idx) => (
              <g key={p.date}>
                <circle
                  cx={toX(idx)}
                  cy={toY(p[metric])}
                  r={idx === points.length - 1 ? 5 : 3.5}
                  fill={meta.color}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                {(idx === 0 || idx === 3 || idx === points.length - 1) && (
                  <text
                    x={toX(idx)}
                    y={height - 6}
                    textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
                    fontSize="10"
                    fill="#334155"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      </section>
      )}

      {/* Riwayat CMT */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <History className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <span>Riwayat CMT ({cow.cmtHistory.length})</span>
        </h3>
        {cow.cmtHistory.length === 0 ? (
          <p className="mt-2 text-xs text-slate-600">
            Belum ada riwayat uji CMT tercatat untuk {cow.id}.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {cow.cmtHistory.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {new Date(item.recordedAt).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-900">
                    {item.followUp}
                  </span>
                </div>
                <p className="mt-1 font-medium">
                  FL: {item.quarters.FL} · FR: {item.quarters.FR} · RL: {item.quarters.RL} · RR:{' '}
                  {item.quarters.RR}
                </p>
                {item.note && <p className="mt-1 text-slate-600">{item.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Primary full-width CTA >= 56px */}
      <button
        type="button"
        onClick={() => onRecordCmt(cow.id)}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
      >
        <ClipboardPlus className="h-5 w-5" aria-hidden="true" />
        <span>Catat hasil CMT</span>
      </button>
    </div>
  );
}
