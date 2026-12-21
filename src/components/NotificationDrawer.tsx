import { useState } from 'react';
import { Bell, BellRing, Clock, Eye, X } from 'lucide-react';
import type { AlarmSummary } from '../types/mastitis.ts';

interface NotificationDrawerProps {
  open: boolean;
  alarm: AlarmSummary;
  snoozedUntil: string | null;
  onClose: () => void;
  onOpenDetail: (cowId: string) => void;
  onSnooze12h: () => void;
}

export function NotificationDrawer({
  open,
  alarm,
  snoozedUntil,
  onClose,
  onOpenDetail,
  onSnooze12h,
}: NotificationDrawerProps) {
  const [browserNotifMsg, setBrowserNotifMsg] = useState<string | null>(null);

  if (!open) return null;

  const isSnoozed = snoozedUntil ? new Date(snoozedUntil).getTime() > Date.now() : false;
  const snoozeText = snoozedUntil
    ? new Date(snoozedUntil).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const canUseBrowserNotif = typeof window !== 'undefined' && 'Notification' in window;

  const handleSendBrowserNotification = async () => {
    if (!canUseBrowserNotif) {
      setBrowserNotifMsg('Browser ini tidak mendukung notifikasi sistem.');
      return;
    }
    try {
      let permission = Notification.permission;
      if (permission === 'default') {
        permission = await Notification.requestPermission();
      }
      if (permission === 'granted') {
        new Notification(alarm.headline, {
          body: alarm.body,
          tag: 'mastitis-detection-alarm',
        });
        setBrowserNotifMsg('Notifikasi sistem berhasil dikirim ke perangkat Anda.');
      } else {
        setBrowserNotifMsg('Izin notifikasi ditolak di pengaturan browser.');
      }
    } catch {
      setBrowserNotifMsg('Gagal menampilkan notifikasi sistem pada browser ini.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-16 sm:items-center sm:pt-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alarm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-800">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="alarm-dialog-title" className="text-base font-bold text-slate-900">
                Notifikasi Alarm Kandang
              </h2>
              <p className="text-xs text-slate-600">Ringkasan prioritas pemeriksaan CMT</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Push banner */}
          <div className="rounded-2xl border-2 border-rose-200 bg-rose-50 p-4">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-rose-900">
              <span>Mastitis Detection · Sekarang</span>
              <span className="rounded-full border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-bold text-rose-900">
                Prioritas
              </span>
            </div>
            <p className="text-lg font-extrabold text-slate-900">{alarm.headline}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{alarm.body}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl border border-rose-200 bg-white p-3">
              <p className="text-2xl font-extrabold text-rose-800">{alarm.immediateCount}</p>
              <p className="text-xs font-semibold text-slate-700">Perlu cek CMT segera</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white p-3">
              <p className="text-2xl font-extrabold text-amber-900">{alarm.moderateCount}</p>
              <p className="text-xs font-semibold text-slate-700">Perlu cek CMT</p>
            </div>
          </div>

          {isSnoozed && snoozeText && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-3 py-2.5 text-xs font-medium text-slate-800">
              <Clock className="h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
              <span>Pengingat sebelumnya ditunda sampai {snoozeText}.</span>
            </div>
          )}

          {browserNotifMsg && (
            <p className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-950">
              {browserNotifMsg}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            {alarm.primaryCowId && (
              <button
                type="button"
                onClick={() => onOpenDetail(alarm.primaryCowId!)}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900"
              >
                <Eye className="h-5 w-5" aria-hidden="true" />
                <span>Buka detail ({alarm.primaryCowId})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSnooze12h}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>Ingatkan nanti (+12 jam)</span>
            </button>
            {canUseBrowserNotif && (
              <button
                type="button"
                onClick={handleSendBrowserNotification}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-xs font-bold text-slate-800 transition hover:bg-slate-200"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span>Kirim ke Notifikasi Sistem Browser</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
