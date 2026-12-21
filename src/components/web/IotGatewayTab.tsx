import {
  Activity,
  BatteryCharging,
  Cpu,
  Pause,
  Play,
  Radio,
  Send,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  CowRecord,
  IotScenario,
  IotTelemetryPacket,
} from '../../types/mastitis.ts';
import { IOT_SENSOR_NODES } from '../../utils/iotSimulator.ts';

interface IotGatewayTabProps {
  cows: CowRecord[];
  isStreaming: boolean;
  intervalSec: number;
  scenario: IotScenario;
  targetCowId: string;
  packets: IotTelemetryPacket[];
  onToggleStream: () => void;
  onChangeInterval: (sec: number) => void;
  onChangeScenario: (scenario: IotScenario) => void;
  onChangeTargetCow: (cowId: string) => void;
  onSendOnePacket: () => void;
  onClearPackets: () => void;
  onInspectCow: (cowId: string) => void;
}

const SCENARIO_OPTIONS: { id: IotScenario; label: string; hint: string }[] = [
  { id: 'campuran', label: 'Campuran Realistis', hint: '~25% paket anomali' },
  { id: 'normal', label: 'Kondisi Normal', hint: 'Semua nilai di pita wajar' },
  { id: 'anomali', label: 'Anomali Tinggi', hint: 'Memicu peringatan cek CMT' },
];

