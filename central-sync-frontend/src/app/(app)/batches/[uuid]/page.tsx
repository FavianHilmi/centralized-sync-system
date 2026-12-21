'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import { useAuth } from '@/lib/auth-context';
import { toast } from 'sonner';
import type { Job } from '@/lib/types';
import { ErrorAlert, PageHeader } from '@/components/common';
import { BatchInfoCards } from '../_components/batch-info-cards';
import { BatchJobsTable } from '../_components/batch-jobs-table';
import { BatchItemsTable } from '../_components/batch-items-table';

export default function BatchDetailPage() {
  const params = useParams<{ uuid: string }>();
  const uuid = params.uuid;

  const { canWrite } = useAuth();
  const [retryingJobUuid, setRetryingJobUuid] = useState<string | null>(null);

  const batch = useQuery(() => api.batches.get(uuid));
  const jobs = useQuery(() => api.batches.jobs(uuid, { limit: 100 }), [uuid], 5000);
  const items = useQuery(() => api.batches.items(uuid), [uuid]);

  async function retry(includeIncompatible = false) {
    try {
      const res = await api.batches.retry(uuid, includeIncompatible);
      const { FAILED, PENDING, INCOMPATIBLE } = res.byStatus;
      if (res.retried === 0) {
        toast.info('Tidak ada job yang bisa dikirim ulang');
      } else {
        toast.success(`${res.retried} job dikirim ulang`, {
          description: `gagal ${FAILED} · menunggu ${PENDING} · tidak kompatibel ${INCOMPATIBLE}`,
        });
      }
      await jobs.reload(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }

  async function retrySingleJob(job: Job) {
    setRetryingJobUuid(job.uuid);
    try {
      const force = job.status === 'INCOMPATIBLE';
      await api.batches.retryJob(uuid, job.uuid, force);
      toast.success(`Job RS ${job.hospital.hospitalCode} dijadwalkan ulang untuk dikirim`);
      await jobs.reload(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setRetryingJobUuid(null);
    }
  }

  const rawJobs = jobs.data as unknown;
  const jobList: Job[] = Array.isArray(rawJobs)
    ? (rawJobs as Job[])
    : Array.isArray((rawJobs as { data?: Job[] })?.data)
      ? ((rawJobs as { data: Job[] }).data)
      : [];

  const canRetry = jobList.some(
    (j) => j.status === 'FAILED' || j.status === 'PENDING' || j.status === 'INCOMPATIBLE',
  );
  const canRetryIncompatible = jobList.some((j) => j.status === 'INCOMPATIBLE');

  return (
    <div className="mx-auto w-full max-w-350 space-y-6">
      <PageHeader
        title={`Detail ${batch.data?.batchCode ?? uuid}`}
        subtitle={
          batch.data
            ? `${batch.data.versionTag} · ${batch.data.menuScope} menu · ${batch.data.hospitalScope} RS`
            : undefined
        }
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => retry(false)} disabled={!canRetry}>
                Kirim ulang
              </Button>
              <Button variant="outline" onClick={() => retry(true)} disabled={!canRetryIncompatible}>
                Kirim ulang + INCOMPATIBLE
              </Button>
            </div>
          ) : undefined
        }
      />
      <ErrorAlert message={batch.error ?? jobs.error ?? items.error} />

      {batch.data && <BatchInfoCards batch={batch.data} />}

      <BatchJobsTable
        jobs={jobList}
        loading={jobs.loading}
        canWrite={canWrite}
        retryingJobUuid={retryingJobUuid}
        onRetrySingleJob={retrySingleJob}
      />

      <BatchItemsTable
        items={items.data ?? []}
        loading={items.loading}
      />
    </div>
  );
}
