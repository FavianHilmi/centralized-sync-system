'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import { useAuth } from '@/lib/auth-context';
import { Pencil } from 'lucide-react';
import type { Hospital } from '@/lib/types';
import { ErrorAlert, PageHeader } from '@/components/common';

import { ALL_STATUS, HospitalFilterBar } from './_components/hospital-filter-bar';
import { HospitalTable } from './_components/hospital-table';
import { HospitalFormDialog } from './_components/hospital-form-dialog';
import { HospitalMenusDialog } from './_components/hospital-menus-dialog';

export default function HospitalsPage() {
  const { isAdmin } = useAuth();
  const hospitals = useQuery(() => api.hospitals.list(), [], 10_000);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(ALL_STATUS);
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Hospital | 'new' | null>(null);
  const [viewingMenusHospital, setViewingMenusHospital] = useState<Hospital | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (hospitals.data ?? []).filter((h) => {
      if (!showInactive && !h.isActive) return false;
      if (status !== ALL_STATUS && h.connectionStatus !== status) return false;
      if (!q) return true;
      return `${h.hospitalCode} ${h.hospitalName} ${h.region ?? ''}`.toLowerCase().includes(q);
    });
  }, [hospitals.data, search, status, showInactive]);

  return (
    <div className="mx-auto w-full max-w-350 space-y-6">
      <PageHeader
        title="Rumah Sakit"
        subtitle="RS terdaftar di central. Status ONLINE/OFFLINE ditentukan dari heartbeat tiap 30 detik."
        actions={
          isAdmin ? (
            <Button onClick={() => setEditing('new')}>
              <Pencil className="h-4 w-4" />
              Tambah RS
            </Button>
          ) : undefined
        }
      />
      <ErrorAlert message={hospitals.error} />

      {/* Bar Filter Pencarian & Status */}
      <HospitalFilterBar
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={setStatus}
        showInactive={showInactive}
        onShowInactiveChange={setShowInactive}
      />

      {/* Tabel Daftar Rumah Sakit */}
      <HospitalTable
        rows={rows}
        totalCount={hospitals.data?.length ?? 0}
        loading={hospitals.loading}
        isAdmin={isAdmin}
        onEdit={(h) => setEditing(h)}
        onViewMenus={(h) => setViewingMenusHospital(h)}
      />

      {/* Modal Form Tambah / Ubah RS */}
      <HospitalFormDialog
        editing={editing}
        onClose={() => setEditing(null)}
        onSuccess={async () => {
          await hospitals.reload(true);
        }}
      />

      {/* Modal Lihat Katalog Menu Aktif RS */}
      <HospitalMenusDialog
        hospital={viewingMenusHospital}
        onClose={() => setViewingMenusHospital(null)}
      />
    </div>
  );
}
