import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  CloudCheck,
  CloudOff,
  Clock,
  Download,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import type { AuthUser, SyncStatus } from '../types/mastitis.ts';

interface TopBarProps {
  currentUser: AuthUser;
  canResetData: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt?: string | null;
  pendingCount: number;
  flaggedCount: number;
  snoozedUntil: string | null;
  onCycleSync: () => void;
  onOpenNotifications: () => void;
  onExportHerdCsv: () => void;
  onExportReadingsCsv: () => void;
  onExportCmtCsv: () => void;
  onReset: () => void;
  onLogout: () => void;
}

const SYNC_STYLES: Record<SyncStatus, { classes: string; icon: typeof CloudCheck; hint: string }> = {
  Tersinkron: {
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    icon: CloudCheck,
    hint: 'Seluruh catatan lokal sudah tersinkron',
  },
  Menunggu: {
    classes: 'bg-amber-50 text-amber-900 border-amber-200',
    icon: Clock,
    hint: 'Catatan tersimpan lokal, menunggu sinkronisasi',
  },
  Gagal: {
    classes: 'bg-rose-50 text-rose-900 border-rose-200',
    icon: CloudOff,
    hint: 'Sinkronisasi gagal — data aman di perangkat',
  },
};

export function TopBar({
  currentUser,
  canResetData,
  syncStatus,
  lastSyncedAt,
  pendingCount,
  flaggedCount,
  snoozedUntil,
  onCycleSync,
  onOpenNotifications,
  onExportHerdCsv,
  onExportReadingsCsv,
  onExportCmtCsv,
  onReset,
  onLogout,
}: TopBarProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen]);

  const syncMeta = SYNC_STYLES[syncStatus];
  const SyncIcon = syncMeta.icon;
  const isSnoozed = snoozedUntil ? new Date(snoozedUntil).getTime() > Date.now() : false;
  const lastSyncLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-xs font-extrabold text-white shadow-sm">
            MD
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
              Mastitis Detection
            </h1>
            <p className="truncate text-[11px] font-medium text-slate-500">
              Sapi Perah · Kelompok 3 — AMIKOM
            </p>
          </div>
        </div>

        {/* Utility actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onCycleSync}
            title={`${syncMeta.hint}${lastSyncLabel ? ` (terakhir ${lastSyncLabel} WIB)` : ''}.`}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-teal-700 ${syncMeta.classes}`}
          >
            <SyncIcon className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{syncStatus}</span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-slate-900/10 px-1.5 py-0.5 text-[10px] font-bold">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifikasi"
            className="relative inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <Bell className="h-4 w-4 text-teal-800" aria-hidden="true" />
            <span className="hidden md:inline">Notifikasi</span>
            {flaggedCount > 0 && !isSnoozed && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-700 px-1 text-[10px] font-bold text-white">
                {flaggedCount}
              </span>
            )}
            {isSnoozed && (
              <span className="hidden rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 sm:inline">
                Ditunda
              </span>
            )}
          </button>

          {/* Export CSV Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              aria-label="Ekspor CSV"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Download className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span className="hidden sm:inline">Ekspor CSV</span>
              <ChevronDown className="h-3 w-3 text-slate-500" aria-hidden="true" />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportHerdCsv();
                  }}
                  className="flex min-h-[42px] w-full items-center px-3.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  Data Kawanan Saat Ini (.csv)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportReadingsCsv();
                  }}
                  className="flex min-h-[42px] w-full items-center border-t border-slate-100 px-3.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  Riwayat Input Susu (.csv)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportCmtCsv();
                  }}
                  className="flex min-h-[42px] w-full items-center border-t border-slate-100 px-3.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  Riwayat Hasil CMT (.csv)
                </button>
              </div>
            )}
          </div>

          {canResetData && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset data"
              title="Kembalikan ke data awal"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-900 focus-visible:outline-2 focus-visible:outline-rose-700"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Reset</span>
            </button>
          )}

          <div
            className={`hidden items-center gap-2 rounded-lg border px-2.5 py-1 lg:flex ${
              currentUser.role === 'dokter'
                ? 'border-teal-200 bg-teal-50/70'
                : 'border-amber-200 bg-amber-50/70'
            }`}
          >
            <div className="leading-tight">
              <p className="max-w-[130px] truncate text-[11px] font-bold text-slate-900">
                {currentUser.name}
              </p>
              <p
                className={`text-[10px] font-bold ${
                  currentUser.role === 'dokter' ? 'text-teal-800' : 'text-amber-900'
                }`}
              >
                {currentUser.roleLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Keluar dari akun"
            title={`Keluar (${currentUser.name})`}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
