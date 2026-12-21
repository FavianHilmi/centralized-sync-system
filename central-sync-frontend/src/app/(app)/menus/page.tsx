'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useQuery } from '@/lib/hooks';
import type { Menu } from '@/lib/types';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { ErrorAlert, PageHeader } from '@/components/common';

import type { MenuBulkConfirmState } from './_types';
import { MenuBulkBar } from './_components/menu-bulk-bar';
import { MenuTable } from './_components/menu-table';
import { MenuFormDialog } from './_components/menu-form-dialog';
import { MenuConfirmDialog } from './_components/menu-confirm-dialog';

export default function MenusPage() {
  const { user } = useAuth();
  const canWrite = user?.role === 'ADMIN' || user?.role === 'OPERATOR';

  const [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const menus = useQuery<Menu[]>(() => api.menus.list({ includeInactive: showInactive }), [showInactive]);

  const [editing, setEditing] = useState<Menu | 'new' | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirm, setConfirm] = useState<MenuBulkConfirmState | null>(null);

  // Filter list
  const filteredMenus = useMemo(() => {
    const list: Menu[] = menus.data ?? [];
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m: Menu) =>
        m.menuCode.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.path && m.path.toLowerCase().includes(q)),
    );
  }, [menus.data, deferredSearch]);

  const allVisibleSelected =
    filteredMenus.length > 0 && filteredMenus.every((m: Menu) => selected.has(m.uuid));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filteredMenus.map((m: Menu) => m.uuid)));
    }
  }

  function toggleSelect(uuid: string) {
    const next = new Set(selected);
    if (next.has(uuid)) next.delete(uuid);
    else next.add(uuid);
    setSelected(next);
  }

  async function handleBulkAction() {
    if (!confirm) return;
    setBulkBusy(true);
    try {
      if (confirm.action === 'deactivate') {
        const res = await api.menus.bulkDeactivate(confirm.uuids);
        toast.success(`${res.deactivated.length} menu berhasil dinonaktifkan`);
      } else {
        const res = await api.menus.bulkReactivate(confirm.uuids);
        toast.success(`${res.reactivated.length} menu berhasil diaktifkan kembali`);
      }
      setSelected(new Set());
      setConfirm(null);
      await menus.reload(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        title="Katalog Menu"
        subtitle="Daftar menu global terpusat. Hirarki dan urutan tata letak diatur saat menyusun Preset."
        actions={
          canWrite ? (
            <Button onClick={() => setEditing('new')}>
              <Plus className="mr-2 size-4" />
              Tambah Menu
            </Button>
          ) : undefined
        }
      />
      <ErrorAlert message={menus.error} />

      {/* Bar Tindakan Massal (Bulk Bar) */}
      {canWrite && (
        <MenuBulkBar
          selectedCount={selected.size}
          onDeactivate={() => setConfirm({ action: 'deactivate', uuids: [...selected] })}
          onReactivate={() => setConfirm({ action: 'reactivate', uuids: [...selected] })}
          onClearSelection={() => setSelected(new Set())}
        />
      )}

      {/* Tabel Katalog Master Menu */}
      <MenuTable
        menus={filteredMenus}
        totalRawCount={menus.data?.length ?? 0}
        loading={menus.loading}
        canWrite={canWrite}
        search={search}
        onSearchChange={setSearch}
        showInactive={showInactive}
        onShowInactiveChange={setShowInactive}
        selected={selected}
        onToggleSelectAll={toggleSelectAll}
        onToggleSelect={toggleSelect}
        onEdit={(m) => setEditing(m)}
        onDeactivate={(uuid) => setConfirm({ action: 'deactivate', uuids: [uuid] })}
        onReactivate={(uuid) => setConfirm({ action: 'reactivate', uuids: [uuid] })}
      />

      {/* Modal Form Tambah / Ubah Menu */}
      <MenuFormDialog
        editing={editing}
        onClose={() => setEditing(null)}
        onSuccess={async () => {
          await menus.reload(true);
        }}
      />

      {/* Dialog Konfirmasi Aksi (Single / Bulk) */}
      <MenuConfirmDialog
        confirm={confirm}
        onClose={() => setConfirm(null)}
        onConfirm={handleBulkAction}
        busy={bulkBusy}
      />
    </div>
  );
}
