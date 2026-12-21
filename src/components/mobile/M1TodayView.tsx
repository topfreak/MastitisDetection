import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
} from 'lucide-react';
import type { CowRecord, RiskActionLabel } from '../../types/mastitis.ts';
import { classifyRisk } from '../../utils/decisionEngine.ts';

interface M1TodayViewProps {
  cows: CowRecord[];
  activeThreshold: number;
  onSelectCow: (cowId: string) => void;
  onGoInput: () => void;
}

const INITIAL_VISIBLE = 20;

function getBadgeClass(label: RiskActionLabel): string {
  if (label === 'Perlu cek CMT segera') {
    return 'bg-rose-100 text-rose-900 border-rose-300';
  }
  if (label === 'Perlu cek CMT') {
    return 'bg-amber-100 text-amber-950 border-amber-300';
  }
  return 'bg-emerald-100 text-emerald-900 border-emerald-300';
}

function getPlainHint(cow: CowRecord, label: RiskActionLabel): string {
  if (cow.clinicalMeta) {
    const flags: string[] = [];
    if (cow.clinicalMeta.milkVisibility > 0) flags.push('tampilan susu berubah');
    if (cow.clinicalMeta.pain > 0) flags.push('tanda nyeri');
    if (cow.clinicalMeta.hardness > 0) flags.push('ambing mengeras');
    if (flags.length > 0) return `Perlu diperhatikan: ${flags.join(', ')}.`;
  }
  if (label === 'Perlu cek CMT segera') {
    return 'Ketuk untuk lihat alasan & catat hasil cek CMT.';
  }
  return 'Ketuk untuk cek riwayat dan lakukan pemantauan.';
}

export function M1TodayView({
  cows,
  activeThreshold,
  onSelectCow,
  onGoInput,
}: M1TodayViewProps) {
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE);

  const enriched = cows.map((cow) => ({
    cow,
    label: classifyRisk(cow.riskScore, activeThreshold),
  }));

  // Beranda hanya menampilkan sapi yang PERLU DICEK agar fokus di kandang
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

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const shownQueue = needCheck.slice(0, visibleLimit);

  return (
    <div className="space-y-5 pb-4">
      {/* Screen heading */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Cek Kandang Hari Ini
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Sapi paling atas adalah yang paling dulu perlu dicek.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
          {todayLabel}
        </span>
      </div>

      {/* Simple 3-step visual workflow for field workers */}
      <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-teal-900">
          Cara Kerja Singkat (3 Langkah)
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
            <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
              1
            </span>
            <p className="mt-1.5 text-[11px] font-bold leading-tight text-slate-900">
              Pilih sapi di bawah
            </p>
          </div>
          <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
            <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
              2
            </span>
            <p className="mt-1.5 text-[11px] font-bold leading-tight text-slate-900">
              Lakukan cek CMT
            </p>
          </div>
          <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
            <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
              3
            </span>
            <p className="mt-1.5 text-[11px] font-bold leading-tight text-slate-900">
              Simpan hasilnya
            </p>
          </div>
        </div>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-center">
          <p className="text-2xl font-extrabold text-rose-800">{immediateCount}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-rose-950">
            Cek Segera
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-center">
          <p className="text-2xl font-extrabold text-amber-900">{moderateCount}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-amber-950">
            Perlu Dicek
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-center">
          <p className="text-2xl font-extrabold text-emerald-900">{alreadyChecked.length}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-tight text-emerald-950">
            Sudah Dicek
          </p>
        </div>
      </div>

      {/* Primary action right up front for easy thumb access */}
      <button
        type="button"
        onClick={onGoInput}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
      >
        <Droplets className="h-5 w-5" aria-hidden="true" />
        <span>Catat Hasil Pemerahan Baru</span>
      </button>

      {/* PERLU DICEK list */}
      <section aria-labelledby="perlu-dicek-heading" className="space-y-3">
        <h3
          id="perlu-dicek-heading"
          className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"
        >
          <AlertTriangle className="h-4 w-4 text-rose-700" aria-hidden="true" />
          <span>Daftar Sapi Perlu Dicek ({needCheck.length})</span>
        </h3>

        {needCheck.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-sm text-emerald-950">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
            <p className="mt-2 font-extrabold">Semua sudah aman sementara</p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-900">
              Tidak perlu tindakan saat ini. Anda bisa mencatat pemerahan baru atau membuka tab{' '}
              <strong>Kawanan</strong> untuk melihat seluruh sapi.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {shownQueue.map(({ cow, label }) => {
              const isUrgent = label === 'Perlu cek CMT segera';
              return (
                <li key={cow.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCow(cow.id)}
                    className={`flex min-h-[82px] w-full items-center justify-between gap-3 rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition hover:border-teal-600 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      isUrgent ? 'border-rose-200' : 'border-amber-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-extrabold text-slate-900">{cow.id}</span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getBadgeClass(
                            label
                          )}`}
                        >
                          {label}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-600">{cow.group}</p>
                      <p className="text-xs text-slate-700">{getPlainHint(cow, label)}</p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {needCheck.length > visibleLimit && (
          <button
            type="button"
            onClick={() => setVisibleLimit((v) => v + 20)}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Tampilkan 20 sapi berikutnya ({needCheck.length - visibleLimit} lagi)
          </button>
        )}

        {hiddenNormalCount > 0 && (
          <p className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            <strong>{hiddenNormalCount} sapi</strong> berstatus{' '}
            <strong>Tidak perlu tindakan</strong> disembunyikan agar layar tetap rapi. Semua sapi
            tetap bisa dilihat di menu <strong>Kawanan</strong>.
          </p>
        )}
      </section>

      {/* SUDAH DICEK list */}
      <section aria-labelledby="sudah-dicek-heading" className="space-y-2.5">
        <h3
          id="sudah-dicek-heading"
          className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>Sudah Dicek Hari Ini ({alreadyChecked.length})</span>
        </h3>

        {alreadyChecked.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-500">
            Belum ada hasil cek CMT yang disimpan hari ini.
          </p>
        ) : (
          <ul className="space-y-2">
            {alreadyChecked.slice(0, 15).map(({ cow }) => {
              const latestCmt = cow.cmtHistory[0];
              return (
                <li key={cow.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCow(cow.id)}
                    className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-slate-900">{cow.id}</span>
                        <span className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                          {latestCmt ? latestCmt.followUp : 'Selesai CMT'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-700">
                        {latestCmt
                          ? `Kiri Depan: ${latestCmt.quarters.FL} · Kanan Depan: ${latestCmt.quarters.FR}`
                          : 'Hasil cek CMT sudah tersimpan.'}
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
    </div>
  );
}
