import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Save } from 'lucide-react';
import type {
  CowRecord,
  MilkReadingInput,
  MilkingSession,
} from '../../types/mastitis.ts';
import {
  MILK_RANGES,
  classifyRisk,
  computeRiskScore,
  validateMilkInput,
} from '../../utils/decisionEngine.ts';

interface M3DailyInputViewProps {
  cows: CowRecord[];
  activeThreshold: number;
  onSubmitReading: (
    cowId: string,
    reading: MilkReadingInput,
    meta: { date: string; session: MilkingSession }
  ) => void;
  onOpenDetail: (cowId: string) => void;
}

const PRESET_IDS = ['S01', 'S02', 'C0693', 'S04', 'S05'];

function defaultSession(): MilkingSession {
  const hour = new Date().getHours();
  return hour >= 12 ? 'Sore' : 'Pagi';
}

export function M3DailyInputView({
  cows,
  activeThreshold,
  onSubmitReading,
  onOpenDetail,
}: M3DailyInputViewProps) {
  const defaultCow = cows.find((c) => c.id === 'C0693') ?? cows[0];
  const [cowId, setCowId] = useState(defaultCow.id);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [session, setSession] = useState<MilkingSession>(() => defaultSession());
  const [tempC, setTempC] = useState(String(defaultCow.latestReading.tempC));
  const [yieldL, setYieldL] = useState(String(defaultCow.latestReading.yieldL));
  const [ecMsCm, setEcMsCm] = useState(String(defaultCow.latestReading.ecMsCm));
  const [ph, setPh] = useState(String(defaultCow.latestReading.ph));
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const selectedCow = cows.find((c) => c.id === cowId) ?? cows[0];

  const livePreview = useMemo(() => {
    const check = validateMilkInput({ tempC, yieldL, ecMsCm, ph });
    if (!check.valid || !check.parsed) return null;
    const score = computeRiskScore(check.parsed);
    const label = classifyRisk(score, activeThreshold);
    return { score, label, parsed: check.parsed };
  }, [tempC, yieldL, ecMsCm, ph, activeThreshold]);

  const applyPreset = (id: string) => {
    const found = cows.find((c) => c.id === id);
    if (!found) return;
    setCowId(found.id);
    setTempC(String(found.latestReading.tempC));
    setYieldL(String(found.latestReading.yieldL));
    setEcMsCm(String(found.latestReading.ecMsCm));
    setPh(String(found.latestReading.ph));
    setErrorBanner(null);
    setFieldErrors({});
    setSavedNotice(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateMilkInput({ tempC, yieldL, ecMsCm, ph });
    if (!res.valid || !res.parsed) {
      setErrorBanner(res.message ?? 'Lengkapi data');
      const map: Record<string, string> = {};
      for (const fe of res.fieldErrors) {
        map[fe.field] = fe.message;
      }
      setFieldErrors(map);
      setSavedNotice(null);
      return;
    }

    setErrorBanner(null);
    setFieldErrors({});
    onSubmitReading(cowId, res.parsed, { date, session });
    setSavedNotice(
      `Data pemerahan ${cowId} (${session}, ${date}) tersimpan dan status pemeriksaan diperbarui.`
    );
  };

  const previewTone =
    livePreview?.label === 'Perlu cek CMT segera'
      ? 'border-rose-300 bg-rose-50 text-rose-950'
      : livePreview?.label === 'Perlu cek CMT'
        ? 'border-amber-300 bg-amber-50 text-amber-950'
        : 'border-emerald-300 bg-emerald-50 text-emerald-950';

  return (
    <div className="space-y-5 pb-4">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Catat Hasil Pemerahan
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Pilih sapi, lalu ketik angka dari alat ukur susu. Status akan langsung muncul.
        </p>
      </div>

      {/* Quick presets */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-700">Pilih cepat ID sapi:</p>
        <div className="flex flex-wrap gap-2">
          {PRESET_IDS.filter((id) => cows.some((c) => c.id === id)).map((id) => {
            const active = cowId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`min-h-[48px] min-w-[60px] rounded-xl border-2 px-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                {id}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSave} noValidate className="space-y-4">
        {errorBanner && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-950"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-extrabold">{errorBanner}</p>
              <p className="text-xs">
                Periksa kembali nilai yang berada di luar rentang yang diizinkan.
              </p>
            </div>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="space-y-2.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-950"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <p className="font-bold">{savedNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenDetail(cowId)}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500 bg-white px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Lihat Detail &amp; Tren {cowId}</span>
            </button>
          </div>
        )}

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="space-y-1.5">
            <label htmlFor="m3-cow-id" className="block text-sm font-bold text-slate-900">
              1. Pilih Sapi
            </label>
            <select
              id="m3-cow-id"
              value={cowId}
              onChange={(e) => applyPreset(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {cows.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date & Session */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="m3-date" className="block text-xs font-bold text-slate-800">
                Tanggal
              </label>
              <input
                id="m3-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-xs font-bold text-slate-800">Sesi Pemerahan</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Pagi', 'Sore'] as MilkingSession[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSession(s)}
                    className={`min-h-[48px] rounded-xl border-2 text-xs font-bold transition ${
                      session === s
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-900'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="m3-temp" className="block text-sm font-bold text-slate-900">
              Suhu susu ({MILK_RANGES.tempC.min}–{MILK_RANGES.tempC.max} {MILK_RANGES.tempC.unit})
            </label>
            <input
              id="m3-temp"
              type="text"
              inputMode="decimal"
              value={tempC}
              onChange={(e) => setTempC(e.target.value)}
              placeholder="Contoh: 37.4"
              className={`min-h-[48px] w-full rounded-xl border-2 px-3 text-base font-semibold text-slate-900 focus:outline-none ${
                fieldErrors.tempC ? 'border-rose-500 bg-rose-50' : 'border-slate-300 focus:border-teal-700'
              }`}
            />
            <p className="text-[11px] text-slate-600">
              Terakhir: {selectedCow.latestReading.tempC.toFixed(1)} °C
            </p>
            {fieldErrors.tempC && (
              <p className="text-xs font-semibold text-rose-800">{fieldErrors.tempC}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="m3-yield" className="block text-sm font-bold text-slate-900">
              Produksi susu ({MILK_RANGES.yieldL.min}–{MILK_RANGES.yieldL.max} {MILK_RANGES.yieldL.unit})
            </label>
            <input
              id="m3-yield"
              type="text"
              inputMode="decimal"
              value={yieldL}
              onChange={(e) => setYieldL(e.target.value)}
              placeholder="Contoh: 15.2"
              className={`min-h-[48px] w-full rounded-xl border-2 px-3 text-base font-semibold text-slate-900 focus:outline-none ${
                fieldErrors.yieldL ? 'border-rose-500 bg-rose-50' : 'border-slate-300 focus:border-teal-700'
              }`}
            />
            <p className="text-[11px] text-slate-600">
              Terakhir: {selectedCow.latestReading.yieldL.toFixed(1)} L
            </p>
            {fieldErrors.yieldL && (
              <p className="text-xs font-semibold text-rose-800">{fieldErrors.yieldL}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="m3-ec" className="block text-sm font-bold text-slate-900">
              Konduktivitas / EC ({MILK_RANGES.ecMsCm.min}–{MILK_RANGES.ecMsCm.max} {MILK_RANGES.ecMsCm.unit})
            </label>
            <p className="text-[11px] text-slate-500">
              Angka dari alat ukur EC susu (biasanya sekitar 4,5–5,5).
            </p>
            <input
              id="m3-ec"
              type="text"
              inputMode="decimal"
              value={ecMsCm}
              onChange={(e) => setEcMsCm(e.target.value)}
              placeholder="Contoh: 5.38"
              className={`min-h-[48px] w-full rounded-xl border-2 px-3 text-base font-semibold text-slate-900 focus:outline-none ${
                fieldErrors.ecMsCm ? 'border-rose-500 bg-rose-50' : 'border-slate-300 focus:border-teal-700'
              }`}
            />
            <p className="text-[11px] text-slate-600">
              Terakhir: {selectedCow.latestReading.ecMsCm.toFixed(2)} mS/cm
            </p>
            {fieldErrors.ecMsCm && (
              <p className="text-xs font-semibold text-rose-800">{fieldErrors.ecMsCm}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="m3-ph" className="block text-sm font-bold text-slate-900">
              pH susu ({MILK_RANGES.ph.min}–{MILK_RANGES.ph.max})
            </label>
            <input
              id="m3-ph"
              type="text"
              inputMode="decimal"
              value={ph}
              onChange={(e) => setPh(e.target.value)}
              placeholder="Contoh: 6.75"
              className={`min-h-[48px] w-full rounded-xl border-2 px-3 text-base font-semibold text-slate-900 focus:outline-none ${
                fieldErrors.ph ? 'border-rose-500 bg-rose-50' : 'border-slate-300 focus:border-teal-700'
              }`}
            />
            <p className="text-[11px] text-slate-600">
              Terakhir: {selectedCow.latestReading.ph.toFixed(2)}
            </p>
            {fieldErrors.ph && (
              <p className="text-xs font-semibold text-rose-800">{fieldErrors.ph}</p>
            )}
          </div>
        </div>

        {/* Live screening preview */}
        {livePreview && (
          <div className={`rounded-2xl border-2 p-4 text-xs ${previewTone}`}>
            <p className="font-bold uppercase tracking-wide opacity-80">
              Perkiraan Status (Otomatis)
            </p>
            <p className="mt-1 text-lg font-extrabold">{livePreview.label}</p>
            <p className="mt-0.5 opacity-90">
              Tekan tombol di bawah untuk menyimpan catatan ini.
            </p>
          </div>
        )}

        <button
          type="submit"
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
        >
          <Save className="h-5 w-5" aria-hidden="true" />
          <span>Simpan &amp; Perbarui Status</span>
        </button>
      </form>
    </div>
  );
}
