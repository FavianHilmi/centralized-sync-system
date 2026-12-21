'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { useQuery } from '@/lib/hooks';
import { useAuth } from '@/lib/auth-context';
import { EmptyState, ErrorAlert, PageHeader, StatCard, StatusBadge } from '@/components/common';

export default function DashboardPage() {
  const { canWrite } = useAuth();
  const hospitals = useQuery(() => api.hospitals.list(), [], 5000);
  const batches = useQuery(() => api.batches.list(), [], 5000);

  const [retryingJobUuid, setRetryingJobUuid] = useState<string | null>(null);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  // Compute stats
  const totals: Record<string, number> = {};
  for (const b of batches.data ?? []) {
    for (const [k, v] of Object.entries(b.jobSummary ?? b.jobCounts ?? {})) {
      totals[k] = (totals[k] ?? 0) + (v ?? 0);
    }
  }
  const running = (totals.PENDING ?? 0) + (totals.IN_PROGRESS ?? 0);
  const online = (hospitals.data ?? []).filter((h) => h.connectionStatus === 'ONLINE').length;
  const totalHospitals = hospitals.data?.length ?? 0;
  const successCount = totals.SUCCESS ?? 0;
  const failedCount = totals.FAILED ?? 0;
  const incompatibleCount = totals.INCOMPATIBLE ?? 0;

  // Find batches that have failed or incompatible jobs to collect "Action Needed" items
  const batchesWithFailed = (batches.data ?? []).filter((b) => {
    const s = b.jobSummary ?? b.jobCounts ?? {};
    return (s.FAILED ?? 0) > 0 || (s.INCOMPATIBLE ?? 0) > 0;
  });

  const handleRetryJob = async (batchUuid: string, jobUuid: string) => {
    try {
      setRetryingJobUuid(jobUuid);
      setRetryMessage(null);
      await api.batches.retryJob(batchUuid, jobUuid, false);
      batches.reload(true);
      setRetryMessage('Job berhasil dijadwalkan ulang.');
      setTimeout(() => setRetryMessage(null), 4000);
    } catch (err: unknown) {
      setRetryMessage(err instanceof Error ? err.message : 'Gagal mengirim ulang job.');
    } finally {
      setRetryingJobUuid(null);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      {/* Header */}
      <PageHeader
        title="Dashboard"
        subtitle="Ringkasan pemantauan distribusi dan kesehatan koneksi Rumah Sakit"
      />

      <ErrorAlert message={hospitals.error ?? batches.error} />
      {retryMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200/80 bg-sky-50 px-4 py-2 text-xs font-medium text-sky-700">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{retryMessage}</span>
        </div>
      )}

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="RS online"
          value={`${online} / ${totalHospitals}`}
          hint={`${online} terhubung aktif`}
          statusDot="bg-emerald-500"
        />
        <StatCard
          label="Job berjalan"
          value={running}
          hint="Menunggu & berjalan"
          statusDot={running > 0 ? 'bg-sky-500 animate-pulse' : 'border-slate-400'}
        />
        <StatCard
          label="Job berhasil"
          value={successCount}
          hint="Berhasil diterapkan"
          statusDot="bg-emerald-500"
        />
        <StatCard
          label="Job gagal"
          value={failedCount}
          color={failedCount > 0 ? 'text-rose-600' : undefined}
          hint={failedCount > 0 ? 'Perlu tindakan' : 'Tidak ada kendala'}
          statusDot={failedCount > 0 ? 'bg-rose-500' : 'border-slate-300'}
        />
        <StatCard
          label="Versi tidak kompatibel"
          value={incompatibleCount}
          color={incompatibleCount > 0 ? 'text-amber-600' : undefined}
          hint={incompatibleCount > 0 ? 'Agent perlu diupdate' : 'Semua kompatibel'}
          statusDot={incompatibleCount > 0 ? 'bg-amber-500' : 'border-slate-300'}
        />
      </div>

      {/* Action Needed Panel (Perlu Tindakan) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-800">Perlu tindakan</h2>
            {(failedCount > 0 || incompatibleCount > 0) && (
              <span className="rounded-full bg-rose-50 border border-rose-200/70 px-2 py-0.5 text-xs font-medium text-rose-600">
                {failedCount + incompatibleCount}
              </span>
            )}
          </div>
          {batchesWithFailed.length > 0 && (
            <Link
              href="/batches"
              className="inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:text-sky-700 transition-colors"
            >
              Lihat di Distribusi <ChevronRight className="size-4" />
            </Link>
          )}
        </div>

        {failedCount === 0 && incompatibleCount === 0 ? (
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="size-4.5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-800">
                Semua RS sudah menerima menu
              </p>
              <p className="text-sm text-slate-500">
                Tidak ada job yang gagal atau versi agent RS yang tidak kompatibel saat ini.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {batchesWithFailed.slice(0, 2).map((b) => (
              <div
                key={b.uuid}
                className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-all hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-600 mt-0.5">
                    <AlertTriangle className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-700 tabular-nums tracking-normal">
                        {b.batchCode}
                      </span>
                      <span className="inline-flex items-center text-sm font-normal text-slate-600 bg-slate-100 border border-slate-200/70 rounded px-2 py-0.5">
                        {b.versionTag}
                      </span>
                      {((b.jobSummary ?? b.jobCounts)?.FAILED ?? 0) > 0 && (
                        <span className="text-sm text-rose-600 font-normal">
                          • {(b.jobSummary ?? b.jobCounts)?.FAILED ?? 0} job gagal
                        </span>
                      )}
                      {((b.jobSummary ?? b.jobCounts)?.INCOMPATIBLE ?? 0) > 0 && (
                        <span className="text-sm text-amber-600 font-normal">
                          • {(b.jobSummary ?? b.jobCounts)?.INCOMPATIBLE ?? 0} tidak kompatibel
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-500">
                      Dibuat {timeAgo(b.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/batches/${b.uuid}`}
                    className="inline-flex h-7.5 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <span>Detail batch</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Layout: 2 Columns (Batches list & RS status) */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Recent Batches (2 cols) */}
        <section className="space-y-2.5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">Batch terbaru</h2>
            <Link
              href="/batches"
              className="inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:text-sky-700 transition-colors"
            >
              Lihat semua <ChevronRight className="size-4" />
            </Link>
          </div>

          {!batches.data?.length ? (
            <div className="rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
              <EmptyState loading={batches.loading}>Belum ada batch distribusi.</EmptyState>
            </div>
          ) : (
            <div className="space-y-2">
              {batches.data.slice(0, 6).map((b) => {
                const s = b.jobSummary ?? b.jobCounts ?? {};
                const total =
                  b.totalJobs ??
                  (s.SUCCESS ?? 0) +
                    (s.FAILED ?? 0) +
                    (s.INCOMPATIBLE ?? 0) +
                    (s.IN_PROGRESS ?? 0) +
                    (s.PENDING ?? 0);

                const pctSuccess = total > 0 ? ((s.SUCCESS ?? 0) / total) * 100 : 0;
                const pctRunning = total > 0 ? (((s.IN_PROGRESS ?? 0) + (s.PENDING ?? 0)) / total) * 100 : 0;
                const pctFailed = total > 0 ? ((s.FAILED ?? 0) / total) * 100 : 0;
                const pctIncomp = total > 0 ? ((s.INCOMPATIBLE ?? 0) / total) * 100 : 0;

                return (
                  <Link
                    key={b.uuid}
                    href={`/batches/${b.uuid}`}
                    className="group block rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-700 tabular-nums tracking-normal group-hover:text-sky-600 transition-colors">
                            {b.batchCode}
                          </span>
                          <span className="inline-flex items-center text-sm font-normal text-slate-600 bg-slate-100 border border-slate-200/70 rounded px-2 py-0.5 tabular-nums">
                            {b.versionTag}
                          </span>
                          <span className="text-sm text-slate-400">
                            {timeAgo(b.createdAt)}
                          </span>
                        </div>

                        {/* Progress segmentation bar */}
                        <div className="mt-2.5 flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 flex">
                            {pctSuccess > 0 && (
                              <div
                                style={{ width: `${pctSuccess}%` }}
                                className="h-full bg-emerald-500"
                                title={`Sukses: ${s.SUCCESS}`}
                              />
                            )}
                            {pctRunning > 0 && (
                              <div
                                style={{ width: `${pctRunning}%` }}
                                className="h-full bg-sky-500 animate-pulse"
                                title={`Berjalan: ${(s.IN_PROGRESS ?? 0) + (s.PENDING ?? 0)}`}
                              />
                            )}
                            {pctFailed > 0 && (
                              <div
                                style={{ width: `${pctFailed}%` }}
                                className="h-full bg-rose-500"
                                title={`Gagal: ${s.FAILED}`}
                              />
                            )}
                            {pctIncomp > 0 && (
                              <div
                                style={{ width: `${pctIncomp}%` }}
                                className="h-full bg-amber-500"
                                title={`Tidak kompatibel: ${s.INCOMPATIBLE}`}
                              />
                            )}
                          </div>
                          <span className="text-sm font-medium tabular-nums text-slate-500">
                            {s.SUCCESS ?? 0}/{total} RS
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {s.FAILED ? (
                          <span className="rounded-full bg-rose-50 border border-rose-200/70 px-2 py-0.5 text-xs font-medium text-rose-600">
                            {s.FAILED} gagal
                          </span>
                        ) : s.IN_PROGRESS || s.PENDING ? (
                          <span className="rounded-full bg-sky-50 border border-sky-200/70 px-2 py-0.5 text-xs font-medium text-sky-600">
                            Berjalan
                          </span>
                        ) : s.INCOMPATIBLE && !s.SUCCESS ? (
                          <span className="rounded-full bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Tidak kompatibel
                          </span>
                        ) : s.INCOMPATIBLE && s.SUCCESS ? (
                          <span className="rounded-full bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Sebagian selesai
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-xs font-medium text-emerald-600">
                            Selesai
                          </span>
                        )}
                        <ChevronRight className="size-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Hospital Status List (1 col) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">Status RS</h2>
            <Link
              href="/hospitals"
              className="inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:text-sky-700 transition-colors"
            >
              Semua RS <ChevronRight className="size-4" />
            </Link>
          </div>

          {!hospitals.data?.length ? (
            <div className="rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
              <EmptyState loading={hospitals.loading}>Belum ada RS terdaftar.</EmptyState>
            </div>
          ) : (
            <div className="space-y-2">
              {hospitals.data.slice(0, 8).map((h) => (
                <div
                  key={h.uuid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs transition-all hover:shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-800 tabular-nums">
                        {h.hospitalCode}
                      </span>
                      <span className="truncate text-sm text-slate-500">
                        {h.hospitalName}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
                      <span className="tabular-nums">{h.appVersion}</span>
                      <span>•</span>
                      <span>{timeAgo(h.lastHeartbeatAt)}</span>
                    </div>
                  </div>
                  <StatusBadge status={h.connectionStatus} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}