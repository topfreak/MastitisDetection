import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  AppSettings,
  AppState,
  AuthSession,
  AuthUser,
  CMTRecord,
  CMTScore,
  CowRecord,
  FollowUpAction,
  IotScenario,
  IotTelemetryPacket,
  MilkReading,
  MilkReadingInput,
  MilkingSession,
  MobileScreen,
  MobileTab,
  QuarterKey,
  SyncStatus,
  WebTab,
} from './types/mastitis.ts';
import { generateIotPacket } from './utils/iotSimulator.ts';
import {
  buildAlarmSummary,
  computeClinicalRiskScore,
  computeRiskScore,
  exportCmtToCsv,
  exportHerdToCsv,
  exportReadingsToCsv,
  type ParsedCsvResult,
  type ParsedCsvRow,
} from './utils/decisionEngine.ts';
import { loadAppState, resetAppState, saveAppState } from './utils/storage.ts';
import {
  clearSession,
  getDefaultWebTab,
  getRolePermissions,
  loadSession,
  saveSession,
} from './utils/auth.ts';
import { LoginView } from './components/LoginView.tsx';
import { TopBar } from './components/TopBar.tsx';
import { NotificationDrawer } from './components/NotificationDrawer.tsx';
import { MobileShell } from './components/mobile/MobileShell.tsx';
import { M2CowDetailView } from './components/mobile/M2CowDetailView.tsx';
import { M3DailyInputView } from './components/mobile/M3DailyInputView.tsx';
import { M4CmtFormView } from './components/mobile/M4CmtFormView.tsx';
import { WebDashboard } from './components/web/WebDashboard.tsx';

const SYNC_CYCLE: SyncStatus[] = ['Tersinkron', 'Menunggu', 'Gagal'];
const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

type DesktopDrawerMode = null | 'detail' | 'cmt' | 'input';

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

function triggerCsvDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function App() {
  const isMobile = useIsMobile();
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [mobileScreen, setMobileScreen] = useState<MobileScreen>('M1');
  const [selectedCowId, setSelectedCowId] = useState<string | null>('C0693');
  const [webTab, setWebTab] = useState<WebTab>(() =>
    session ? getDefaultWebTab(session.user.role) : 'kawanan'
  );
  const [desktopDrawer, setDesktopDrawer] = useState<DesktopDrawerMode>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Virtual IoT gateway state (session memory only — no localStorage bloat)
  const [iotStreaming, setIotStreaming] = useState(false);
  const [iotIntervalSec, setIotIntervalSec] = useState(10);
  const [iotScenario, setIotScenario] = useState<IotScenario>('campuran');
  const [iotTargetCowId, setIotTargetCowId] = useState('');
  const [iotPackets, setIotPackets] = useState<IotTelemetryPacket[]>([]);

  const iotDepsRef = useRef({
    cows: state.cows,
    threshold: state.settings.activeThreshold,
    scenario: iotScenario,
    targetCowId: iotTargetCowId,
  });
  iotDepsRef.current = {
    cows: state.cows,
    threshold: state.settings.activeThreshold,
    scenario: iotScenario,
    targetCowId: iotTargetCowId,
  };

  const ingestIotPacket = useCallback(() => {
    const { cows, threshold, scenario, targetCowId } = iotDepsRef.current;
    if (cows.length === 0) return;
    const pkt = generateIotPacket(cows, threshold, scenario, targetCowId || undefined);
    const dateStr = pkt.timestamp.slice(0, 10);
    const timeLabel = new Date(pkt.timestamp).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    setIotPackets((prev) => [pkt, ...prev].slice(0, 20));
    setState((prev) => {
      const reading: MilkReadingInput = {
        tempC: pkt.tempC,
        yieldL: pkt.yieldL,
        ecMsCm: pkt.ecMsCm,
        ph: pkt.ph,
      };
      const newLog: MilkReading = {
        id: pkt.id,
        cowId: pkt.cowId,
        date: dateStr,
        session: new Date(pkt.timestamp).getHours() >= 12 ? 'Sore' : 'Pagi',
        recordedAt: pkt.timestamp,
        ...reading,
        riskScore: pkt.riskScore,
        syncState: 'Tersinkron',
      };
      return {
        ...prev,
        lastSyncedAt: pkt.timestamp,
        cows: prev.cows.map((cow) =>
          cow.id === pkt.cowId
            ? {
                ...cow,
                latestReading: reading,
                lastUpdated: pkt.timestamp,
                riskScore: pkt.riskScore,
                checkedToday: false,
                trend7d: [
                  ...cow.trend7d.slice(1),
                  { date: pkt.timestamp, label: timeLabel, ...reading },
                ],
              }
            : cow
        ),
        readingsLog: [newLog, ...prev.readingsLog].slice(0, 300),
      };
    });

    if (pkt.statusLabel === 'Perlu cek CMT segera') {
      setToast(`Sensor IoT: ${pkt.cowId} perlu cek CMT segera.`);
    }
  }, []);

  useEffect(() => {
    if (!session || !iotStreaming) return;
    const id = window.setInterval(ingestIotPacket, iotIntervalSec * 1000);
    return () => window.clearInterval(id);
  }, [session, iotStreaming, iotIntervalSec, ingestIotPacket]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Listen to real browser connectivity changes
  useEffect(() => {
    const onOffline = () => {
      setState((prev) => ({ ...prev, syncStatus: 'Menunggu' }));
      setToast('Perangkat offline — pencatatan tetap tersimpan aman di lokal.');
    };
    const onOnline = () => {
      setToast('Koneksi kembali aktif — klik status sinkron bila ada antrean.');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const alarm = useMemo(
    () => buildAlarmSummary(state.cows, state.settings.activeThreshold),
    [state.cows, state.settings.activeThreshold]
  );

  const pendingCount = useMemo(() => {
    const r = state.readingsLog.filter((x) => x.syncState !== 'Tersinkron').length;
    const c = state.cmtLog.filter((x) => x.syncState !== 'Tersinkron').length;
    return r + c;
  }, [state.readingsLog, state.cmtLog]);

  const activeCow =
    state.cows.find((c) => c.id === selectedCowId) ??
    state.cows.find((c) => c.id === 'C0693') ??
    state.cows[0];

  const handleCycleSync = () => {
    setState((prev) => {
      const idx = SYNC_CYCLE.indexOf(prev.syncStatus);
      const next = SYNC_CYCLE[(idx + 1) % SYNC_CYCLE.length];
      if (next === 'Tersinkron') {
        return {
          ...prev,
          syncStatus: next,
          lastSyncedAt: new Date().toISOString(),
          readingsLog: prev.readingsLog.map((r) => ({ ...r, syncState: 'Tersinkron' })),
          cmtLog: prev.cmtLog.map((c) => ({ ...c, syncState: 'Tersinkron' })),
        };
      }
      return { ...prev, syncStatus: next };
    });
  };

  const handleExportHerdCsv = () => {
    triggerCsvDownload(
      exportHerdToCsv(state.cows, state.settings.activeThreshold),
      'mastitis-detection-kawanan.csv'
    );
    setToast('CSV daftar kawanan berhasil diunduh.');
  };

  const handleExportReadingsCsv = () => {
    triggerCsvDownload(
      exportReadingsToCsv(state.readingsLog),
      'mastitis-detection-riwayat-susu.csv'
    );
    setToast('CSV riwayat input susu berhasil diunduh.');
  };

  const handleExportCmtCsv = () => {
    triggerCsvDownload(
      exportCmtToCsv(state.cmtLog),
      'mastitis-detection-riwayat-cmt.csv'
    );
    setToast('CSV riwayat hasil CMT berhasil diunduh.');
  };

  const handleReset = () => {
    if (!session || !getRolePermissions(session.user.role).canResetData) {
      setToast('Akses terbatas: hanya Dokter Hewan yang dapat mereset data.');
      return;
    }
    if (!window.confirm('Kembalikan seluruh data ke data awal?')) return;
    const fresh = resetAppState();
    setState(fresh);
    setMobileScreen('M1');
    setSelectedCowId('C0693');
    setWebTab(getDefaultWebTab(session.user.role));
    setDesktopDrawer(null);
    setNotifOpen(false);
    setToast('Data dikembalikan ke data awal.');
  };

  const handleOpenDetail = (cowId: string) => {
    setSelectedCowId(cowId);
    if (isMobile) {
      setMobileScreen('M2');
    } else {
      setDesktopDrawer('detail');
    }
    setNotifOpen(false);
  };

  const handleSnooze12h = () => {
    const until = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    setState((prev) => ({ ...prev, snoozedUntil: until }));
    setNotifOpen(false);
    setToast('Pengingat ditunda 12 jam.');
  };

  const handleChangeMobileTab = (tab: MobileTab) => {
    if (tab === 'hari-ini') setMobileScreen('M1');
    if (tab === 'kawanan') setMobileScreen('kawanan');
    if (tab === 'input') setMobileScreen('M3');
    if (tab === 'riwayat') setMobileScreen('riwayat');
  };

  const handleSubmitReading = (
    cowId: string,
    reading: MilkReadingInput,
    meta: { date: string; session: MilkingSession }
  ) => {
    const iso = new Date().toISOString();
    const riskScore = computeRiskScore(reading);
    const itemSync: SyncStatus =
      state.syncStatus === 'Tersinkron' ? 'Menunggu' : state.syncStatus;

    const newLog: MilkReading = {
      id: `read-${Date.now()}`,
      cowId,
      date: meta.date,
      session: meta.session,
      recordedAt: iso,
      ...reading,
      riskScore,
      syncState: itemSync,
    };

    const shortLabel = meta.date.slice(5).split('-').reverse().join('/');

    setState((prev) => ({
      ...prev,
      syncStatus: itemSync,
      cows: prev.cows.map((cow) => {
        if (cow.id !== cowId) return cow;
        const nextTrend = [
          ...cow.trend7d.slice(1),
          {
            date: meta.date,
            label: shortLabel,
            ...reading,
          },
        ];
        return {
          ...cow,
          latestReading: reading,
          lastUpdated: iso,
          riskScore,
          checkedToday: false,
          trend7d: nextTrend,
        };
      }),
      readingsLog: [newLog, ...prev.readingsLog],
    }));

    setToast(`Input ${cowId} (${meta.session}) tersimpan (${itemSync}).`);
  };

  const handleImportReadings = (parsed: ParsedCsvResult) => {
    if (!session || !getRolePermissions(session.user.role).canImportCsv) {
      setToast('Akses terbatas: impor CSV hanya tersedia untuk Dokter Hewan.');
      return;
    }
    const now = new Date();
    const iso = now.toISOString();
    const dateStr = iso.slice(0, 10);
    const shortLabel = dateStr.slice(5).split('-').reverse().join('/');
    const MAX_READINGS_LOG = 300;

    // Group rows by cowId so multi-day datasets (e.g. 6,600 rows / 1,100 cows)
    // aggregate cleanly into one CowRecord per cow with up to 7 trend points.
    const grouped = new Map<string, ParsedCsvRow[]>();
    for (const row of parsed.rows) {
      const list = grouped.get(row.cowId);
      if (list) list.push(row);
      else grouped.set(row.cowId, [row]);
    }

    const formatGroupName =
      parsed.format === 'clinical-dataset'
        ? 'Dataset 1 — Klinis'
        : parsed.format === 'milk-dataset'
          ? 'Dataset 2 — Sensor'
          : 'Kandang Impor';

    const formatLabel =
      parsed.format === 'clinical-dataset'
        ? 'Dataset 1 (Klinis Ambing)'
        : parsed.format === 'milk-dataset'
          ? 'Dataset 2 (Sensor Susu)'
          : 'Template CSV';

    setState((prev) => {
      const cowMap = new Map<string, CowRecord>();
      for (const cow of prev.cows) {
        cowMap.set(cow.id, cow);
      }

      const newLogs: MilkReading[] = [];
      let logIdx = 0;

      grouped.forEach((cowRows, cowId) => {
        const sorted = [...cowRows].sort((a, b) => (a.day ?? 0) - (b.day ?? 0));
        const latest = sorted[sorted.length - 1];
        const latestReading: MilkReadingInput = {
          tempC: latest.tempC,
          yieldL: latest.yieldL,
          ecMsCm: latest.ecMsCm,
          ph: latest.ph,
        };
        const latestScore =
          latest.riskScore ??
          (latest.clinicalMeta
            ? computeClinicalRiskScore(latest.clinicalMeta)
            : computeRiskScore(latestReading));

        const tail = sorted.slice(-7);
        const importedTrend = tail.map((r, i) => ({
          date: r.day !== undefined ? `H${r.day}` : `${dateStr}-${i}`,
          label: r.day !== undefined ? `H${r.day}` : shortLabel,
          tempC: r.tempC,
          yieldL: r.yieldL,
          ecMsCm: r.ecMsCm,
          ph: r.ph,
        }));

        if (parsed.format !== 'clinical-dataset') {
          newLogs.push({
            id: `read-imp-${Date.now()}-${logIdx++}`,
            cowId,
            date: dateStr,
            session: latest.session,
            recordedAt: iso,
            ...latestReading,
            riskScore: latestScore,
            syncState: 'Menunggu',
          });
        }

        const existing = cowMap.get(cowId);
        if (existing) {
          const mergedTrend =
            importedTrend.length >= 2
              ? importedTrend
              : [...existing.trend7d.slice(1), importedTrend[0]];
          cowMap.set(cowId, {
            ...existing,
            dataSource: parsed.format,
            latestReading,
            clinicalMeta: latest.clinicalMeta ?? existing.clinicalMeta,
            milkMeta: latest.milkMeta ?? existing.milkMeta,
            lastUpdated: iso,
            riskScore: latestScore,
            checkedToday: false,
            trend7d: mergedTrend,
          });
        } else {
          const lactationStage = latest.clinicalMeta
            ? `${latest.clinicalMeta.monthsPostpartum} bln`
            : 'Awal';
          cowMap.set(cowId, {
            id: cowId,
            name: `${cowId} — ${formatGroupName}`,
            group: formatGroupName,
            lactationStage,
            dataSource: parsed.format,
            latestReading,
            clinicalMeta: latest.clinicalMeta,
            milkMeta: latest.milkMeta,
            lastUpdated: iso,
            riskScore: latestScore,
            checkedToday: false,
            trend7d: importedTrend,
            cmtHistory: [],
          });
        }
      });

      const cappedLogs =
        newLogs.length > 0
          ? [...newLogs, ...prev.readingsLog].slice(0, MAX_READINGS_LOG)
          : prev.readingsLog;

      return {
        ...prev,
        syncStatus: 'Menunggu',
        cows: Array.from(cowMap.values()),
        readingsLog: cappedLogs,
      };
    });

    setToast(
      `${parsed.rows.length} baris (${grouped.size} sapi) dari ${formatLabel} berhasil diimpor.`
    );
  };

  const handleAddCow = (payload: {
    id: string;
    name: string;
    group: string;
    lactationStage: string;
  }): string | null => {
    const cleanId = payload.id.trim().toUpperCase();
    if (!cleanId) return 'Lengkapi data: ID Sapi wajib diisi.';
    if (state.cows.some((c) => c.id === cleanId)) {
      return `ID ${cleanId} sudah terdaftar di daftar kawanan.`;
    }
    const iso = new Date().toISOString();
    const dateStr = iso.slice(0, 10);
    const shortLabel = dateStr.slice(5).split('-').reverse().join('/');
    const baseReading: MilkReadingInput = {
      tempC: 36.6,
      yieldL: 20.0,
      ecMsCm: 5.0,
      ph: 6.62,
    };
    const newCow: CowRecord = {
      id: cleanId,
      name: payload.name
        ? `${cleanId} — ${payload.name}`
        : `${cleanId} — Laktasi ${payload.lactationStage}`,
      group: payload.group,
      lactationStage: payload.lactationStage,
      latestReading: baseReading,
      lastUpdated: iso,
      riskScore: computeRiskScore(baseReading),
      checkedToday: false,
      trend7d: [{ date: dateStr, label: shortLabel, ...baseReading }],
      cmtHistory: [],
    };
    setState((prev) => ({ ...prev, cows: [newCow, ...prev.cows] }));
    setToast(`Sapi ${cleanId} ditambahkan ke daftar kawanan.`);
    return null;
  };

  const handleDeleteCow = (cowId: string) => {
    if (!session || !getRolePermissions(session.user.role).canDeleteCow) {
      setToast('Akses terbatas: penghapusan data sapi hanya untuk Dokter Hewan.');
      return;
    }
    setState((prev) => ({
      ...prev,
      cows: prev.cows.filter((c) => c.id !== cowId),
    }));
    if (selectedCowId === cowId) {
      setSelectedCowId(null);
      setDesktopDrawer(null);
    }
    setToast(`Sapi ${cowId} dihapus dari kawanan aktif.`);
  };

  const handleSaveCmt = (
    cowId: string,
    quarters: Record<QuarterKey, CMTScore>,
    followUp: FollowUpAction,
    note: string
  ) => {
    const iso = new Date().toISOString();
    const itemSync: SyncStatus =
      state.syncStatus === 'Tersinkron' ? 'Tersinkron' : state.syncStatus;

    const newCmt: CMTRecord = {
      id: `cmt-${Date.now()}`,
      cowId,
      recordedAt: iso,
      quarters,
      followUp,
      note,
      syncState: itemSync,
    };

    setState((prev) => ({
      ...prev,
      cows: prev.cows.map((cow) =>
        cow.id === cowId
          ? {
              ...cow,
              checkedToday: true,
              cmtHistory: [newCmt, ...cow.cmtHistory],
            }
          : cow
      ),
      cmtLog: [newCmt, ...prev.cmtLog],
    }));

    setSelectedCowId(cowId);
    if (isMobile) {
      setMobileScreen('M1');
    } else {
      setDesktopDrawer('detail');
    }
    setToast(`Hasil CMT ${cowId} tersimpan (${followUp}).`);
  };

  const handleSaveSettings = (next: AppSettings, note: string) => {
    if (!session || !getRolePermissions(session.user.role).canEditThresholds) {
      setToast('Akses terbatas: pengaturan ambang hanya untuk Dokter Hewan.');
      return;
    }
    setState((prev) => ({
      ...prev,
      settings: next,
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          timestamp: new Date().toISOString(),
          changedBy: next.changedBy,
          previousThreshold: prev.settings.activeThreshold,
          newThreshold: next.activeThreshold,
          costFN: next.costFN,
          costFP: next.costFP,
          note,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const handleLogin = (user: AuthUser) => {
    const nextSession: AuthSession = {
      user,
      loggedInAt: new Date().toISOString(),
    };
    saveSession(nextSession);
    setSession(nextSession);
    setWebTab(getDefaultWebTab(user.role));
    setMobileScreen('M1');
    setToast(`Selamat datang, ${user.name} (${user.roleLabel}).`);
  };

  const handleLogout = () => {
    clearSession();
    setIotStreaming(false);
    setSession(null);
    setDesktopDrawer(null);
    setNotifOpen(false);
    setMobileScreen('M1');
  };

  if (!session) {
    return <LoginView onLogin={handleLogin} />;
  }

  const currentUser = session.user;
  const permissions = getRolePermissions(currentUser.role);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <TopBar
        currentUser={currentUser}
        canResetData={permissions.canResetData}
        syncStatus={state.syncStatus}
        lastSyncedAt={state.lastSyncedAt}
        pendingCount={pendingCount}
        flaggedCount={alarm.immediateCount + alarm.moderateCount}
        snoozedUntil={state.snoozedUntil}
        onCycleSync={handleCycleSync}
        onOpenNotifications={() => setNotifOpen(true)}
        onExportHerdCsv={handleExportHerdCsv}
        onExportReadingsCsv={handleExportReadingsCsv}
        onExportCmtCsv={handleExportCmtCsv}
        onReset={handleReset}
        onLogout={handleLogout}
      />

      {/* Automatically adapts to mobile (Kandang) vs desktop (Dashboard) */}
      {isMobile ? (
        <MobileShell
          userRole={currentUser.role}
          cows={state.cows}
          readingsLog={state.readingsLog}
          cmtLog={state.cmtLog}
          activeThreshold={state.settings.activeThreshold}
          screen={mobileScreen}
          selectedCowId={selectedCowId}
          onChangeTab={handleChangeMobileTab}
          onSelectCow={handleOpenDetail}
          onOpenCmtForm={(id) => {
            setSelectedCowId(id);
            setMobileScreen('M4');
          }}
          onBackFromDetail={() => setMobileScreen('M1')}
          onBackFromCmt={() => setMobileScreen('M2')}
          onSubmitReading={handleSubmitReading}
          onSaveCmt={handleSaveCmt}
          onAddCow={handleAddCow}
        />
      ) : (
        <>
          <WebDashboard
            currentUser={currentUser}
            activeTab={webTab}
            settings={state.settings}
            auditLog={state.auditLog}
            cows={state.cows}
            readingsLog={state.readingsLog}
            cmtLog={state.cmtLog}
            onChangeTab={setWebTab}
            onSaveSettings={handleSaveSettings}
            onInspectCow={handleOpenDetail}
            onOpenCmtDrawer={(id) => {
              setSelectedCowId(id);
              setDesktopDrawer('cmt');
            }}
            onOpenInputDrawer={() => setDesktopDrawer('input')}
            onAddCow={handleAddCow}
            onDeleteCow={handleDeleteCow}
            onImportReadings={handleImportReadings}
            iotStreaming={iotStreaming}
            iotIntervalSec={iotIntervalSec}
            iotScenario={iotScenario}
            iotTargetCowId={iotTargetCowId}
            iotPackets={iotPackets}
            onToggleIotStream={() => {
              if (!permissions.canManageIot) return;
              setIotStreaming((v) => !v);
            }}
            onChangeIotInterval={setIotIntervalSec}
            onChangeIotScenario={setIotScenario}
            onChangeIotTargetCow={setIotTargetCowId}
            onSendOneIotPacket={() => {
              if (!permissions.canManageIot) return;
              ingestIotPacket();
            }}
            onClearIotPackets={() => setIotPackets([])}
            onExportReadingsCsv={handleExportReadingsCsv}
            onExportCmtCsv={handleExportCmtCsv}
          />

          <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
            Mastitis Detection · Kelompok 3 — AMIKOM · Pendukung keputusan skrining
            awal (bukan diagnosis klinis; keputusan akhir pada uji CMT &amp; dokter hewan).
          </footer>
        </>
      )}

      {/* Desktop slide-over drawer for Detail (M2), CMT (M4), and Input Harian (M3) */}
      {!isMobile && desktopDrawer && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDesktopDrawer(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-slate-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
              <p className="text-sm font-extrabold text-slate-900">
                {desktopDrawer === 'detail'
                  ? 'Detail & Tren Sapi'
                  : desktopDrawer === 'cmt'
                    ? 'Catat Hasil CMT'
                    : 'Input Pemerahan Harian'}
              </p>
              <button
                type="button"
                onClick={() => setDesktopDrawer(null)}
                aria-label="Tutup panel"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {desktopDrawer === 'detail' && activeCow && (
                <M2CowDetailView
                  cow={activeCow}
                  activeThreshold={state.settings.activeThreshold}
                  onBack={() => setDesktopDrawer(null)}
                  onRecordCmt={(id) => {
                    setSelectedCowId(id);
                    setDesktopDrawer('cmt');
                  }}
                />
              )}
              {desktopDrawer === 'cmt' && activeCow && (
                <M4CmtFormView
                  cow={activeCow}
                  userRole={currentUser.role}
                  onBack={() => setDesktopDrawer('detail')}
                  onSaveCmt={handleSaveCmt}
                />
              )}
              {desktopDrawer === 'input' && (
                <M3DailyInputView
                  cows={state.cows}
                  activeThreshold={state.settings.activeThreshold}
                  onSubmitReading={handleSubmitReading}
                  onOpenDetail={handleOpenDetail}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <NotificationDrawer
        open={notifOpen}
        alarm={alarm}
        snoozedUntil={state.snoozedUntil}
        onClose={() => setNotifOpen(false)}
        onOpenDetail={handleOpenDetail}
        onSnooze12h={handleSnooze12h}
      />

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg md:bottom-5"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
