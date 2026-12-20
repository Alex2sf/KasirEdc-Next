'use client';

import {
  IconAlertCircle,
  IconArrowsExchange,
  IconBarcode,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMoon,
  IconShieldLock,
  IconSun,
  IconUser,
} from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { FormEvent, useEffect, useState } from 'react';
import { API_BASE, apiFetch, AuthUser, saveAuthSession } from '@/lib/api';

type ApiStatus = 'checking' | 'online' | 'offline';

export default function LoginPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    setMounted(true);

    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_BASE}/health`, {
          headers: { Accept: 'application/json' },
        });
        if (!active) return;
        setApiStatus(res.ok ? 'online' : 'offline');
      } catch {
        if (!active) return;
        setApiStatus('offline');
      }
    };

    checkHealth();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ username: username.trim(), password }),
        },
      );
      saveAuthSession(res.accessToken, res.user);
      router.replace('/');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Login gagal, periksa akun Anda.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-12">
      {/* Left Brand & Operational Brief Panel */}
      <section className="relative flex flex-col justify-between bg-[#0F4C81] px-6 py-8 text-white dark:bg-slate-900 dark:border-r dark:border-slate-800 sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-lg font-bold tracking-tight text-white">
              SHANTI BASRI CELL
            </span>

            {/* Real API Connection Status (functional dot backed by /api/v1/health) */}
            <div
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-50"
              aria-live="polite"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  apiStatus === 'online'
                    ? 'bg-emerald-400'
                    : apiStatus === 'offline'
                      ? 'bg-red-400'
                      : 'bg-amber-300'
                }`}
              />
              <span>
                {apiStatus === 'online'
                  ? 'Server Kasir Terhubung'
                  : apiStatus === 'offline'
                    ? 'Server Kasir Tidak Terjangkau'
                    : 'Memeriksa Koneksi Server...'}
              </span>
            </div>
          </div>

          <div className="mt-8 lg:mt-16">
            <h1 className="text-2xl font-bold leading-snug tracking-tight text-white sm:text-3xl">
              Pembukuan Agen BRILink, PPOB, dan Kasir Konter dalam Satu Layar.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-blue-100/90 dark:text-slate-300">
              Pencatatan mutasi saldo bank, perhitungan tarif admin otomatis, penjualan barcode, serta rekonsiliasi laci kas harian.
            </p>
          </div>

          <div className="mt-8 hidden space-y-4 border-t border-white/15 pt-7 lg:block dark:border-slate-800">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-100 dark:bg-slate-800 dark:text-blue-400">
                <IconArrowsExchange className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Mutasi Saldo & Tarif Admin Otomatis
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-blue-100/80 dark:text-slate-400">
                  Setor tunai, tarik tunai, transfer, dan PPOB langsung memotong atau menambah saldo rekening serta laci kas.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-100 dark:bg-slate-800 dark:text-blue-400">
                <IconBarcode className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Kasir Fisik Barcode & Kontrol Stok
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-blue-100/80 dark:text-slate-400">
                  Scan barang konter instan dengan pemantauan HPP, profit bersih, tambah stok, dan stock opname.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-100 dark:bg-slate-800 dark:text-blue-400">
                <IconShieldLock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Pemisahan Hak Akses Pegawai
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-blue-100/80 dark:text-slate-400">
                  Wewenang terpisah antara Owner, Admin Saldo & Stok, dan Kasir Operasional dengan proteksi PIN otorisasi.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 hidden border-t border-white/15 pt-4 text-xs text-blue-100/75 lg:flex lg:items-center lg:justify-between dark:border-slate-800 dark:text-slate-400">
          <span>Operasional Internal Konter</span>
          <span>Zona Waktu WIB (UTC+7)</span>
        </div>
      </section>

      {/* Right Sign-In Workspace */}
      <section className="flex flex-col justify-between px-4 py-8 sm:px-10 lg:col-span-7 lg:px-16 lg:py-10">
        <div className="flex justify-end">
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Ganti mode siang atau malam"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <IconSun className="h-4 w-4 text-amber-400" />
              ) : (
                <IconMoon className="h-4 w-4 text-slate-600" />
              )}
              <span>{theme === 'dark' ? 'Mode Siang' : 'Mode Malam'}</span>
            </button>
          )}
        </div>

        <div className="mx-auto my-8 w-full max-w-md">
          <div className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
                Masuk ke Akun Kerja
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Gunakan username dan password sesuai jabatan Anda di sistem kasir.
              </p>
            </div>

            {apiStatus === 'offline' && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Backend Laravel belum merespons. Pastikan Apache dan MySQL di Laragon sudah menyala sebelum login.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Username
                </label>
                <div className="relative">
                  <IconUser className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username pegawai"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Password
                </label>
                <div className="relative">
                  <IconLock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <IconEyeOff className="h-4 w-4" />
                    ) : (
                      <IconEye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full min-h-[46px] rounded-lg bg-[#0F4C81] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0c3d68] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                {loading ? 'Memverifikasi sesi...' : 'Masuk ke Kasir'}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Lupa password atau butuh akun kasir baru? Hubungi <strong>Owner</strong> untuk reset melalui menu <em>Kelola User &amp; Role</em>.
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          SHANTI BASRI CELL &middot; Sistem Manajemen Agen BRILink &amp; Konter
        </div>
      </section>
    </div>
  );
}
