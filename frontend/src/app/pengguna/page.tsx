'use client';

import {
  IconCheck,
  IconEdit,
  IconKey,
  IconPlus,
  IconShieldLock,
  IconTrash,
  IconUserPlus,
  IconX,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch, getStoredUser, userCan } from '@/lib/api';

interface RoleRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  canEditBalance: boolean;
  canManageTariffs: boolean;
  canVoidTransactions: boolean;
  canManageProducts: boolean;
  canManageUsers: boolean;
  usersCount: number;
}

interface UserRecord {
  id: string;
  username: string;
  name: string;
  role: string;
  roleId: string | null;
  roleName: string;
  hasPin: boolean;
  isActive: boolean;
}

const PERM_LABELS: Array<{
  key: keyof Pick<
    RoleRecord,
    | 'canEditBalance'
    | 'canManageTariffs'
    | 'canVoidTransactions'
    | 'canManageProducts'
    | 'canManageUsers'
  >;
  label: string;
  hint: string;
}> = [
  {
    key: 'canEditBalance',
    label: 'Edit & Pindah Saldo',
    hint: 'Set saldo akun, tambah akun kas, pindah saldo, dan operasional toko',
  },
  {
    key: 'canManageProducts',
    label: 'Kelola Stok & Produk',
    hint: 'Tambah/edit barang, ubah HPP/harga jual, restock, dan stock opname',
  },
  {
    key: 'canVoidTransactions',
    label: 'Void Langsung',
    hint: 'Membatalkan transaksi agen & fisik tanpa harus meminta PIN otorisasi',
  },
  {
    key: 'canManageTariffs',
    label: 'Kelola Tarif Admin',
    hint: 'Mengubah tabel range tarif admin bank dan profit agen',
  },
  {
    key: 'canManageUsers',
    label: 'Kelola User & Role',
    hint: 'Membuat akun pengguna, reset password/PIN, dan mengatur matriks role',
  },
];

