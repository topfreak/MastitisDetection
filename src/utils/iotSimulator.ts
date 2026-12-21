import type {
  CowRecord,
  IotScenario,
  IotTelemetryPacket,
} from '../types/mastitis.ts';
import { classifyRisk, computeRiskScore } from './decisionEngine.ts';

export interface IotSensorNode {
  id: string;
  name: string;
  metric: string;
  protocol: string;
  rangeLabel: string;
}

export const IOT_SENSOR_NODES: IotSensorNode[] = [
  {
    id: 'NODE-TEMP-01',
    name: 'Sensor Suhu Susu',
    metric: 'Suhu inline (°C)',
    protocol: 'MQTT / ESP32',
    rangeLabel: '30–42 °C',
  },
  {
    id: 'NODE-FLOW-02',
    name: 'Meter Produksi Susu',
    metric: 'Volume perah (L)',
    protocol: 'MQTT / ESP32',
    rangeLabel: '0–40 L',
  },
  {
    id: 'NODE-EC-03',
    name: 'Probe Konduktivitas (EC)',
    metric: 'Hantaran listrik (mS/cm)',
    protocol: 'MQTT / RS485',
    rangeLabel: '2–10 mS/cm',
  },
  {
    id: 'NODE-PH-04',
    name: 'Sensor pH Susu',
    metric: 'Keasaman (pH)',
    protocol: 'MQTT / RS485',
    rangeLabel: '6,0–7,5 pH',
  },
];

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function round(val: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function buildMqttTopic(group: string, cowId: string): string {
  const slug = group
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `mastitis/${slug || 'kandang'}/${cowId}/telemetry`;
}

/**
 * Generates a realistic simulated IoT milk-sensor packet aligned with Dataset 2 ranges.
 * Used strictly for virtual gateway integration demos when physical sensors are not attached.
 */
export function generateIotPacket(
  cows: CowRecord[],
  activeThreshold: number,
  scenario: IotScenario = 'campuran',
  preferredCowId?: string
): IotTelemetryPacket {
  const pool = cows.filter((c) => !c.clinicalMeta);
  const candidates = pool.length > 0 ? pool : cows;
  const chosen =
    (preferredCowId ? candidates.find((c) => c.id === preferredCowId) : undefined) ??
    candidates[Math.floor(Math.random() * candidates.length)] ??
    cows[0];

  const isAnomaly =
    scenario === 'anomali'
      ? true
      : scenario === 'normal'
        ? false
        : Math.random() < 0.25;

  const tempC = round(
    clamp(isAnomaly ? randBetween(37.6, 39.2) : randBetween(35.8, 36.8), 30, 42),
    2
  );
  const yieldL = round(
    clamp(isAnomaly ? randBetween(7.5, 14.2) : randBetween(19.0, 25.5), 0, 40),
    1
  );
  const ecMsCm = round(
    clamp(isAnomaly ? randBetween(5.9, 7.6) : randBetween(4.4, 5.15), 2, 10),
    2
  );
  const ph = round(
    clamp(isAnomaly ? randBetween(6.78, 7.08) : randBetween(6.5, 6.66), 6.0, 7.5),
    2
  );

  const riskScore = computeRiskScore({ tempC, yieldL, ecMsCm, ph });
  const statusLabel = classifyRisk(riskScore, activeThreshold);
  const timestamp = new Date().toISOString();

  return {
    id: `pkt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    deviceId: `GW-MILK-${chosen.id.slice(-3).padStart(3, '0')}`,
    topic: buildMqttTopic(chosen.group, chosen.id),
    cowId: chosen.id,
    group: chosen.group,
    timestamp,
    tempC,
    yieldL,
    ecMsCm,
    ph,
    riskScore,
    statusLabel,
    rssiDbm: Math.round(randBetween(-72, -46)),
    batteryPct: Math.round(randBetween(74, 99)),
  };
}
