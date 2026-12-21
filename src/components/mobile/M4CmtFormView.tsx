import { useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Zap } from 'lucide-react';
import type {
  CMTScore,
  CowRecord,
  FollowUpAction,
  QuarterKey,
  UserRole,
} from '../../types/mastitis.ts';

interface M4CmtFormViewProps {
  cow: CowRecord;
  userRole: UserRole;
  onBack: () => void;
  onSaveCmt: (
    cowId: string,
    quarters: Record<QuarterKey, CMTScore>,
    followUp: FollowUpAction,
    note: string
  ) => void;
}

const QUARTER_LABELS: { key: QuarterKey; name: string }[] = [
  { key: 'FL', name: 'Kiri Depan (FL)' },
  { key: 'FR', name: 'Kanan Depan (FR)' },
  { key: 'RL', name: 'Kiri Belakang (RL)' },
  { key: 'RR', name: 'Kanan Belakang (RR)' },
];

const CMT_SCORES: CMTScore[] = ['Neg', 'Trace', '1', '2', '3'];

const FOLLOW_UP_OPTIONS: Record<UserRole, FollowUpAction[]> = {
  petugas: ['Pantau', 'Hubungi dokter hewan'],
  dokter: ['Pantau', 'Observasi ulang besok', 'Jadwalkan pemeriksaan / terapi'],
};

function isUrgentFollowUp(option: FollowUpAction): boolean {
  return (
    option === 'Hubungi dokter hewan' ||
    option === 'Jadwalkan pemeriksaan / terapi'
  );
}

export function M4CmtFormView({
  cow,
  userRole,
  onBack,
  onSaveCmt,
}: M4CmtFormViewProps) {
  const [quarters, setQuarters] = useState<Record<QuarterKey, CMTScore>>({
    FL: 'Neg',
    FR: 'Neg',
    RL: 'Neg',
    RR: 'Neg',
  });
  const [followUp, setFollowUp] = useState<FollowUpAction>('Pantau');
  const [note, setNote] = useState('');

  const options = FOLLOW_UP_OPTIONS[userRole];
  const strongAction: FollowUpAction =
    userRole === 'dokter'
      ? 'Jadwalkan pemeriksaan / terapi'
      : 'Hubungi dokter hewan';

  const setAllNegative = () => {
    setQuarters({ FL: 'Neg', FR: 'Neg', RL: 'Neg', RR: 'Neg' });
    setFollowUp('Pantau');
  };

  const setQuarterScore = (quarter: QuarterKey, score: CMTScore) => {
    setQuarters((prev) => {
      const next = { ...prev, [quarter]: score };
      const hasStrong = Object.values(next).some((v) => v === '2' || v === '3');
      if (hasStrong) setFollowUp(strongAction);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCmt(cow.id, quarters, followUp, note.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke detail sapi"
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Catat Hasil CMT — {cow.id}
          </h2>
          <p className="text-xs text-slate-600">
            Pilih skor uji CMT untuk masing-masing dari 4 kuartir, lalu simpan.
          </p>
        </div>
      </div>

      {/* Clearly labeled shortcut / quick-fill action */}
      <div className="space-y-1.5 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-900">
          <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Aksi cepat (isi otomatis 4 kuartir)</span>
        </p>
        <button
          type="button"
          onClick={setAllNegative}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-400 bg-white px-4 text-sm font-bold text-emerald-950 shadow-sm transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Semua kuartir negatif (CMT normal)</span>
        </button>
      </div>

      {/* Plain legend */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-700">
        <strong>Arti skor CMT:</strong>{' '}
        <span className="font-semibold text-emerald-800">Neg</span> = tidak mengental ·{' '}
        <span className="font-semibold text-amber-800">Trace / 1</span> = reaksi ringan ·{' '}
        <span className="font-semibold text-rose-800">2 / 3</span> = reaksi kuat (
        {userRole === 'dokter'
          ? 'sarankan pemeriksaan / terapi'
          : 'sarankan hubungi dokter hewan'}
        )
      </div>

      {/* 4 Quarter pickers */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        {QUARTER_LABELS.map(({ key, name }) => (
          <fieldset key={key} className="space-y-2">
            <legend className="text-sm font-bold text-slate-900">{name}</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {CMT_SCORES.map((score) => {
                const selected = quarters[key] === score;
                const activeStyle =
                  score === 'Neg'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : score === 'Trace' || score === '1'
                      ? 'border-amber-700 bg-amber-700 text-white'
                      : 'border-rose-700 bg-rose-700 text-white';
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setQuarterScore(key, score)}
                    aria-pressed={selected}
                    className={`min-h-[48px] rounded-xl border-2 text-xs font-extrabold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      selected
                        ? activeStyle
                        : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {/* Role-aware Tindak lanjut */}
      <fieldset className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
        <legend className="text-sm font-extrabold text-slate-900">
          Tindak lanjut ({userRole === 'dokter' ? 'Keputusan Dokter Hewan' : 'Rekomendasi Petugas'})
        </legend>
        <div
          className={`grid grid-cols-1 gap-2 ${
            options.length === 2 ? 'sm:grid-cols-2' : ''
          }`}
        >
          {options.map((option) => {
            const active = followUp === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFollowUp(option)}
                aria-pressed={active}
                className={`min-h-[48px] rounded-xl border-2 px-3 text-left text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-teal-700 sm:text-center ${
                  active
                    ? isUrgentFollowUp(option)
                      ? 'border-rose-700 bg-rose-700 text-white'
                      : 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Catatan opsional */}
      <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4">
        <label htmlFor="m4-note" className="block text-sm font-bold text-slate-900">
          Catatan (opsional)
        </label>
        <textarea
          id="m4-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            userRole === 'dokter'
              ? 'Contoh: Ulangi CMT besok pagi, pisahkan pemerahan bila perlu.'
              : 'Contoh: Pemeriksaan pagi bersama petugas kandang.'
          }
          className="w-full rounded-xl border-2 border-slate-300 p-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
        />
      </div>

      {/* Full-width save CTA >= 56px */}
      <button
        type="submit"
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
      >
        <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
        <span>Simpan Hasil CMT</span>
      </button>
    </form>
  );
}
