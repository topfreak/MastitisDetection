export type RiskActionLabel =
  | 'Perlu cek CMT segera'
  | 'Perlu cek CMT'
  | 'Tidak perlu tindakan';

export type SyncStatus = 'Tersinkron' | 'Menunggu' | 'Gagal';

export type ViewMode = 'mobile' | 'web';

export type MobileTab = 'hari-ini' | 'kawanan' | 'input' | 'riwayat';

export type MobileScreen = 'M1' | 'M2' | 'M3' | 'M4' | 'kawanan' | 'riwayat';

export type WebTab = 'W4' | 'ringkasan-v4' | 'kawanan' | 'prioritas' | 'riwayat' | 'iot' | 'logs';

export type CMTScore = 'Neg' | 'Trace' | '1' | '2' | '3';

export type QuarterKey = 'FL' | 'FR' | 'RL' | 'RR';

export type FollowUpAction =
  | 'Pantau'
  | 'Hubungi dokter hewan'
  | 'Observasi ulang besok'
  | 'Jadwalkan pemeriksaan / terapi';

export interface MilkReadingInput {
  tempC: number;
  yieldL: number;
  ecMsCm: number;
  ph: number;
}

export type MilkingSession = 'Pagi' | 'Sore';

export interface MilkReading extends MilkReadingInput {
  id: string;
  cowId: string;
  date: string; // YYYY-MM-DD
  session?: MilkingSession;
  recordedAt: string; // ISO string
  riskScore: number; // 0..1
  syncState: SyncStatus;
}

export interface TrendPoint {
  date: string; // MM-DD or YYYY-MM-DD
  label: string;
  tempC: number;
  yieldL: number;
  ecMsCm: number;
  ph: number;
}

export interface CMTRecord {
  id: string;
  cowId: string;
  recordedAt: string; // ISO string
  quarters: Record<QuarterKey, CMTScore>;
  followUp: FollowUpAction;
  note: string;
  syncState: SyncStatus;
}

export type CsvDatasetFormat = 'template' | 'milk-dataset' | 'clinical-dataset';

export interface ClinicalMeta {
  breed: string;
  monthsPostpartum: number;
  previousMastitis: number;
  temperatureRaw: number;
  hardness: number;
  pain: number;
  milkVisibility: number;
  quarterMax: Record<QuarterKey, number>;
  sourceDay?: number;
}

export interface MilkDatasetMeta {
  scc?: number;
  clotting?: number;
  sourceDay?: number;
}

export interface CowRecord {
  id: string;
  name: string;
  group: string;
  lactationStage: string;
  dataSource?: CsvDatasetFormat;
  latestReading: MilkReadingInput;
  clinicalMeta?: ClinicalMeta;
  milkMeta?: MilkDatasetMeta;
  lastUpdated: string; // ISO string
  riskScore: number; // 0..1
  checkedToday: boolean;
  trend7d: TrendPoint[];
  cmtHistory: CMTRecord[];
}

export interface ReasonFactor {
  id: string;
  label: string;
  direction: 'up' | 'down';
  /** Qualitative relative strength 1..100 for bar width only — never rendered as raw SHAP value */
  relativeWidth: number;
  note: string;
}

export interface ThresholdPreset {
  id: string;
  label: string;
  shortLabel: string;
  threshold: number;
  description: string;
}

export interface CostSimulationResult {
  threshold: number;
  totalCases: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  recall: number;
  precision: number;
  checkLoad: number;
  totalCost: number;
  costPer100: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  changedBy: string;
  previousThreshold: number;
  newThreshold: number;
  costFN: number;
  costFP: number;
  note: string;
}

export interface AlarmSummary {
  headline: string;
  body: string;
  primaryCowId: string | null;
  immediateCount: number;
  moderateCount: number;
}

export interface AppSettings {
  costFN: number;
  costFP: number;
  activeThreshold: number;
  changedBy: string;
}

export interface AppState {
  version: number;
  viewMode: ViewMode;
  syncStatus: SyncStatus;
  lastSyncedAt?: string | null;
  snoozedUntil: string | null;
  cows: CowRecord[];
  readingsLog: MilkReading[];
  cmtLog: CMTRecord[];
  settings: AppSettings;
  auditLog: AuditLogEntry[];
}

export type UserRole = 'dokter' | 'petugas';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  createdAt: string;
}

export interface StoredAccount extends AuthUser {
  salt: string;
  passwordHash: string;
}

export interface AuthSession {
  user: AuthUser;
  loggedInAt: string;
}

export type IotScenario = 'campuran' | 'normal' | 'anomali';

export interface IotTelemetryPacket {
  id: string;
  deviceId: string;
  topic: string;
  cowId: string;
  group: string;
  timestamp: string;
  tempC: number;
  yieldL: number;
  ecMsCm: number;
  ph: number;
  riskScore: number;
  statusLabel: RiskActionLabel;
  rssiDbm: number;
  batteryPct: number;
}
