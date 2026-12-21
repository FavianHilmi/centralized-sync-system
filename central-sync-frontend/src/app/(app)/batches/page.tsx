'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import { useAuth } from '@/lib/auth-context';
import { EmptyState, ErrorAlert, PageHeader } from '@/components/common';
import { BatchTable } from './_components/batch-table';

const PAGE_SIZE = 10;

export default function BatchesPage() {
  const { canWrite } = useAuth();
  const batches = useQuery(() => api.batches.list(), [], 5000);
  const [currentPage, setCurrentPage] = useState(1);

  const totalItems = batches.data?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    if (!batches.data) return [];
    const start = (activePage - 1) * PAGE_SIZE;
    return batches.data.slice(start, start + PAGE_SIZE);
  }, [batches.data, activePage]);

  return (
    <div className="mx-auto w-full max-w-350 space-y-6">
      <PageHeader
        title="Riwayat distribusi"
        subtitle="Batch pengiriman menu ke RS"
        actions={
          canWrite ? (
            <Link href="/batches/new" className={buttonVariants()}>
              Buat batch
            </Link>
          ) : undefined
        }
      />
      <ErrorAlert message={batches.error} />
      <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
        {!batches.data?.length ? (
          <EmptyState loading={batches.loading}>Belum ada batch.</EmptyState>
        ) : (
          <BatchTable
            batches={paginatedData}
            totalItems={totalItems}
            currentPage={activePage}
            totalPages={totalPages}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
}
