import { ArrowRight, CheckCircle2, ClipboardCheck, AlertTriangle } from 'lucide-react';
import type { CowRecord, RiskActionLabel } from '../../types/mastitis.ts';
import { classifyRisk, formatDecimalID } from '../../utils/decisionEngine.ts';

interface M1TodayViewProps {
  cows: CowRecord[];
  activeThreshold: number;
  onSelectCow: (cowId: string) => void;
  onGoInput: () => void;
}

function getBadgeClass(label: RiskActionLabel): string {
  if (label === 'Perlu cek CMT segera') {
    return 'bg-rose-100 text-rose-900 border-rose-300';
  }
  if (label === 'Perlu cek CMT') {
    return 'bg-amber-100 text-amber-950 border-amber-300';
  }
  return 'bg-emerald-100 text-emerald-900 border-emerald-300';
}

export function M1TodayView({
  cows,
  activeThreshold,
  onSelectCow,
  onGoInput,
}: M1TodayViewProps) {
  const enriched = cows.map((cow) => ({
    cow,
    label: classifyRisk(cow.riskScore, activeThreshold),
  }));

  // Beranda M1 hanya menampilkan sapi yang PERLU DICEK (bukan Tidak perlu tindakan)
  const needCheck = enriched
    .filter((item) => !item.cow.checkedToday && item.label !== 'Tidak perlu tindakan')
    .sort((a, b) => b.cow.riskScore - a.cow.riskScore);

  const alreadyChecked = enriched
    .filter((item) => item.cow.checkedToday)
    .sort((a, b) => b.cow.riskScore - a.cow.riskScore);

  const immediateCount = needCheck.filter((i) => i.label === 'Perlu cek CMT segera').length;
  const moderateCount = needCheck.filter((i) => i.label === 'Perlu cek CMT').length;
  const hiddenNormalCount = enriched.filter(
    (item) => !item.cow.checkedToday && item.label === 'Tidak perlu tindakan'
  ).length;

  return (
    <div className="space-y-5 pb-4">
      {/* Screen heading */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
            M1 · Hari Ini
          </p>
          <h2 className="text-xl font-extrabold text-slate-900">Antrean Cek Kandang</h2>
          <p className="text-xs text-slate-600">
            Ambang aktif: <strong>{formatDecimalID(activeThreshold, 3)}</strong>
          </p>
        </div>
        <span className="rounded-xl border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
          21 Des 2026
        </span>
      </div>

      {/* Ringkasan jumlah */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center">
          <p className="text-2xl font-extrabold text-rose-800">{immediateCount}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-rose-950">
            Cek CMT segera
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-center">
          <p className="text-2xl font-extrabold text-amber-900">{moderateCount}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-amber-950">
            Perlu cek CMT
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center">
          <p className="text-2xl font-extrabold text-emerald-900">{alreadyChecked.length}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-emerald-950">
            Sudah dicek
          </p>
        </div>
      </div>

      {/* PERLU DICEK list */}
      <section aria-labelledby="perlu-dicek-heading" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3
            id="perlu-dicek-heading"
            className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-slate-900"
          >
            <AlertTriangle className="h-4 w-4 text-rose-700" aria-hidden="true" />
            <span>PERLU DICEK ({needCheck.length})</span>
          </h3>
          <span className="text-[11px] font-medium text-slate-600">Urut risiko tertinggi</span>
        </div>

        {needCheck.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <p className="font-bold">Tidak perlu tindakan saat ini</p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-900">
              Tidak ada sapi yang melewati ambang peringatan aktif. Pantau tab Kawanan atau tambah
              input pemerahan baru.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {needCheck.map(({ cow, label }) => (
              <li key={cow.id}>
                <button
                  type="button"
                  onClick={() => onSelectCow(cow.id)}
                  className="flex min-h-[76px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:border-teal-600 hover:bg-teal-50/30 focus-visible:outline-2 focus-visible:outline-teal-700"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">{cow.id}</span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${getBadgeClass(
                          label
                        )}`}
                      >
                        {label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      {cow.group} · EC {cow.latestReading.ecMsCm.toFixed(2)} mS/cm · Suhu{' '}
                      {cow.latestReading.tempC.toFixed(1)}°C · {cow.latestReading.yieldL.toFixed(1)} L
                    </p>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-slate-600" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {hiddenNormalCount > 0 && (
          <p className="rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-700">
            {hiddenNormalCount} sapi dengan status <strong>Tidak perlu tindakan</strong> disembunyikan
            dari beranda agar antrean tetap fokus. Lihat seluruh sapi di tab <strong>Kawanan</strong>.
          </p>
        )}
      </section>

      {/* SUDAH DICEK list */}
      <section aria-labelledby="sudah-dicek-heading" className="space-y-2.5">
        <h3
          id="sudah-dicek-heading"
          className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-slate-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>SUDAH DICEK ({alreadyChecked.length})</span>
        </h3>

        {alreadyChecked.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            Belum ada hasil CMT yang dicatat hari ini.
          </p>
        ) : (
          <ul className="space-y-2">
            {alreadyChecked.map(({ cow }) => {
              const latestCmt = cow.cmtHistory[0];
              return (
                <li key={cow.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCow(cow.id)}
                    className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-left transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-slate-900">{cow.id}</span>
                        <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                          {latestCmt ? latestCmt.followUp : 'Selesai CMT'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-700">
                        {latestCmt
                          ? `Kuartir: FL ${latestCmt.quarters.FL} · FR ${latestCmt.quarters.FR} · RL ${latestCmt.quarters.RL} · RR ${latestCmt.quarters.RR}`
                          : 'Hasil CMT sudah tersimpan.'}
                      </p>
                    </div>
                    <ClipboardCheck className="h-5 w-5 shrink-0 text-emerald-800" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Primary full-width CTA >= 56px */}
      <button
        type="button"
        onClick={onGoInput}
        className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
      >
        + Tambah Input Pemerahan Harian
      </button>
    </div>
  );
}
