import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMqttTopic,
  generateIotPacket,
  IOT_SENSOR_NODES,
} from '../iotSimulator.ts';
import type { CowRecord } from '../../types/mastitis.ts';

const SAMPLE_COWS: CowRecord[] = [
  {
    id: 'C0693',
    name: 'C0693',
    group: 'Kandang A',
    lactationStage: 'Awal',
    latestReading: { tempC: 37.4, yieldL: 15.2, ecMsCm: 5.38, ph: 6.75 },
    lastUpdated: '2026-12-21T07:00:00Z',
    riskScore: 0.62,
    checkedToday: false,
    trend7d: [],
    cmtHistory: [],
  },
  {
    id: 'S01',
    name: 'S01',
    group: 'Kandang B',
    lactationStage: 'Puncak',
    latestReading: { tempC: 36.6, yieldL: 21.5, ecMsCm: 5.1, ph: 6.62 },
    lastUpdated: '2026-12-21T07:00:00Z',
    riskScore: 0.03,
    checkedToday: false,
    trend7d: [],
    cmtHistory: [],
  },
];

test('buildMqttTopic formats clean lowercase barn telemetry topic', () => {
  assert.equal(buildMqttTopic('Kandang A', 'C0693'), 'mastitis/kandang-a/C0693/telemetry');
});

test('generateIotPacket stays within valid milk sensor ranges across scenarios', () => {
  for (const scenario of ['normal', 'anomali', 'campuran'] as const) {
    for (let i = 0; i < 10; i++) {
      const pkt = generateIotPacket(SAMPLE_COWS, 0.091, scenario);
      assert.ok(pkt.tempC >= 30 && pkt.tempC <= 42);
      assert.ok(pkt.yieldL >= 0 && pkt.yieldL <= 40);
      assert.ok(pkt.ecMsCm >= 2 && pkt.ecMsCm <= 10);
      assert.ok(pkt.ph >= 6 && pkt.ph <= 7.5);
      assert.ok(pkt.riskScore >= 0.01 && pkt.riskScore <= 0.98);
      assert.ok(pkt.topic.startsWith('mastitis/'));
      assert.ok(pkt.batteryPct >= 60 && pkt.batteryPct <= 100);
      assert.ok(pkt.rssiDbm <= -35 && pkt.rssiDbm >= -90);
    }
  }
});

test('generateIotPacket produces elevated status for anomali and normal for normal scenario', () => {
  const normalPkt = generateIotPacket(SAMPLE_COWS, 0.091, 'normal', 'S01');
  assert.equal(normalPkt.cowId, 'S01');
  assert.equal(normalPkt.statusLabel, 'Tidak perlu tindakan');

  const anomalyPkt = generateIotPacket(SAMPLE_COWS, 0.091, 'anomali', 'C0693');
  assert.equal(anomalyPkt.cowId, 'C0693');
  assert.equal(anomalyPkt.statusLabel, 'Perlu cek CMT segera');
});

test('IOT_SENSOR_NODES defines 4 core milking sensor nodes', () => {
  assert.equal(IOT_SENSOR_NODES.length, 4);
});
