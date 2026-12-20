'use client';

import {
  IconArrowsExchange,
  IconBarcode,
  IconCalculator,
  IconLayoutDashboard,
  IconLogout,
  IconMenu2,
  IconMoon,
  IconSettings,
  IconSun,
  IconUsersGroup,
  IconWallet,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import {
  apiFetch,
  AuthUser,
  clearAuthSession,
  getStoredUser,
  getToken,
  saveAuthSession,
  userCan,
  UserPermissions,
} from '@/lib/api';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPerm?: keyof UserPermissions;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: IconLayoutDashboard },
  { href: '/transaksi-agen', label: 'Transaksi Agen', icon: IconArrowsExchange },
  { href: '/kasir-fisik', label: 'Kasir Fisik', icon: IconBarcode },
  { href: '/akun-kas', label: 'Akun & Arus Kas', icon: IconWallet },
  { href: '/kalkulator', label: 'Kalkulator Tunai', icon: IconCalculator },
  {
    href: '/pengaturan',
    label: 'Pengaturan Tarif',
    icon: IconSettings,
    requiredPerm: 'canManageTariffs',
  },
  {
    href: '/pengguna',
    label: 'Kelola User & Role',
    icon: IconUsersGroup,
    requiredPerm: 'canManageUsers',
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const token = getToken();
    const stored = getStoredUser();
    if (!token || !stored) {
      router.replace('/login');
      return;
    }
    setUser(stored);

    apiFetch<AuthUser>('/auth/me')
      .then((fresh) => {
        saveAuthSession(token, fresh);
        setUser(fresh);
      })
      .catch(() => {
        // handled by 401 handler in apiFetch
      });
  }, [router]);

  const handleLogout = () => {
    clearAuthSession();
    router.replace('/login');
  };

  if (!mounted || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500 dark:text-slate-400">
        Memuat sesi toko...
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.requiredPerm || userCan(user, item.requiredPerm),
  );

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const roleLabel =
    user.roleName ||
    (user.role === 'OWNER'
      ? 'Owner / Pemilik'
      : user.role === 'ADMIN_SALDO'
        ? 'Admin Saldo & Stok'
        : 'Kasir Operasional');

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Agen BRILink & Konter
          </div>
          <div className="mt-0.5 text-base font-bold tracking-tight text-[#0F4C81] dark:text-blue-400">
            SHANTI BASRI CELL
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Menu Utama">
          {visibleNav.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F4C81] text-xs font-bold text-white dark:bg-blue-600">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {user.name}
              </div>
              <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                {roleLabel}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="flex w-64 flex-col bg-white dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-800">
              <span className="font-bold text-[#0F4C81] dark:text-blue-400">
                SHANTI BASRI CELL
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {visibleNav.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            >
              <IconMenu2 className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold text-[#0F4C81] dark:text-blue-400 lg:hidden">
              SHANTI BASRI CELL
            </span>
            <span className="hidden text-sm font-medium text-slate-500 dark:text-slate-400 lg:inline">
              Operasional Harian Kasir & Pembukuan
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Ganti tema siang atau malam"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <>
                  <IconSun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Mode Siang</span>
                </>
              ) : (
                <>
                  <IconMoon className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline">Mode Malam</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-red-950/50 dark:hover:text-red-400"
            >
              <IconLogout className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
