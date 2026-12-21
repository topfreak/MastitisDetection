import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  Stethoscope,
  User,
  UserPlus,
} from 'lucide-react';
import type { AuthUser, StoredAccount, UserRole } from '../types/mastitis.ts';
import {
  authenticate,
  loadAccounts,
  registerAccount,
  saveAccounts,
} from '../utils/auth.ts';

interface LoginViewProps {
  onLogin: (user: AuthUser) => void;
}

type AuthMode = 'login' | 'register';

export function LoginView({ onLogin }: LoginViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [accounts, setAccounts] = useState<StoredAccount[]>([]);
  const [ready, setReady] = useState(false);

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('petugas');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    loadAccounts().then((loaded) => {
      if (!active) return;
      setAccounts(loaded);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await authenticate(username, password, accounts);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onLogin(result.user);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await registerAccount(
        {
          name: regName,
          username: regUsername,
          role: regRole,
          password: regPassword,
          confirmPassword: regConfirm,
        },
        accounts
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      saveAccounts(result.accounts);
      setAccounts(result.accounts);
      onLogin(result.user);
    } finally {
      setSubmitting(false);
    }
  };

  const fillQuickAccount = (u: string, p: string) => {
    setMode('login');
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50/40 to-slate-100 px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Brand header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-lg font-extrabold text-white shadow-md">
            MD
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
            Mastitis Detection
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Sistem Pemantauan &amp; Skrining Awal Sapi Perah · Kelompok 3 — AMIKOM
          </p>
        </div>

        {/* Auth card */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          {/* Tab switch */}
          <div
            role="tablist"
            aria-label="Mode autentikasi"
            className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition ${
                mode === 'login'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Masuk</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition ${
                mode === 'register'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Daftar Akun</span>
            </button>
          </div>

          <div className="p-6">
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-slate-800"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username"
                      className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white pl-10 pr-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-slate-800"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white pl-10 pr-11 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!ready || submitting}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Memeriksa...' : 'Masuk ke Sistem'}</span>
                </button>

                {/* Quick account fill */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-bold text-slate-700">
                    Akses cepat akun awal (klik untuk mengisi):
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => fillQuickAccount('dokter', 'dokter123')}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-2.5 text-xs font-bold text-teal-900 hover:bg-teal-50"
                    >
                      <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dokter Hewan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fillQuickAccount('petugas', 'petugas123')}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Petugas Kandang</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label htmlFor="reg-name" className="block text-xs font-bold text-slate-800">
                    Nama Lengkap
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="mis. drh. Andi Wijaya"
                    className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-username"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="mis. andi_vet"
                      className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="reg-role" className="block text-xs font-bold text-slate-800">
                      Peran
                    </label>
                    <select
                      id="reg-role"
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="petugas">Petugas Kandang</option>
                      <option value="dokter">Dokter Hewan</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Kata Sandi
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-confirm"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Konfirmasi Sandi
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Ulangi sandi"
                      className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!ready || submitting}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-900 disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Membuat akun...' : 'Buat Akun & Masuk'}</span>
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
          <span>Kata sandi disimpan sebagai hash SHA-256 lokal di perangkat Anda.</span>
        </p>
      </div>
    </div>
  );
}
