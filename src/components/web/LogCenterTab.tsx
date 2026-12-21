import { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Download,
  Droplets,
  History,
  Radio,
  Search,
} from 'lucide-react';
import type {
  AuditLogEntry,
  CMTRecord,
  IotTelemetryPacket,
  MilkReading,
} from '../../types/mastitis.ts';
import { formatDecimalID, formatRupiah } from '../../utils/decisionEngine.ts';

interface LogCenterTabProps {
  cmtLog: CMTRecord[];
  readingsLog: MilkReading[];
  iotPackets: IotTelemetryPacket[];
  auditLog: AuditLogEntry[];
  onInspectCow: (cowId: string) => void;
  onExportReadingsCsv: () => void;
  onExportCmtCsv: () => void;
}

type LogSubTab = 'cmt' | 'readings' | 'iot' | 'audit';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LogCenterTab({
  cmtLog,
  readingsLog,
  iotPackets,
  auditLog,
  onInspectCow,
  onExportReadingsCsv,
  onExportCmtCsv,
}: LogCenterTabProps) {
  const [subTab, setSubTab] = useState<LogSubTab>('cmt');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const filteredCmt = useMemo(
    () =>
      cmtLog.filter(
        (item) =>
          !q ||
          item.cowId.toLowerCase().includes(q) ||
          item.followUp.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q)
      ),
    [cmtLog, q]
  );

  const filteredReadings = useMemo(
    () =>
      readingsLog.filter(
        (item) =>
          !q ||
          item.cowId.toLowerCase().includes(q) ||
          (item.session ?? 'Pagi').toLowerCase().includes(q) ||
          item.syncState.toLowerCase().includes(q)
      ),
    [readingsLog, q]
  );

  const filteredIot = useMemo(
    () =>
      iotPackets.filter(
        (pkt) =>
          !q ||
          pkt.cowId.toLowerCase().includes(q) ||
          pkt.topic.toLowerCase().includes(q) ||
          pkt.statusLabel.toLowerCase().includes(q)
      ),
    [iotPackets, q]
  );

  const filteredAudit = useMemo(
    () =>
      auditLog.filter(
        (entry) =>
          !q ||
          entry.changedBy.toLowerCase().includes(q) ||
          entry.note.toLowerCase().includes(q)
      ),
    [auditLog, q]
  );

  const cards: {
    id: LogSubTab;
    label: string;
    count: number;
    icon: typeof History;
    hint: string;
  }[] = [
    {
      id: 'cmt',
      label: 'Hasil CMT',
      count: cmtLog.length,
      icon: ClipboardCheck,
      hint: 'Pemeriksaan 4 kuartir',
    },
    {
      id: 'readings',
      label: 'Input Susu',
      count: readingsLog.length,
      icon: Droplets,
      hint: 'Manual, CSV & sensor',
    },
    {
      id: 'iot',
      label: 'Sensor IoT',
      count: iotPackets.length,
      icon: Radio,
      hint: 'Telemetri sesi aktif',
    },
    {
      id: 'audit',
      label: 'Audit Ambang',
      count: auditLog.length,
      icon: History,
      hint: 'Riwayat perubahan W4',
    },
  ];

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Pusat Log &amp; Riwayat</h2>
          <p className="text-xs text-slate-600">
            Seluruh catatan pemeriksaan CMT, input susu harian, telemetri IoT, dan perubahan
            ambang dalam satu tempat.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportCmtCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV CMT</span>
          </button>
          <button
            type="button"
            onClick={onExportReadingsCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV Input Susu</span>
          </button>
        </div>
      </div>

      {/* Summary selector cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ id, label, count, icon: Icon, hint }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              aria-pressed={active}
              className={`rounded-2xl border-2 p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                active
                  ? 'border-teal-700 bg-teal-50/70 text-teal-950 shadow-sm'
                  : 'border-slate-200 bg-slate-50/60 text-slate-900 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{label}</span>
                <Icon
                  className={`h-4 w-4 ${active ? 'text-teal-800' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-2xl font-extrabold">{count}</p>
              <p className="text-[11px] text-slate-600">{hint}</p>
            </button>
          );
        })}
      </div>

      {/* Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari ID sapi, nama petugas, tindak lanjut, atau catatan..."
            aria-label="Cari di log"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </label>
        {subTab === 'iot' && (
          <span className="text-[11px] text-slate-500">
            Menampilkan maks. 20 paket telemetri terbaru dari sesi aktif.
          </span>
        )}
      </div>

      {/* Tables per subTab */}
      <div className="overflow-x-auto">
        {subTab === 'cmt' && (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">ID Sapi</th>
                <th className="px-3 py-2.5 font-bold">Skor Kuartir (FL/FR/RL/RR)</th>
                <th className="px-3 py-2.5 font-bold">Tindak Lanjut</th>
                <th className="px-3 py-2.5 font-bold">Catatan</th>
                <th className="px-3 py-2.5 font-bold">Sinkron</th>
                <th className="no-print px-3 py-2.5 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {filteredCmt.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {formatTime(item.recordedAt)}
                  </td>
                  <td className="px-3 py-2.5 font-extrabold">{item.cowId}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-semibold">
                    {item.quarters.FL} / {item.quarters.FR} / {item.quarters.RL} /{' '}
                    {item.quarters.RR}
                  </td>
                  <td className="px-3 py-2.5">{item.followUp}</td>
                  <td className="max-w-[220px] truncate px-3 py-2.5 text-slate-600">
                    {item.note || '—'}
                  </td>
                  <td className="px-3 py-2.5">{item.syncState}</td>
                  <td className="no-print px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectCow(item.cowId)}
                      className="rounded-lg border border-teal-700 px-2.5 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
              {filteredCmt.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                    Belum ada catatan hasil CMT yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'readings' && (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">Sesi</th>
                <th className="px-3 py-2.5 font-bold">ID Sapi</th>
                <th className="px-3 py-2.5 text-right font-bold">Suhu (°C)</th>
                <th className="px-3 py-2.5 text-right font-bold">Produksi (L)</th>
                <th className="px-3 py-2.5 text-right font-bold">EC (mS/cm)</th>
                <th className="px-3 py-2.5 text-right font-bold">pH</th>
                <th className="px-3 py-2.5 font-bold">Sinkron</th>
                <th className="no-print px-3 py-2.5 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {filteredReadings.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {formatTime(item.recordedAt)}
                  </td>
                  <td className="px-3 py-2.5">{item.session ?? 'Pagi'}</td>
                  <td className="px-3 py-2.5 font-extrabold">{item.cowId}</td>
                  <td className="px-3 py-2.5 text-right">{item.tempC.toFixed(1)}</td>
                  <td className="px-3 py-2.5 text-right">{item.yieldL.toFixed(1)}</td>
                  <td className="px-3 py-2.5 text-right">{item.ecMsCm.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right">{item.ph.toFixed(2)}</td>
                  <td className="px-3 py-2.5">{item.syncState}</td>
                  <td className="no-print px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectCow(item.cowId)}
                      className="rounded-lg border border-teal-700 px-2.5 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
              {filteredReadings.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                    Belum ada catatan input susu yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'iot' && (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">Topik MQTT</th>
                <th className="px-3 py-2.5 font-bold">ID Sapi</th>
                <th className="px-3 py-2.5 text-right font-bold">Suhu</th>
                <th className="px-3 py-2.5 text-right font-bold">L</th>
                <th className="px-3 py-2.5 text-right font-bold">EC</th>
                <th className="px-3 py-2.5 text-right font-bold">pH</th>
                <th className="px-3 py-2.5 font-bold">Status Skrining</th>
                <th className="no-print px-3 py-2.5 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {filteredIot.map((pkt) => (
                <tr key={pkt.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {formatTime(pkt.timestamp)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                    {pkt.topic}
                  </td>
                  <td className="px-3 py-2.5 font-extrabold">{pkt.cowId}</td>
                  <td className="px-3 py-2.5 text-right">{pkt.tempC.toFixed(1)}°</td>
                  <td className="px-3 py-2.5 text-right">{pkt.yieldL.toFixed(1)}</td>
                  <td className="px-3 py-2.5 text-right">{pkt.ecMsCm.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right">{pkt.ph.toFixed(2)}</td>
                  <td className="px-3 py-2.5">{pkt.statusLabel}</td>
                  <td className="no-print px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectCow(pkt.cowId)}
                      className="rounded-lg border border-teal-700 px-2.5 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
              {filteredIot.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                    Belum ada paket telemetri IoT pada sesi ini. Jalankan aliran dari tab{' '}
                    <strong>Sensor IoT</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'audit' && (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Waktu</th>
                <th className="px-3 py-2.5 font-bold">Diubah oleh</th>
                <th className="px-3 py-2.5 font-bold">Ambang (Lama → Baru)</th>
                <th className="px-3 py-2.5 font-bold">C_FN</th>
                <th className="px-3 py-2.5 font-bold">C_FP</th>
                <th className="px-3 py-2.5 font-bold">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {filteredAudit.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {formatTime(entry.timestamp)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{entry.changedBy}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-bold">
                    {formatDecimalID(entry.previousThreshold, 3)} →{' '}
                    <span className="text-teal-800">
                      {formatDecimalID(entry.newThreshold, 3)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {formatRupiah(entry.costFN)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {formatRupiah(entry.costFP)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{entry.note}</td>
                </tr>
              ))}
              {filteredAudit.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                    Belum ada perubahan ambang yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
