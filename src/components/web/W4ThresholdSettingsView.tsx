import { useState } from 'react';
import { CheckCircle2, History, Save, SlidersHorizontal, TrendingDown } from 'lucide-react';
import type { AppSettings, AuditLogEntry, AuthUser } from '../../types/mastitis.ts';
import { V4_THRESHOLD_PRESETS } from '../../data/seedData.ts';
import {
  buildCostCurve,
  computeBayesThreshold,
  formatDecimalID,
  formatRupiah,
  simulate30DayCost,
} from '../../utils/decisionEngine.ts';

interface W4ThresholdSettingsViewProps {
  currentUser?: AuthUser;
  settings: AppSettings;
  auditLog: AuditLogEntry[];
  onSaveSettings: (next: AppSettings, note: string) => void;
}

function markerPercent(threshold: number): number {
  return ((Math.max(0.01, Math.min(0.9, threshold)) - 0.01) / (0.9 - 0.01)) * 100;
}

export function W4ThresholdSettingsView({
  currentUser,
  settings,
  auditLog,
  onSaveSettings,
}: W4ThresholdSettingsViewProps) {
  const [costFN, setCostFN] = useState(settings.costFN);
  const [costFP, setCostFP] = useState(settings.costFP);
  const [draftThreshold, setDraftThreshold] = useState(settings.activeThreshold);
  const [changedBy, setChangedBy] = useState(
    currentUser ? `${currentUser.name} (${currentUser.roleLabel})` : settings.changedBy
  );
  const [selectedPresetNote, setSelectedPresetNote] = useState('Penyesuaian manual ambang risiko.');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const safeCFN = Math.max(0, Number.isFinite(costFN) ? costFN : 0);
  const safeCFP = Math.max(0, Number.isFinite(costFP) ? costFP : 0);
  const dynamicBayes = computeBayesThreshold(safeCFN, safeCFP);

  const simDefault = simulate30DayCost(0.5, safeCFN, safeCFP);
  const simActive = simulate30DayCost(draftThreshold, safeCFN, safeCFP);
  const costCurve = buildCostCurve(safeCFN, safeCFP, 45);
  const maxCurveCost = Math.max(1, ...costCurve.map((p) => p.totalCost));
  const curveW = 360;
  const curveH = 140;
  const cLeft = 48;
  const cRight = 14;
  const cTop = 14;
  const cBottom = 24;
  const cInnerW = curveW - cLeft - cRight;
  const cInnerH = curveH - cTop - cBottom;
  const cx = (t: number) => cLeft + ((Math.max(0.01, Math.min(0.9, t)) - 0.01) / (0.9 - 0.01)) * cInnerW;
  const cy = (cost: number) => cTop + ((maxCurveCost - cost) / maxCurveCost) * cInnerH;
  const curvePolyline = costCurve.map((p) => `${cx(p.threshold)},${cy(p.totalCost)}`).join(' ');
  const costDelta = simDefault.totalCost - simActive.totalCost;
  const maxBarCost = Math.max(1, simDefault.totalCost, simActive.totalCost);

  const handleApplyPreset = (threshold: number, label: string) => {
    setDraftThreshold(threshold);
    setSelectedPresetNote(`Praset dipilih: ${label}`);
    setSavedMsg(null);
  };

  const handleSave = () => {
    const actor = changedBy.trim() || 'Tim Klinik — Kelompok 3';
    onSaveSettings(
      {
        costFN: safeCFN,
        costFP: safeCFP,
        activeThreshold: Number(draftThreshold.toFixed(3)),
        changedBy: actor,
      },
      selectedPresetNote
    );
    setSavedMsg(
      `Perubahan disimpan: ambang ${formatDecimalID(draftThreshold, 3)} (C_FN ${formatRupiah(
        safeCFN
      )}, C_FP ${formatRupiah(safeCFP)}) dicatat ke Audit Log.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
            Pengaturan Ambang dan Biaya
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Kalibrasi Ambang Peringatan &amp; Proyeksi 30 Hari
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Rumus estimasi biaya: <strong>C_FN × FN + C_FP × FP</strong> pada proyeksi 600
            sapi-hari (prevalensi ~8%, 48 kejadian yang memerlukan pemeriksaan dokter hewan).
          </p>
        </div>
      </div>

      {currentUser?.role === 'petugas' && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          Anda masuk sebagai <strong>Petugas Kandang</strong>. Penyesuaian ambang dan biaya
          disarankan dikoordinasikan dengan <strong>Dokter Hewan</strong> sebelum disimpan.
        </div>
      )}

      {savedMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Cost & threshold controls */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-teal-800" aria-hidden="true" />
            <h3 className="text-base font-extrabold text-slate-900">Parameter Biaya &amp; Ambang</h3>
          </div>

          {/* C_FN & C_FP inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="w4-cfn" className="block text-xs font-bold text-slate-800">
                Biaya kasus terlewat (C_FN, Rp)
              </label>
              <input
                id="w4-cfn"
                type="number"
                min={0}
                step={10000}
                value={costFN}
                onChange={(e) => {
                  setCostFN(Number(e.target.value));
                  setSavedMsg(null);
                }}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-base font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <p className="text-[11px] text-slate-600">Default v4: Rp500.000</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="w4-cfp" className="block text-xs font-bold text-slate-800">
                Biaya cek CMT berlebih (C_FP, Rp)
              </label>
              <input
                id="w4-cfp"
                type="number"
                min={0}
                step={5000}
                value={costFP}
                onChange={(e) => {
                  setCostFP(Number(e.target.value));
                  setSavedMsg(null);
                }}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-base font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <p className="text-[11px] text-slate-600">Default v4: Rp50.000</p>
            </div>
          </div>

          {/* Preset buttons v4 */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800">Praset Ambang v4:</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {V4_THRESHOLD_PRESETS.map((preset) => {
                const isSelected = Math.abs(draftThreshold - preset.threshold) < 0.001;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.threshold, preset.label)}
                    className={`min-h-[52px] rounded-xl border-2 px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400'
                    }`}
                  >
                    <p className="text-sm font-extrabold">{preset.label}</p>
                    <p className="text-[11px] text-slate-600">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slider 0.01–0.90 with markers 0.091 and 0.50 */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="w4-slider" className="text-sm font-extrabold text-slate-900">
                Ambang aktif
              </label>
              <span className="rounded-lg bg-teal-700 px-3 py-1 text-base font-extrabold text-white">
                {formatDecimalID(draftThreshold, 3)}
              </span>
            </div>

            <div className="relative pt-2 pb-7">
              <input
                id="w4-slider"
                type="range"
                min={0.01}
                max={0.9}
                step={0.001}
                value={draftThreshold}
                onChange={(e) => {
                  setDraftThreshold(Number(e.target.value));
                  setSelectedPresetNote('Penyesuaian manual via slider.');
                  setSavedMsg(null);
                }}
                className="threshold-slider w-full"
              />

              {/* Marker 0.091 */}
              <div
                className="pointer-events-none absolute top-6 -translate-x-1/2 text-center"
                style={{ left: `${markerPercent(0.091)}%` }}
              >
                <div className="mx-auto h-3 w-0.5 bg-teal-700" />
                <span className="whitespace-nowrap rounded bg-teal-100 px-1 py-0.5 text-[10px] font-bold text-teal-900">
                  0.091
                </span>
              </div>

              {/* Marker 0.50 */}
              <div
                className="pointer-events-none absolute top-6 -translate-x-1/2 text-center"
                style={{ left: `${markerPercent(0.5)}%` }}
              >
                <div className="mx-auto h-3 w-0.5 bg-slate-700" />
                <span className="whitespace-nowrap rounded bg-slate-200 px-1 py-0.5 text-[10px] font-bold text-slate-900">
                  0.50
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <span>Rentang: 0,010 – 0,900</span>
              <span>
                Ambang Bayes dari biaya saat ini:{' '}
                <strong className="text-teal-900">{formatDecimalID(dynamicBayes, 3)}</strong>
              </span>
            </div>
          </div>

          {/* Diubah oleh + save */}
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <label htmlFor="w4-actor" className="block text-xs font-bold text-slate-800">
                Diubah oleh
              </label>
              <input
                id="w4-actor"
                type="text"
                value={changedBy}
                onChange={(e) => setChangedBy(e.target.value)}
                placeholder="Nama petugas / dokter hewan"
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Simpan dan catat perubahan</span>
            </button>
          </div>
        </section>

        {/* Right: Reactive 30-day simulation */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-teal-800" aria-hidden="true" />
              <h3 className="text-base font-extrabold text-slate-900">
                Proyeksi 30 Hari (0,50 vs Aktif)
              </h3>
            </div>
          </div>

          {/* Savings highlight */}
          <div
            className={`rounded-2xl border-2 p-4 ${
              costDelta >= 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wide">
              {costDelta >= 0
                ? 'Estimasi Penghematan vs Ambang 0,50'
                : 'Selisih Biaya vs Ambang 0,50 (Lebih Tinggi)'}
            </p>
            <p className="mt-1 text-3xl font-extrabold">
              {costDelta >= 0 ? formatRupiah(costDelta) : `+${formatRupiah(Math.abs(costDelta))}`}
            </p>
            <p className="mt-1 text-xs">
              Ambang aktif {formatDecimalID(draftThreshold, 3)} dibandingkan ambang baku 0,500 pada
              rasio biaya C_FN:C_FP saat ini.
            </p>
          </div>

          {/* SVG Cost Curve across 0.01 - 0.90 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-1.5 text-xs font-bold text-slate-800">
              Kurva Biaya 30 Hari terhadap Ambang (0,01 – 0,90)
            </p>
            <svg
              viewBox={`0 0 ${curveW} ${curveH}`}
              className="h-auto w-full"
              role="img"
              aria-label="Kurva biaya 30 hari terhadap perubahan ambang"
            >
              {/* Grid lines */}
              <line x1={cLeft} x2={curveW - cRight} y1={cTop} y2={cTop} stroke="#e2e8f0" strokeWidth={1} />
              <line x1={cLeft} x2={curveW - cRight} y1={cTop + cInnerH / 2} y2={cTop + cInnerH / 2} stroke="#e2e8f0" strokeWidth={1} />
              <line x1={cLeft} x2={curveW - cRight} y1={cTop + cInnerH} y2={cTop + cInnerH} stroke="#94a3b8" strokeWidth={1} />

              {/* Reference vertical lines: 0.091 and 0.50 */}
              <line x1={cx(0.091)} x2={cx(0.091)} y1={cTop} y2={cTop + cInnerH} stroke="#0f766e" strokeDasharray="3 3" strokeWidth={1} />
              <line x1={cx(0.5)} x2={cx(0.5)} y1={cTop} y2={cTop + cInnerH} stroke="#475569" strokeDasharray="3 3" strokeWidth={1} />

              {/* Cost curve polyline */}
              <polyline
                fill="none"
                stroke="#0f766e"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={curvePolyline}
              />

              {/* Active point */}
              <circle
                cx={cx(draftThreshold)}
                cy={cy(simActive.totalCost)}
                r={5.5}
                fill="#0f766e"
                stroke="#ffffff"
                strokeWidth={2}
              />

              {/* Default 0.50 point */}
              <circle
                cx={cx(0.5)}
                cy={cy(simDefault.totalCost)}
                r={4}
                fill="#475569"
                stroke="#ffffff"
                strokeWidth={1.5}
              />

              {/* Labels */}
              <text x={cLeft - 4} y={cTop + 5} textAnchor="end" fontSize="9" fill="#475569">
                {(maxCurveCost / 1_000_000).toFixed(1)}jt
              </text>
              <text x={cLeft - 4} y={cTop + cInnerH} textAnchor="end" fontSize="9" fill="#475569">
                0
              </text>
              <text x={cx(0.091)} y={curveH - 6} textAnchor="middle" fontSize="9" fontWeight="bold" fill="#0f766e">
                0,091
              </text>
              <text x={cx(0.5)} y={curveH - 6} textAnchor="middle" fontSize="9" fontWeight="bold" fill="#475569">
                0,50
              </text>
              <text x={curveW - cRight} y={curveH - 6} textAnchor="end" fontSize="9" fill="#64748b">
                0,90
              </text>
            </svg>
          </div>

          {/* SVG bar chart comparison */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-3 text-xs font-bold text-slate-800">
              Perbandingan Total Biaya 30 Hari (C_FN × FN + C_FP × FP)
            </p>
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Default 0,500</span>
                  <span>{formatRupiah(simDefault.totalCost)}</span>
                </div>
                <div className="h-6 w-full overflow-hidden rounded-lg bg-slate-200">
                  <div
                    className="h-full rounded-lg bg-slate-600 transition-all duration-200"
                    style={{ width: `${(simDefault.totalCost / maxBarCost) * 100}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-teal-950">
                  <span>Aktif ({formatDecimalID(draftThreshold, 3)})</span>
                  <span>{formatRupiah(simActive.totalCost)}</span>
                </div>
                <div className="h-6 w-full overflow-hidden rounded-lg bg-slate-200">
                  <div
                    className="h-full rounded-lg bg-teal-700 transition-all duration-200"
                    style={{ width: `${(simActive.totalCost / maxBarCost) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Comparison table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-2 font-bold">Metrik (30 Hari)</th>
                  <th className="py-2 px-2 text-right font-bold">Ambang 0,50</th>
                  <th className="py-2 pl-2 text-right font-bold text-teal-900">
                    Aktif ({formatDecimalID(draftThreshold, 3)})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-900">
                <tr>
                  <td className="py-2 pr-2 font-medium">Kejadian terlewat (FN)</td>
                  <td className="py-2 px-2 text-right font-bold">{simDefault.fn}</td>
                  <td className="py-2 pl-2 text-right font-bold text-teal-900">{simActive.fn}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-medium">Cek CMT tambahan (FP)</td>
                  <td className="py-2 px-2 text-right font-bold">{simDefault.fp}</td>
                  <td className="py-2 pl-2 text-right font-bold text-teal-900">{simActive.fp}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-medium">Beban uji CMT (TP + FP)</td>
                  <td className="py-2 px-2 text-right font-bold">{simDefault.checkLoad}</td>
                  <td className="py-2 pl-2 text-right font-bold text-teal-900">
                    {simActive.checkLoad}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-medium">Recall (Kepekaan)</td>
                  <td className="py-2 px-2 text-right font-bold">
                    {(simDefault.recall * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 pl-2 text-right font-bold text-teal-900">
                    {(simActive.recall * 100).toFixed(1)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-medium">Biaya per 100 sapi-hari</td>
                  <td className="py-2 px-2 text-right font-bold">
                    {formatRupiah(simDefault.costPer100)}
                  </td>
                  <td className="py-2 pl-2 text-right font-bold text-teal-900">
                    {formatRupiah(simActive.costPer100)}
                  </td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="py-2.5 pr-2 font-extrabold">Total Biaya Simulasi</td>
                  <td className="py-2.5 px-2 text-right font-extrabold">
                    {formatRupiah(simDefault.totalCost)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-extrabold text-teal-900">
                    {formatRupiah(simActive.totalCost)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600">
            Catatan: Skenario simulasi di atas menggunakan kurva terkalibrasi ilustratif untuk
            membantu diskusi pemilihan ambang antara petugas kandang dan dokter hewan.
          </p>
        </section>
      </div>

      {/* Audit Log table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <h3 className="text-base font-extrabold text-slate-900">
            Audit Log Perubahan Ambang ({auditLog.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">Diubah oleh</th>
                <th className="px-3 py-2.5 font-bold">Ambang (Lama → Baru)</th>
                <th className="px-3 py-2.5 font-bold">C_FN</th>
                <th className="px-3 py-2.5 font-bold">C_FP</th>
                <th className="px-3 py-2.5 font-bold">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {auditLog.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                    {new Date(entry.timestamp).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{entry.changedBy}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-bold">
                    {formatDecimalID(entry.previousThreshold, 3)} →{' '}
                    <span className="text-teal-800">
                      {formatDecimalID(entry.newThreshold, 3)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{formatRupiah(entry.costFN)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{formatRupiah(entry.costFP)}</td>
                  <td className="px-3 py-2.5 text-slate-700">{entry.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
