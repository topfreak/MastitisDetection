import { useState } from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import type { CMTRecord, CowRecord, MilkReading } from '../../types/mastitis.ts';
import { classifyRisk } from '../../utils/decisionEngine.ts';

interface HerdViewProps {
  cows: CowRecord[];
  activeThreshold: number;
  onSelectCow: (cowId: string) => void;
  onAddCow: (payload: { id: string; name: string; group: string; lactationStage: string }) => string | null;
}

export function MobileHerdView({
  cows,
  activeThreshold,
  onSelectCow,
  onAddCow,
}: HerdViewProps) {
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [adding, setAdding] = useState(false);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState('Kandang A');
  const [newStage, setNewStage] = useState('Awal');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = cows
    .filter(
      (c) =>
        c.id.toLowerCase().includes(query.toLowerCase()) ||
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        c.group.toLowerCase().includes(query.toLowerCase())
    )
    .sort((a, b) => b.riskScore - a.riskScore);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddCow({
      id: newId.trim().toUpperCase(),
      name: newName.trim(),
      group: newGroup.trim() || 'Kandang A',
      lactationStage: newStage,
    });
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setNewId('');
    setNewName('');
    setAdding(false);
  };

  return (
    <div className="space-y-4 pb-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Kawanan</p>
          <h2 className="text-xl font-extrabold text-slate-900">Semua Sapi ({cows.length})</h2>
          <p className="text-xs text-slate-600">
            Termasuk sapi berstatus <strong>Tidak perlu tindakan</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdding((v) => !v);
            setFormError(null);
          }}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-teal-700 bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
        >
          {adding ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          <span>{adding ? 'Tutup' : 'Tambah'}</span>
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleRegister}
          className="space-y-3 rounded-2xl border-2 border-teal-200 bg-teal-50/70 p-3.5"
        >
          <p className="text-sm font-extrabold text-teal-950">Daftarkan Sapi Baru</p>
          {formError && (
            <p className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-900">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="ID (mis. C0701)"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-bold text-slate-900"
            />
            <input
              type="text"
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              placeholder="Kandang"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
            />
          </div>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Keterangan singkat (mis. Laktasi 2)"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
          />
          <select
            value={newStage}
            onChange={(e) => setNewStage(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900"
          >
            <option value="Awal">Laktasi Awal</option>
            <option value="Puncak">Laktasi Puncak</option>
            <option value="Pertengahan">Laktasi Pertengahan</option>
            <option value="Akhir">Laktasi Akhir</option>
          </select>
          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800"
          >
            Simpan Sapi Baru
          </button>
        </form>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-3.5 h-5 w-5 text-slate-500" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleLimit(25);
          }}
          placeholder="Cari ID atau kandang..."
          aria-label="Cari sapi"
          className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
        />
      </div>

      <ul className="space-y-2.5">
        {filtered.slice(0, visibleLimit).map((cow) => {
          const label = classifyRisk(cow.riskScore, activeThreshold);
          const isClinical = Boolean(cow.clinicalMeta);
          const badgeClass =
            label === 'Perlu cek CMT segera'
              ? 'border-rose-300 bg-rose-100 text-rose-900'
              : label === 'Perlu cek CMT'
                ? 'border-amber-300 bg-amber-100 text-amber-950'
                : 'border-emerald-300 bg-emerald-100 text-emerald-900';

          return (
            <li key={cow.id}>
              <button
                type="button"
                onClick={() => onSelectCow(cow.id)}
                className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-teal-600 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-slate-900">{cow.id}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                    >
                      {label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {isClinical && cow.clinicalMeta
                      ? `${cow.group} · ${cow.clinicalMeta.breed}`
                      : `${cow.group} · Produksi ${cow.latestReading.yieldL.toFixed(1)} L`}
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      {filtered.length > visibleLimit && (
        <button
          type="button"
          onClick={() => setVisibleLimit((v) => v + 25)}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
        >
          Tampilkan 25 sapi berikutnya ({filtered.length - visibleLimit} lagi)
        </button>
      )}
    </div>
  );
}

interface HistoryViewProps {
  readingsLog: MilkReading[];
  cmtLog: CMTRecord[];
}

export function MobileHistoryView({ readingsLog, cmtLog }: HistoryViewProps) {
  const [section, setSection] = useState<'cmt' | 'input'>('cmt');

  return (
    <div className="space-y-4 pb-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Riwayat</p>
        <h2 className="text-xl font-extrabold text-slate-900">Log Pemeriksaan &amp; Input</h2>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-200 p-1">
        <button
          type="button"
          onClick={() => setSection('cmt')}
          className={`min-h-[48px] rounded-lg text-xs font-bold transition ${
            section === 'cmt' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700'
          }`}
        >
          Hasil CMT ({cmtLog.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('input')}
          className={`min-h-[48px] rounded-lg text-xs font-bold transition ${
            section === 'input' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700'
          }`}
        >
          Input Susu ({readingsLog.length})
        </button>
      </div>

      {section === 'cmt' ? (
        <ul className="space-y-2.5">
          {cmtLog.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900">{item.cowId}</span>
                <span className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                  {item.syncState}
                </span>
              </div>
              <p className="mt-1 font-semibold text-slate-800">
                FL {item.quarters.FL} · FR {item.quarters.FR} · RL {item.quarters.RL} · RR{' '}
                {item.quarters.RR}
              </p>
              <p className="mt-0.5 text-slate-700">Tindak lanjut: {item.followUp}</p>
              {item.note && <p className="mt-0.5 text-slate-600">{item.note}</p>}
              <p className="mt-1 text-[11px] text-slate-500">
                {new Date(item.recordedAt).toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-2.5">
          {readingsLog.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900">{item.cowId}</span>
                <span className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                  {item.syncState}
                </span>
              </div>
              <p className="mt-1 text-slate-800">
                Suhu {item.tempC.toFixed(1)}°C · Produksi {item.yieldL.toFixed(1)} L · EC{' '}
                {item.ecMsCm.toFixed(2)} mS/cm · pH {item.ph.toFixed(2)}
              </p>
              <p className="mt-0.5 text-slate-600">
                {item.date} · Sesi {item.session ?? 'Pagi'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
