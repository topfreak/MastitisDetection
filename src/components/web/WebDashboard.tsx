import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  Download,
  History,
  ListChecks,
  Plus,
  Printer,
  Radio,
  ScrollText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  AuditLogEntry,
  AuthUser,
  CMTRecord,
  CowRecord,
  CsvDatasetFormat,
  IotScenario,
  IotTelemetryPacket,
  MilkReading,
  RiskActionLabel,
  WebTab,
} from '../../types/mastitis.ts';
import { getRolePermissions } from '../../utils/auth.ts';
import {
  classifyRisk,
  formatDecimalID,
  parseReadingsCsv,
  type ParsedCsvResult,
} from '../../utils/decisionEngine.ts';
import { MobileHistoryView } from '../mobile/HerdAndHistoryViews.tsx';
import { IotGatewayTab } from './IotGatewayTab.tsx';
import { LogCenterTab } from './LogCenterTab.tsx';
import { W4ThresholdSettingsView } from './W4ThresholdSettingsView.tsx';
import { V4SummaryTab } from './V4SummaryTab.tsx';

const PAGE_SIZE = 50;
const PRIORITY_LIMIT = 24;

function getFormatLabel(format: CsvDatasetFormat): string {
  if (format === 'clinical-dataset') return 'Dataset 1 — Klinis Ambing';
  if (format === 'milk-dataset') return 'Dataset 2 — Sensor Susu';
  return 'Template Aplikasi';
}

interface WebDashboardProps {
  currentUser: AuthUser;
  activeTab: WebTab;
  settings: AppSettings;
  auditLog: AuditLogEntry[];
  cows: CowRecord[];
  readingsLog: MilkReading[];
  cmtLog: CMTRecord[];
  onChangeTab: (tab: WebTab) => void;
  onSaveSettings: (next: AppSettings, note: string) => void;
  onInspectCow: (cowId: string) => void;
  onOpenCmtDrawer: (cowId: string) => void;
  onOpenInputDrawer: () => void;
  onAddCow: (payload: {
    id: string;
    name: string;
    group: string;
    lactationStage: string;
  }) => string | null;
  onDeleteCow: (cowId: string) => void;
  onImportReadings: (parsed: ParsedCsvResult) => void;
  iotStreaming: boolean;
  iotIntervalSec: number;
  iotScenario: IotScenario;
  iotTargetCowId: string;
  iotPackets: IotTelemetryPacket[];
  onToggleIotStream: () => void;
  onChangeIotInterval: (sec: number) => void;
  onChangeIotScenario: (scenario: IotScenario) => void;
  onChangeIotTargetCow: (cowId: string) => void;
  onSendOneIotPacket: () => void;
  onClearIotPackets: () => void;
  onExportReadingsCsv: () => void;
  onExportCmtCsv: () => void;
}

const ALL_WEB_TABS: { id: WebTab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'prioritas', label: 'Prioritas Hari Ini', icon: AlertTriangle },
  { id: 'kawanan', label: 'Pantau Kawanan', icon: ListChecks },
  { id: 'iot', label: 'Sensor IoT', icon: Radio },
  { id: 'riwayat', label: 'Riwayat Input & CMT', icon: History },
  { id: 'W4', label: 'Ambang & Biaya', icon: SlidersHorizontal },
  { id: 'logs', label: 'Pusat Log', icon: ScrollText },
  { id: 'ringkasan-v4', label: 'Evaluasi Model', icon: BarChart3 },
];