export function IotGatewayTab({
  cows,
  isStreaming,
  intervalSec,
  scenario,
  targetCowId,
  packets,
  onToggleStream,
  onChangeInterval,
  onChangeScenario,
  onChangeTargetCow,
  onSendOnePacket,
  onClearPackets,
  onInspectCow,
}: IotGatewayTabProps) {
  const latest = packets[0] ?? null;
  const selectableCows = cows.filter((c) => !c.clinicalMeta).slice(0, 40);

  return (
    <div className="space-y-5">
      {/* Header status card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isStreaming
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-slate-100 text-slate-700'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isStreaming ? 'animate-pulse bg-emerald-600' : 'bg-slate-400'
                  }`}
                />
                {isStreaming ? 'Aliran Aktif' : 'Siaga (Dijeda)'}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                Mode Integrasi Virtual
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Gateway Sensor IoT Kandang
            </h2>
            <p className="max-w-2xl text-xs text-slate-600">
              Menghubungkan pembacaan 4 sensor susu ke antrean skrining dan notifikasi secara
              otomatis. Paket data dihasilkan secara virtual dari distribusi sensor Dataset 2
              untuk pengujian alur telemetri tanpa perangkat keras fisik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleStream}
              className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-sm transition ${
                isStreaming
                  ? 'bg-slate-800 hover:bg-slate-900'
                  : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              {isStreaming ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Jeda Aliran</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Mulai Aliran Otomatis</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onSendOnePacket}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border-2 border-teal-700 bg-teal-50 px-4 text-sm font-bold text-teal-900 transition hover:bg-teal-100"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Kirim 1 Paket Sekarang</span>
            </button>
          </div>
        </div>

        {/* Stream configuration */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="iot-scenario" className="block text-xs font-bold text-slate-700">
              Skenario Data Masuk
            </label>
            <select
              id="iot-scenario"
              value={scenario}
              onChange={(e) => onChangeScenario(e.target.value as IotScenario)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {SCENARIO_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.hint})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="iot-interval" className="block text-xs font-bold text-slate-700">
              Interval Pengiriman
            </label>
            <select
              id="iot-interval"
              value={intervalSec}
              onChange={(e) => onChangeInterval(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value={5}>Setiap 5 detik (Demo cepat)</option>
              <option value={10}>Setiap 10 detik</option>
              <option value={20}>Setiap 20 detik</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="iot-target-cow" className="block text-xs font-bold text-slate-700">
              Target Sapi (Opsional)
            </label>
            <select
              id="iot-target-cow"
              value={targetCowId}
              onChange={(e) => onChangeTargetCow(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="">Acak dari kawanan sensor susu</option>
              {selectableCows.map((cow) => (
                <option key={cow.id} value={cow.id}>
                  {cow.id} — {cow.group}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 4 Sensor nodes status */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {IOT_SENSOR_NODES.map((node) => (
          <div
            key={node.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <Cpu className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                <Radio className="h-3 w-3" aria-hidden="true" />
                Siap
              </span>
            </div>
            <p className="mt-2.5 text-sm font-extrabold text-slate-900">{node.name}</p>
            <p className="text-[11px] text-slate-600">{node.metric}</p>
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] font-semibold text-slate-500">
              <span>{node.protocol}</span>
              <span>{node.rangeLabel}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Latest MQTT JSON payload + Stream table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Payload preview */}
        <section className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-slate-100 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-300">
              <Activity className="h-4 w-4" aria-hidden="true" />
              <span>Payload Telemetri Terakhir</span>
            </h3>
            {latest && (
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Wifi className="h-3 w-3 text-teal-400" aria-hidden="true" />
                  {latest.rssiDbm} dBm
                </span>
                <span className="inline-flex items-center gap-1">
                  <BatteryCharging className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  {latest.batteryPct}%
                </span>
              </span>
            )}
          </div>

          {latest ? (
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3.5 text-[11px] leading-relaxed text-emerald-300">
{JSON.stringify(
  {
    topic: latest.topic,
    device_id: latest.deviceId,
    timestamp: latest.timestamp,
    metrics: {
      milk_temperature_c: latest.tempC,
      milk_yield_l: latest.yieldL,
      milk_conductivity_mscm: latest.ecMsCm,
      milk_ph: latest.ph,
    },
    screening_status: latest.statusLabel,
  },
  null,
  2
)}
            </pre>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
              Belum ada paket diterima. Klik <strong>Kirim 1 Paket Sekarang</strong> atau{' '}
              <strong>Mulai Aliran Otomatis</strong>.
            </div>
          )}
        </section>

        {/* Packet log table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Log Pembacaan Masuk ({packets.length})
            </h3>
            {packets.length > 0 && (
              <button
                type="button"
                onClick={onClearPackets}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bersihkan Log</span>
              </button>
            )}
          </div>

          {packets.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
              Pembacaan sensor yang masuk akan otomatis memperbarui status sapi, grafik tren 7
              hari, serta memicu notifikasi bila perlu cek CMT segera.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-2.5 py-2 font-bold">Waktu</th>
                    <th className="px-2.5 py-2 font-bold">Sapi</th>
                    <th className="px-2.5 py-2 text-right font-bold">Suhu</th>
                    <th className="px-2.5 py-2 text-right font-bold">L</th>
                    <th className="px-2.5 py-2 text-right font-bold">EC</th>
                    <th className="px-2.5 py-2 text-right font-bold">pH</th>
                    <th className="px-2.5 py-2 font-bold">Status</th>
                    <th className="px-2.5 py-2 text-right font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-900">
                  {packets.map((pkt) => {
                    const badge =
                      pkt.statusLabel === 'Perlu cek CMT segera'
                        ? 'border-rose-300 bg-rose-100 text-rose-900'
                        : pkt.statusLabel === 'Perlu cek CMT'
                          ? 'border-amber-300 bg-amber-100 text-amber-950'
                          : 'border-emerald-300 bg-emerald-100 text-emerald-900';
                    return (
                      <tr key={pkt.id}>
                        <td className="whitespace-nowrap px-2.5 py-2 text-slate-600">
                          {new Date(pkt.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="px-2.5 py-2 font-extrabold">{pkt.cowId}</td>
                        <td className="px-2.5 py-2 text-right">{pkt.tempC.toFixed(1)}°</td>
                        <td className="px-2.5 py-2 text-right">{pkt.yieldL.toFixed(1)}</td>
                        <td className="px-2.5 py-2 text-right">{pkt.ecMsCm.toFixed(2)}</td>
                        <td className="px-2.5 py-2 text-right">{pkt.ph.toFixed(2)}</td>
                        <td className="px-2.5 py-2">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge}`}
                          >
                            {pkt.statusLabel}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectCow(pkt.cowId)}
                            className="rounded-lg border border-teal-700 px-2 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
