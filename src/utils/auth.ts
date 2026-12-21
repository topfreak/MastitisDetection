import type {
  AuthSession,
  AuthUser,
  StoredAccount,
  UserRole,
  WebTab,
} from '../types/mastitis.ts';

export const ACCOUNTS_STORAGE_KEY = 'mastitis_detection_accounts_v1';
export const SESSION_STORAGE_KEY = 'mastitis_detection_session_v1';

export interface RolePermissions {
  canViewKawanan: boolean;
  canInputReading: boolean;
  canRecordCmt: boolean;
  canAddCow: boolean;
  canExportCsv: boolean;
  canPrintReport: boolean;
  canImportCsv: boolean;
  canDeleteCow: boolean;
  canEditThresholds: boolean;
  canViewModelEval: boolean;
  canManageIot: boolean;
  canViewAllLogs: boolean;
  canResetData: boolean;
  allowedWebTabs: WebTab[];
}

export function getRolePermissions(role: UserRole): RolePermissions {
  if (role === 'dokter') {
    return {
      canViewKawanan: true,
      canInputReading: true,
      canRecordCmt: true,
      canAddCow: true,
      canExportCsv: true,
      canPrintReport: true,
      canImportCsv: true,
      canDeleteCow: true,
      canEditThresholds: true,
      canViewModelEval: true,
      canManageIot: true,
      canViewAllLogs: true,
      canResetData: true,
      allowedWebTabs: ['kawanan', 'iot', 'W4', 'logs', 'ringkasan-v4'],
    };
  }
  return {
    canViewKawanan: true,
    canInputReading: true,
    canRecordCmt: true,
    canAddCow: true,
    canExportCsv: true,
    canPrintReport: true,
    canImportCsv: false,
    canDeleteCow: false,
    canEditThresholds: false,
    canViewModelEval: false,
    canManageIot: false,
    canViewAllLogs: false,
    canResetData: false,
    allowedWebTabs: ['prioritas', 'kawanan', 'riwayat'],
  };
}

export function getDefaultWebTab(role: UserRole): WebTab {
  return role === 'dokter' ? 'kawanan' : 'prioritas';
}

export function getRoleLabel(role: UserRole): string {
  return role === 'dokter' ? 'Dokter Hewan' : 'Petugas Kandang';
}

export function toPublicUser(account: StoredAccount): AuthUser {
  return {
    id: account.id,
    username: account.username,
    name: account.name,
    role: account.role,
    roleLabel: account.roleLabel,
    createdAt: account.createdAt,
  };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt(length = 16): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Computes a salted SHA-256 hex digest using the Web Crypto API.
 * Used for client-side localStorage authentication (Rp0 frontend-only stack).
 * Note: For multi-user internet-facing production deployments, pair with a
 * server-side identity provider.
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function createDefaultAccounts(): Promise<StoredAccount[]> {
  const now = new Date().toISOString();
  const dokterSalt = generateSalt();
  const petugasSalt = generateSalt();

  const [dokterHash, petugasHash] = await Promise.all([
    hashPassword('dokter123', dokterSalt),
    hashPassword('petugas123', petugasSalt),
  ]);

  return [
    {
      id: 'user-dokter',
      username: 'dokter',
      name: 'drh. Rina Pratama',
      role: 'dokter',
      roleLabel: getRoleLabel('dokter'),
      createdAt: now,
      salt: dokterSalt,
      passwordHash: dokterHash,
    },
    {
      id: 'user-petugas',
      username: 'petugas',
      name: 'Budi Santoso',
      role: 'petugas',
      roleLabel: getRoleLabel('petugas'),
      createdAt: now,
      salt: petugasSalt,
      passwordHash: petugasHash,
    },
  ];
}

export function saveAccounts(accounts: StoredAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Abaikan jika penyimpanan penuh
  }
}

export async function loadAccounts(): Promise<StoredAccount[]> {
  if (typeof window === 'undefined') {
    return createDefaultAccounts();
  }
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].passwordHash) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default accounts
  }
  const seeded = await createDefaultAccounts();
  saveAccounts(seeded);
  return seeded;
}

export async function authenticate(
  username: string,
  password: string,
  accounts: StoredAccount[]
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser || !password) {
    return { ok: false, error: 'Username dan kata sandi wajib diisi.' };
  }

  const found = accounts.find((a) => a.username.toLowerCase() === cleanUser);
  if (!found) {
    return { ok: false, error: 'Username atau kata sandi tidak sesuai.' };
  }

  const candidateHash = await hashPassword(password, found.salt);
  if (candidateHash !== found.passwordHash) {
    return { ok: false, error: 'Username atau kata sandi tidak sesuai.' };
  }

  return { ok: true, user: toPublicUser(found) };
}

export interface RegisterPayload {
  username: string;
  name: string;
  role: UserRole;
  password: string;
  confirmPassword: string;
}

export async function registerAccount(
  payload: RegisterPayload,
  accounts: StoredAccount[]
): Promise<
  | { ok: true; account: StoredAccount; user: AuthUser; accounts: StoredAccount[] }
  | { ok: false; error: string }
> {
  const cleanName = payload.name.trim();
  const cleanUser = payload.username.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Nama lengkap minimal 2 karakter.' };
  }
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
    return {
      ok: false,
      error: 'Username 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
    };
  }
  if (accounts.some((a) => a.username.toLowerCase() === cleanUser)) {
    return { ok: false, error: `Username "${cleanUser}" sudah digunakan.` };
  }
  if (payload.password.length < 6) {
    return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
  }
  if (payload.password !== payload.confirmPassword) {
    return { ok: false, error: 'Konfirmasi kata sandi tidak cocok.' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(payload.password, salt);
  const account: StoredAccount = {
    id: `user-${Date.now()}`,
    username: cleanUser,
    name: cleanName,
    role: payload.role,
    roleLabel: getRoleLabel(payload.role),
    createdAt: new Date().toISOString(),
    salt,
    passwordHash,
  };

  const nextAccounts = [...accounts, account];
  return {
    ok: true,
    account,
    user: toPublicUser(account),
    accounts: nextAccounts,
  };
}

export function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.username || !parsed?.user?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Abaikan jika penyimpanan penuh
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // No-op
  }
}