export function WebDashboard({
  currentUser,
  activeTab,
  settings,
  auditLog,
  cows,
  readingsLog,
  cmtLog,
  onChangeTab,
  onSaveSettings,
  onInspectCow,
  onOpenCmtDrawer,
  onOpenInputDrawer,
  onAddCow,
  onDeleteCow,
  onImportReadings,
  iotStreaming,
  iotIntervalSec,
  iotScenario,
  iotTargetCowId,
  iotPackets,
  onToggleIotStream,
  onChangeIotInterval,
  onChangeIotScenario,
  onChangeIotTargetCow,
  onSendOneIotPacket,
  onClearIotPackets,
  onExportReadingsCsv,
  onExportCmtCsv,
}: WebDashboardProps) {
  const permissions = getRolePermissions(currentUser.role);
  const visibleTabs = permissions.allowedWebTabs
    .map((id) => ALL_WEB_TABS.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const safeTab: WebTab = permissions.allowedWebTabs.includes(activeTab)
    ? activeTab
    : permissions.allowedWebTabs[0];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState('Kandang A');
  const [newStage, setNewStage] = useState('Awal');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<{
    format: CsvDatasetFormat;
    ok: number;
    uniqueCows: number;
    errors: string[];
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RiskActionLabel>('all');
  const [page, setPage] = useState(1);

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
    const uniqueCows = new Set(parsed.rows.map((r) => r.cowId)).size;
    if (parsed.rows.length > 0) {
      onImportReadings(parsed);
      setPage(1);
    }
    setImportStatus({
      format: parsed.format,
      ok: parsed.rows.length,
      uniqueCows,
      errors: parsed.errors,
    });
    e.target.value = '';
  };

  const filteredCows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...cows]
      .sort((a, b) => b.riskScore - a.riskScore)
      .filter((cow) => {
        if (q) {
          const matchId = cow.id.toLowerCase().includes(q);
          const matchGroup = cow.group.toLowerCase().includes(q);
          const matchBreed = cow.clinicalMeta?.breed.toLowerCase().includes(q) ?? false;
          if (!matchId && !matchGroup && !matchBreed) return false;
        }
        if (statusFilter !== 'all') {
          return classifyRisk(cow.riskScore, settings.activeThreshold) === statusFilter;
        }
        return true;
      });
  }, [cows, searchQuery, statusFilter, settings.activeThreshold]);

  const totalPages = Math.max(1, Math.ceil(filteredCows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCows = useMemo(
    () => filteredCows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredCows, safePage]
  );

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

  const priorityQueue = useMemo(
    () =>
      cows
        .filter(
          (c) =>
            !c.checkedToday &&
            classifyRisk(c.riskScore, settings.activeThreshold) !== 'Tidak perlu tindakan'
        )
        .sort((a, b) => b.riskScore - a.riskScore),
    [cows, settings.activeThreshold]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      {/* Role-specific workspace banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
          currentUser.role === 'dokter'
            ? 'border-teal-200 bg-teal-50/70 text-teal-950'
            : 'border-amber-200 bg-amber-50/70 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {currentUser.role === 'dokter' ? (
            <Stethoscope className="h-4 w-4 shrink-0 text-teal-800" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-900" aria-hidden="true" />
          )}
          <p>
            <strong>{currentUser.name}</strong> ({currentUser.roleLabel}) —{' '}
            {currentUser.role === 'dokter'
              ? 'Akses penuh: pengaturan ambang biaya, evaluasi model, impor CSV, dan kelola data kawanan.'
              : 'Mode operasional harian: fokus pada prioritas cek CMT, input pemerahan susu, dan pencatatan riwayat.'}
          </p>
        </div>
        {currentUser.role === 'petugas' && (
          <button
            type="button"
            onClick={onOpenInputDrawer}
            className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Input Pemerahan</span>
          </button>
        )}
      </div>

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

      {/* Tab navigation (filtered by user role) */}
      <nav
        aria-label="Navigasi Dashboard Klinik/Kantor"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {visibleTabs.map(({ id, label, icon: Icon }) => {
          const active = safeTab === id;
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

      {safeTab === 'prioritas' && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Sapi yang Perlu Dicek Hari Ini ({priorityQueue.length})
              </h2>
              <p className="text-sm text-slate-600">
                Ikuti 3 langkah di bawah ini untuk menyelesaikan pemeriksaan harian dengan cepat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeTab('kawanan')}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Lihat Semua Sapi ({cows.length})
            </button>
          </div>

          {/* 3-step guide for field workers on desktop */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
                1
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">Pilih Sapi Prioritas</p>
                <p className="text-[11px] text-slate-600">
                  Dahulukan kartu berwarna merah, lalu kuning.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
                2
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">Cek CMT di Kandang</p>
                <p className="text-[11px] text-slate-600">
                  Periksa 4 puting susu dengan alat uji CMT.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
                3
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">Klik &ldquo;Catat CMT&rdquo;</p>
                <p className="text-[11px] text-slate-600">
                  Pilih skor dan simpan agar tercatat di laporan.
                </p>
              </div>
            </div>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm font-semibold text-emerald-900">
              Tidak ada sapi yang menunggu cek CMT saat ini. Semua yang terpantau dalam batas
              wajar atau sudah dicek hari ini.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {priorityQueue.slice(0, PRIORITY_LIMIT).map((cow) => {
                  const status = classifyRisk(cow.riskScore, settings.activeThreshold);
                  const isUrgent = status === 'Perlu cek CMT segera';
                  const isClinical = Boolean(cow.clinicalMeta);
                  return (
                    <div
                      key={cow.id}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border-2 p-4 ${
                        isUrgent
                          ? 'border-rose-200 bg-rose-50/50'
                          : 'border-amber-200 bg-amber-50/50'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-base font-extrabold text-slate-900">{cow.id}</p>
                            <p className="text-[11px] font-medium text-slate-600">
                              {isClinical && cow.clinicalMeta
                                ? `${cow.clinicalMeta.breed} · ${cow.group}`
                                : `${cow.group} · Laktasi ${cow.lactationStage}`}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              isUrgent
                                ? 'border-rose-300 bg-rose-100 text-rose-900'
                                : 'border-amber-300 bg-amber-100 text-amber-950'
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">
                          {isClinical && cow.clinicalMeta
                            ? `Ambing keras: ${cow.clinicalMeta.hardness > 0 ? 'Ya' : 'Tidak'} · Nyeri: ${cow.clinicalMeta.pain > 0 ? 'Ya' : 'Tidak'} · Susu berubah: ${cow.clinicalMeta.milkVisibility > 0 ? 'Ya' : 'Tidak'}`
                            : 'Tekan "Detail" untuk lihat tanda perubahan, atau langsung "Catat CMT".'}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectCow(cow.id)}
                          className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCmtDrawer(cow.id)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
                        >
                          <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Catat CMT</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {priorityQueue.length > PRIORITY_LIMIT && (
                <p className="text-center text-xs text-slate-600">
                  Menampilkan {PRIORITY_LIMIT} prioritas teratas dari {priorityQueue.length} sapi.
                  Gunakan tab <strong>Pantau Kawanan</strong> untuk pencarian dan halaman lengkap.
                </p>
              )}
            </>
          )}
        </section>
      )}

      {safeTab === 'riwayat' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <MobileHistoryView readingsLog={readingsLog} cmtLog={cmtLog} />
        </section>
      )}

      {safeTab === 'iot' && permissions.canManageIot && (
        <IotGatewayTab
          cows={cows}
          isStreaming={iotStreaming}
          intervalSec={iotIntervalSec}
          scenario={iotScenario}
          targetCowId={iotTargetCowId}
          packets={iotPackets}
          onToggleStream={onToggleIotStream}
          onChangeInterval={onChangeIotInterval}
          onChangeScenario={onChangeIotScenario}
          onChangeTargetCow={onChangeIotTargetCow}
          onSendOnePacket={onSendOneIotPacket}
          onClearPackets={onClearIotPackets}
          onInspectCow={onInspectCow}
        />
      )}

      {safeTab === 'logs' && permissions.canViewAllLogs && (
        <LogCenterTab
          cmtLog={cmtLog}
          readingsLog={readingsLog}
          iotPackets={iotPackets}
          auditLog={auditLog}
          onInspectCow={onInspectCow}
          onExportReadingsCsv={onExportReadingsCsv}
          onExportCmtCsv={onExportCmtCsv}
        />
      )}

      {safeTab === 'W4' && permissions.canEditThresholds && (
        <W4ThresholdSettingsView
          currentUser={currentUser}
          settings={settings}
          auditLog={auditLog}
          onSaveSettings={onSaveSettings}
        />
      )}

      {safeTab === 'ringkasan-v4' && permissions.canViewModelEval && <V4SummaryTab />}

      {safeTab === 'kawanan' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Status Kawanan Saat Ini (Ambang {formatDecimalID(settings.activeThreshold, 3)})
              </h2>
              <p className="text-xs text-slate-600">
                {permissions.canImportCsv ? (
                  <>
                    Mendukung impor <strong>Template CSV</strong>,{' '}
                    <strong>Dataset 1</strong> (clinical_mastitis_cows.csv), dan{' '}
                    <strong>Dataset 2</strong> (cow_milk_mastitis_dataset.csv) dengan pemisah{' '}
                    <code>,</code> atau <code>;</code>.
                  </>
                ) : (
                  'Cari sapi, lihat status terkini, catat pemerahan harian, dan cetak laporan CMT.'
                )}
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

              {permissions.canImportCsv && (
                <>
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
                </>
              )}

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
                Hasil Impor CSV ({getFormatLabel(importStatus.format)}):{' '}
                {importStatus.ok} baris valid diterapkan ({importStatus.uniqueCows} sapi unik),{' '}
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

          {/* Search & status filter bar for large herds */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <label className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari ID sapi, kandang, atau ras..."
                aria-label="Cari ID sapi, kandang, atau ras"
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | RiskActionLabel);
                setPage(1);
              }}
              aria-label="Filter status tindakan"
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">Semua status ({cows.length})</option>
              <option value="Perlu cek CMT segera">Perlu cek CMT segera</option>
              <option value="Perlu cek CMT">Perlu cek CMT</option>
              <option value="Tidak perlu tindakan">Tidak perlu tindakan</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="px-3 py-2.5 font-bold">ID Sapi</th>
                  <th className="px-3 py-2.5 font-bold">Kandang / Sumber</th>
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
                {pagedCows.map((cow) => {
                  const status = classifyRisk(cow.riskScore, settings.activeThreshold);
                  const isClinical = Boolean(cow.clinicalMeta);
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
                        <p className="text-[11px] text-slate-600">
                          {isClinical && cow.clinicalMeta
                            ? `${cow.clinicalMeta.breed} · ${cow.lactationStage}`
                            : cow.lactationStage}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{cow.group}</td>
                      <td className="px-3 py-2.5 text-right">
                        {isClinical && cow.clinicalMeta
                          ? `${cow.clinicalMeta.temperatureRaw} (D1)`
                          : cow.latestReading.tempC.toFixed(1)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isClinical ? '—' : cow.latestReading.yieldL.toFixed(1)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isClinical ? '—' : cow.latestReading.ecMsCm.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isClinical ? '—' : cow.latestReading.ph.toFixed(2)}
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
                          {permissions.canDeleteCow ? (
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
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenCmtDrawer(cow.id)}
                              className="min-h-[36px] rounded-lg bg-teal-700 px-2.5 text-xs font-bold text-white hover:bg-teal-800"
                            >
                              CMT
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pagedCows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                      Tidak ada sapi yang cocok dengan pencarian atau filter aktif.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredCows.length > PAGE_SIZE && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-700">
              <span>
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredCows.length)} dari{' '}
                {filteredCows.length} sapi
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>
                <span className="px-2 font-bold">
                  Hal. {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