export default function PenggunaPage() {
  const queryClient = useQueryClient();
  const currentUser = getStoredUser();
  const canManageUsers = userCan(currentUser, 'canManageUsers');

  const [tab, setTab] = useState<'users' | 'roles'>('users');

  // User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [uUsername, setUUsername] = useState('');
  const [uName, setUName] = useState('');
  const [uRoleId, setURoleId] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uPin, setUPin] = useState('');
  const [uClearPin, setUClearPin] = useState(false);
  const [uIsActive, setUIsActive] = useState(true);
  const [userFormErr, setUserFormErr] = useState<string | null>(null);

  // Role modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);
  const [rCode, setRCode] = useState('');
  const [rName, setRName] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rPerms, setRPerms] = useState({
    canEditBalance: false,
    canManageTariffs: false,
    canVoidTransactions: false,
    canManageProducts: false,
    canManageUsers: false,
  });
  const [roleFormErr, setRoleFormErr] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: () => apiFetch<RoleRecord[]>('/roles'),
    enabled: canManageUsers,
  });

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<UserRecord[]>('/users'),
    enabled: canManageUsers,
  });

  const saveUserMutation = useMutation({
    mutationFn: () => {
      if (editingUser) {
        return apiFetch(`/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: uName.trim(),
            roleId: uRoleId,
            password: uPassword.trim() || undefined,
            pin: !uClearPin && uPin.trim() ? uPin.trim() : undefined,
            clearPin: uClearPin || undefined,
            isActive: uIsActive,
          }),
        });
      }
      return apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({
          username: uUsername.trim(),
          name: uName.trim(),
          roleId: uRoleId,
          password: uPassword,
          pin: uPin.trim() || undefined,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setUserModalOpen(false);
      setUserFormErr(null);
    },
    onError: (err: unknown) => {
      setUserFormErr(err instanceof Error ? err.message : 'Gagal menyimpan user');
    },
  });

  const saveRoleMutation = useMutation({
    mutationFn: () => {
      if (editingRole) {
        return apiFetch(`/roles/${editingRole.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: rName.trim(),
            description: rDesc.trim() || null,
            ...rPerms,
          }),
        });
      }
      return apiFetch('/roles', {
        method: 'POST',
        body: JSON.stringify({
          code: rCode.trim(),
          name: rName.trim(),
          description: rDesc.trim() || undefined,
          ...rPerms,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setRoleModalOpen(false);
      setRoleFormErr(null);
    },
    onError: (err: unknown) => {
      setRoleFormErr(err instanceof Error ? err.message : 'Gagal menyimpan role');
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/roles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  const openCreateUser = () => {
    setEditingUser(null);
    setUUsername('');
    setUName('');
    setURoleId(rolesQuery.data?.[0]?.id || '');
    setUPassword('');
    setUPin('');
    setUClearPin(false);
    setUIsActive(true);
    setUserFormErr(null);
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserRecord) => {
    setEditingUser(u);
    setUUsername(u.username);
    setUName(u.name);
    setURoleId(u.roleId || rolesQuery.data?.[0]?.id || '');
    setUPassword('');
    setUPin('');
    setUClearPin(false);
    setUIsActive(u.isActive);
    setUserFormErr(null);
    setUserModalOpen(true);
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRCode('');
    setRName('');
    setRDesc('');
    setRPerms({
      canEditBalance: true,
      canManageTariffs: false,
      canVoidTransactions: false,
      canManageProducts: false,
      canManageUsers: false,
    });
    setRoleFormErr(null);
    setRoleModalOpen(true);
  };

  const openEditRole = (r: RoleRecord) => {
    setEditingRole(r);
    setRCode(r.code);
    setRName(r.name);
    setRDesc(r.description || '');
    setRPerms({
      canEditBalance: r.canEditBalance,
      canManageTariffs: r.canManageTariffs,
      canVoidTransactions: r.canVoidTransactions,
      canManageProducts: r.canManageProducts,
      canManageUsers: r.canManageUsers,
    });
    setRoleFormErr(null);
    setRoleModalOpen(true);
  };

  const handleSaveUser = (e: FormEvent) => {
    e.preventDefault();
    setUserFormErr(null);
    saveUserMutation.mutate();
  };

  const handleSaveRole = (e: FormEvent) => {
    e.preventDefault();
    setRoleFormErr(null);
    saveRoleMutation.mutate();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Kelola User & Hak Akses Role
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Atur akun pegawai, PIN otorisasi, serta pemisahan wewenang Edit Saldo, Stok, Void, dan Tarif.
            </p>
          </div>

          {canManageUsers && (
            <div className="flex flex-wrap gap-2">
              {tab === 'users' ? (
                <button
                  type="button"
                  onClick={openCreateUser}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600"
                >
                  <IconUserPlus className="h-4 w-4" />
                  <span>Tambah User</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateRole}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600"
                >
                  <IconPlus className="h-4 w-4" />
                  <span>Buat Role Baru</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!canManageUsers ? (
          <ErrorState message="Akses ditolak: halaman ini khusus pengguna dengan izin Kelola User & Role." />
        ) : (
          <>
            <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  tab === 'users'
                    ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                Daftar Pengguna ({usersQuery.data?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('roles')}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  tab === 'roles'
                    ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                Matriks Role & Izin ({rolesQuery.data?.length ?? 0})
              </button>
            </div>

            {tab === 'users' && (
              <>
                {usersQuery.isLoading && <LoadingState label="Memuat daftar pengguna..." />}
                {usersQuery.isError && (
                  <ErrorState
                    message="Gagal memuat daftar pengguna"
                    onRetry={() => usersQuery.refetch()}
                  />
                )}
                {usersQuery.data && usersQuery.data.length === 0 && (
                  <EmptyState
                    title="Belum ada user"
                    description="Tambahkan akun kasir atau pengelola saldo toko."
                  />
                )}
                {usersQuery.data && usersQuery.data.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                        <tr>
                          <th className="px-4 py-3">Nama & Username</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">PIN Otorisasi</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {usersQuery.data.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {u.name}
                              </div>
                              <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                @{u.username}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#0F4C81] dark:bg-blue-950/60 dark:text-blue-300">
                                <IconShieldLock className="h-3.5 w-3.5" />
                                <span>{u.roleName}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {u.hasPin ? (
                                <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  <IconKey className="h-3.5 w-3.5" />
                                  <span>PIN Aktif</span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">Tidak diset</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {u.isActive ? (
                                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  Aktif
                                </span>
                              ) : (
                                <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-950 dark:text-red-300">
                                  Nonaktif
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                              >
                                <IconEdit className="h-3.5 w-3.5" />
                                <span>Edit / Reset</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'roles' && (
              <>
                {rolesQuery.isLoading && <LoadingState label="Memuat matriks role..." />}
                {rolesQuery.data && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                        <tr>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3 text-center">Edit Saldo</th>
                          <th className="px-4 py-3 text-center">Stok & Produk</th>
                          <th className="px-4 py-3 text-center">Void Langsung</th>
                          <th className="px-4 py-3 text-center">Tarif Admin</th>
                          <th className="px-4 py-3 text-center">Kelola User</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {rolesQuery.data.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {r.name}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                  {r.code}
                                </span>
                              </div>
                              {r.description && (
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  {r.description}
                                </p>
                              )}
                            </td>
                            <PermCell active={r.canEditBalance} />
                            <PermCell active={r.canManageProducts} />
                            <PermCell active={r.canVoidTransactions} />
                            <PermCell active={r.canManageTariffs} />
                            <PermCell active={r.canManageUsers} />
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditRole(r)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  <IconEdit className="h-3.5 w-3.5" />
                                  <span>Atur Izin</span>
                                </button>
                                {!r.isSystem && r.usersCount === 0 && (
                                  <button
                                    type="button"
                                    aria-label={`Hapus role ${r.name}`}
                                    onClick={() => deleteRoleMutation.mutate(r.id)}
                                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                  >
                                    <IconTrash className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Add / Edit User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit User: ${editingUser.name}` : 'Tambah Pengguna Baru'}
        subtitle="Pilih role sesuai tugas (Owner, Admin Saldo & Stok, Kasir, atau role custom)."
      >
        <form onSubmit={handleSaveUser} className="space-y-3.5">
          {userFormErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {userFormErr}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Username Login</label>
              <input
                type="text"
                required
                disabled={Boolean(editingUser)}
                value={uUsername}
                onChange={(e) => setUUsername(e.target.value)}
                placeholder="Contoh: admin_saldo"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:disabled:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Lengkap</label>
              <input
                type="text"
                required
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                placeholder="Nama pegawai"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Role / Jabatan</label>
            <select
              value={uRoleId}
              onChange={(e) => setURoleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(rolesQuery.data || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {editingUser ? 'Password Baru (Kosongkan jika tetap)' : 'Password Login'}
              </label>
              <input
                type="password"
                required={!editingUser}
                minLength={4}
                value={uPassword}
                onChange={(e) => setUPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                PIN Otorisasi (Opsional, 4-12 digit)
              </label>
              <input
                type="password"
                disabled={uClearPin}
                value={uPin}
                onChange={(e) => setUPin(e.target.value)}
                placeholder={editingUser?.hasPin ? 'Isi untuk ganti PIN' : 'Contoh: 123456'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {editingUser && (
            <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={uIsActive}
                  onChange={(e) => setUIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#0F4C81]"
                />
                <span>Akun Aktif (Bisa Login)</span>
              </label>

              {editingUser.hasPin && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-red-700 dark:text-red-400">
                  <input
                    type="checkbox"
                    checked={uClearPin}
                    onChange={(e) => setUClearPin(e.target.checked)}
                    className="h-4 w-4 accent-[#B91C1C]"
                  />
                  <span>Hapus PIN Otorisasi</span>
                </label>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saveUserMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              {saveUserMutation.isPending ? 'Menyimpan...' : 'Simpan User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? `Atur Izin Role: ${editingRole.name}` : 'Buat Role Baru'}
        subtitle="Centang wewenang yang diberikan untuk role ini."
      >
        <form onSubmit={handleSaveRole} className="space-y-3.5">
          {roleFormErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {roleFormErr}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Kode Role</label>
              <input
                type="text"
                required
                disabled={Boolean(editingRole)}
                value={rCode}
                onChange={(e) => setRCode(e.target.value)}
                placeholder="Contoh: KEPALA_TOKO"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:disabled:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Tampilan Role</label>
              <input
                type="text"
                required
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="Contoh: Kepala Toko"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Deskripsi Tugas</label>
            <input
              type="text"
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              placeholder="Ringkasan tanggung jawab role ini"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Daftar Hak Akses
            </div>
            {PERM_LABELS.map((p) => (
              <label
                key={p.key}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <input
                  type="checkbox"
                  checked={rPerms[p.key]}
                  disabled={editingRole?.code === 'OWNER' && p.key === 'canManageUsers'}
                  onChange={(e) =>
                    setRPerms((prev) => ({ ...prev, [p.key]: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 accent-[#0F4C81]"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {p.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{p.hint}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saveRoleMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              {saveRoleMutation.isPending ? 'Menyimpan...' : 'Simpan Role'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

function PermCell({ active }: { active: boolean }) {
  return (
    <td className="px-4 py-3 text-center">
      {active ? (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <IconCheck className="h-4 w-4" />
        </span>
      ) : (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
          <IconX className="h-3.5 w-3.5" />
        </span>
      )}
    </td>
  );
}
