import { Button } from '@/components/ui/button';
import { fmtDate } from '@/lib/format';
import { EmptyState, StatusBadge } from '@/components/common';
import { RotateCw } from 'lucide-react';
import type { Job } from '@/lib/types';

interface BatchJobsTableProps {
  jobs: Job[];
  loading: boolean;
  canWrite: boolean;
  retryingJobUuid: string | null;
  onRetrySingleJob: (job: Job) => void;
}

export function BatchJobsTable({
  jobs,
  loading,
  canWrite,
  retryingJobUuid,
  onRetrySingleJob,
}: BatchJobsTableProps) {
  const running = jobs.some((j) => j.status === 'PENDING' || j.status === 'IN_PROGRESS');

  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border/70 px-5 py-4 font-medium">
        Job per RS
        {running && (
          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-700">
            memantau
          </span>
        )}
      </div>
      {!jobs.length ? (
        <EmptyState loading={loading}>Belum ada job.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border/70 bg-muted/40">
              <tr>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">RS</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Retry</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">HTTP</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Error</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Selesai</th>
                <th className="px-5 py-2.5 text-center font-medium text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j: Job) => {
                const canRetryThis = j.status === 'FAILED' || j.status === 'INCOMPATIBLE';
                const isRetrying = retryingJobUuid === j.uuid;

                return (
                  <tr key={j.uuid} className="border-b border-border/60 last:border-0">
                    <td className="px-5 py-3">
                      <div className="font-medium">{j.hospital.hospitalCode}</div>
                      <div className="text-sm text-muted-foreground">{j.hospital.hospitalName}</div>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="px-5 py-3">{j.retryCount}</td>
                    <td className="px-5 py-3">{j.lastHttpStatus ?? '-'}</td>
                    <td className="max-w-65 truncate px-5 py-3 text-sm text-rose-600" title={j.errorMessage ?? undefined}>
                      {j.errorMessage ?? '-'}
                    </td>
                    <td className="px-5 py-3 text-sm text-muted-foreground">{fmtDate(j.completedAt)}</td>
                    <td className="px-5 py-3 text-center">
                      {canWrite && canRetryThis && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 text-sm text-muted-foreground hover:text-foreground"
                          disabled={isRetrying}
                          onClick={() => onRetrySingleJob(j)}
                          title={j.status === 'INCOMPATIBLE' ? 'Kirim paksa (force)' : 'Kirim ulang job RS ini'}
                        >
                          <RotateCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                          {isRetrying ? 'Mengirim...' : 'Kirim Ulang'}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
