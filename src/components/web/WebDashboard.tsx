import { useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  ListChecks,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  AuditLogEntry,
  CowRecord,
  WebTab,
} from '../../types/mastitis.ts';
import {
  classifyRisk,
  formatDecimalID,
  parseReadingsCsv,
  type ParsedCsvRow,
} from '../../utils/decisionEngine.ts';
import { W4ThresholdSettingsView } from './W4ThresholdSettingsView.tsx';
import { V4SummaryTab } from './V4SummaryTab.tsx';

interface WebDashboardProps {
  activeTab: WebTab;
  settings: AppSettings;
  auditLog: AuditLogEntry[];
  cows: CowRecord[];
  onChangeTab: (tab: WebTab) => void;
  onSaveSettings: (next: AppSettings, note: string) => void;
  onInspectCow: (cowId: string) => void;
  onOpenInputDrawer: () => void;
  onAddCow: (payload: {
    id: string;
    name: string;
    group: string;
    lactationStage: string;
  }) => string | null;
  onDeleteCow: (cowId: string) => void;
  onImportReadings: (rows: ParsedCsvRow[]) => void;
}

const WEB_TABS: { id: WebTab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'kawanan', label: 'Pantau Kawanan', icon: ListChecks },
  { id: 'W4', label: 'Ambang & Biaya', icon: SlidersHorizontal },
  { id: 'ringkasan-v4', label: 'Evaluasi Model', icon: BarChart3 },
];

