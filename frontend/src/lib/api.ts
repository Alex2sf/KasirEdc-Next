export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost/edckasir/public/api/v1';

export interface UserPermissions {
  canEditBalance: boolean;
  canManageTariffs: boolean;
  canVoidTransactions: boolean;
  canManageProducts: boolean;
  canManageUsers: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: string;
  roleId?: string | null;
  roleName?: string;
  hasPin?: boolean;
  isActive?: boolean;
  permissions?: UserPermissions;
}

export function userCan(
  user: AuthUser | null | undefined,
  perm: keyof UserPermissions,
): boolean {
  if (!user) return false;
  if (user.role === 'OWNER') return true;
  if (user.permissions && typeof user.permissions[perm] === 'boolean') {
    return user.permissions[perm];
  }
  if (user.role === 'ADMIN_SALDO') {
    return (
      perm === 'canEditBalance' ||
      perm === 'canVoidTransactions' ||
      perm === 'canManageProducts'
    );
  }
  return false;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('brilink_token');
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('brilink_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: AuthUser) {
  localStorage.setItem('brilink_token', token);
  localStorage.setItem('brilink_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('brilink_token');
  localStorage.removeItem('brilink_user');
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    clearAuthSession();
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new ApiError(401, 'Sesi berakhir. Silakan login kembali.');
  }

  if (!res.ok) {
    let msg = `Terjadi kesalahan (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) {
        msg = data.message.join(', ');
      } else if (typeof data?.message === 'string') {
        msg = data.message;
      }
    } catch {
      // ignore non-json
    }
    throw new ApiError(res.status, msg);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export async function downloadExcelReport(from?: string, to?: string) {
  const token = getToken();
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(`${API_BASE}/reports/export-excel${qs}`, {
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    throw new Error('Gagal mengunduh file Excel');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-ShantiBasriCell-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Unduh file (mis. CSV) dari endpoint API yang butuh token. */
export async function downloadApiFile(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    throw new Error(`Gagal mengunduh file (${res.status})`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