export function WebDashboard({
  activeTab,
  settings,
  auditLog,
  cows,
  onChangeTab,
  onSaveSettings,
  onInspectCow,
  onOpenInputDrawer,
  onAddCow,
  onDeleteCow,
  onImportReadings,
}: WebDashboardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState('Kandang A');
  const [newStage, setNewStage] = useState('Awal');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<{
    ok: number;
    errors: string[];
  } | null>(null);

  const handleCreateCow = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddCow({
      id: newId.trim().toUpperCase(),
      name: newName.trim(),
      group: newGroup.trim() || 'Kandang A',
      lactationStage: newStage,
    });
    if (err) {
      setAddError(err);
      return;
    }
    setAddError(null);
    setNewId('');
    setNewName('');
    setShowAddForm(false);
  };

  const handleDownloadTemplate = () => {
    const content = [
      'ID_Sapi,Suhu_C,Produksi_L,Konduktivitas_mScm,pH,Sesi',
      'S01,36.6,21.5,5.10,6.62,Pagi',
      'C0693,37.4,15.2,5.38,6.75,Sore',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template-input-harian-susu.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseReadingsCsv(text);
    if (parsed.rows.length > 0) {
      onImportReadings(parsed.rows);
    }
    setImportStatus({ ok: parsed.rows.length, errors: parsed.errors });
    e.target.value = '';
  };

  const immediateCount = cows.filter(
    (c) =>
      !c.checkedToday &&
      classifyRisk(c.riskScore, settings.activeThreshold) === 'Perlu cek CMT segera'
  ).length;
  const moderateCount = cows.filter(
    (c) =>
      !c.checkedToday &&
      classifyRisk(c.riskScore, settings.activeThreshold) === 'Perlu cek CMT'
  ).length;
  const checkedCount = cows.filter((c) => c.checkedToday).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      {/* Executive KPI overview */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Sapi Aktif</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{cows.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Ambang aktif {formatDecimalID(settings.activeThreshold, 3)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-sm">
          <p className="text-xs font-semibold text-rose-900">Perlu cek CMT segera</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-800">{immediateCount}</p>
          <p className="mt-0.5 text-[11px] text-rose-800">Prioritas utama hari ini</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <p className="text-xs font-semibold text-amber-950">Perlu cek CMT</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{moderateCount}</p>
          <p className="mt-0.5 text-[11px] text-amber-900">Perlu pemantauan lanjutan</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <p className="text-xs font-semibold text-emerald-950">Sudah dicek hari ini</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-800">{checkedCount}</p>
          <p className="mt-0.5 text-[11px] text-emerald-900">Uji CMT tercatat</p>
        </div>
      </div>

      {/* Tab navigation */}
      <nav
        aria-label="Navigasi Dashboard Klinik/Kantor"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {WEB_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'W4' && (
        <W4ThresholdSettingsView
          settings={settings}
          auditLog={auditLog}
          onSaveSettings={onSaveSettings}
        />
      )}

      {activeTab === 'ringkasan-v4' && <V4SummaryTab />}

      {activeTab === 'kawanan' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Status Kawanan Saat Ini (Ambang {formatDecimalID(settings.activeThreshold, 3)})
              </h2>
              <p className="text-xs text-slate-600">
                Kelola daftar ternak, impor catatan harian CSV, atau cetak laporan pemeriksaan CMT.
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenInputDrawer}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Input Harian</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setAddError(null);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-teal-700 bg-white px-3.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Sapi</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Template CSV</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-3 text-xs font-bold text-teal-900 hover:bg-teal-100"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Impor CSV</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Cetak Laporan</span>
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreateCow}
              className="no-print grid grid-cols-1 gap-3 rounded-2xl border-2 border-teal-200 bg-teal-50/60 p-4 sm:grid-cols-5"
            >
              <input
                type="text"
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                placeholder="ID (mis. C0701)"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
              />
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama / catatan laktasi"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
              <input
                type="text"
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                placeholder="Kandang"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
              >
                <option value="Awal">Laktasi Awal</option>
                <option value="Puncak">Laktasi Puncak</option>
                <option value="Pertengahan">Laktasi Pertengahan</option>
                <option value="Akhir">Laktasi Akhir</option>
              </select>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800"
              >
                Simpan
              </button>
              {addError && (
                <p className="text-xs font-bold text-rose-800 sm:col-span-5">{addError}</p>
              )}
            </form>
          )}

          {importStatus && (
            <div
              role="status"
              className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-800"
            >
              <p className="font-bold">
                Hasil Impor CSV: {importStatus.ok} baris valid diterapkan,{' '}
                {importStatus.errors.length} baris dilewati.
              </p>
              {importStatus.errors.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-rose-800">
                  {importStatus.errors.slice(0, 5).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="px-3 py-2.5 font-bold">ID Sapi</th>
                  <th className="px-3 py-2.5 font-bold">Kandang</th>
                  <th className="px-3 py-2.5 text-right font-bold">Suhu (°C)</th>
                  <th className="px-3 py-2.5 text-right font-bold">Produksi (L)</th>
                  <th className="px-3 py-2.5 text-right font-bold">EC (mS/cm)</th>
                  <th className="px-3 py-2.5 text-right font-bold">pH</th>
                  <th className="px-3 py-2.5 font-bold">Status Tindakan</th>
                  <th className="px-3 py-2.5 font-bold">Cek CMT</th>
                  <th className="no-print px-3 py-2.5 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-900">
                {[...cows]
                  .sort((a, b) => b.riskScore - a.riskScore)
                  .map((cow) => {
                    const status = classifyRisk(cow.riskScore, settings.activeThreshold);
                    const badgeClass =
                      status === 'Perlu cek CMT segera'
                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                        : status === 'Perlu cek CMT'
                          ? 'bg-amber-100 text-amber-950 border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border-emerald-300';
                    return (
                      <tr key={cow.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-extrabold">{cow.id}</p>
                          <p className="text-[11px] text-slate-600">{cow.lactationStage}</p>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{cow.group}</td>
                        <td className="px-3 py-2.5 text-right">
                          {cow.latestReading.tempC.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {cow.latestReading.yieldL.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {cow.latestReading.ecMsCm.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {cow.latestReading.ph.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          {cow.checkedToday ? 'Sudah dicek' : 'Belum dicek'}
                        </td>
                        <td className="no-print px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectCow(cow.id)}
                              className="min-h-[36px] rounded-lg border border-teal-700 px-2.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
                            >
                              Detail
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Hapus sapi ${cow.id} dari daftar kawanan aktif?`
                                  )
                                ) {
                                  onDeleteCow(cow.id);
                                }
                              }}
                              aria-label={`Hapus sapi ${cow.id}`}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-rose-200 text-rose-800 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
