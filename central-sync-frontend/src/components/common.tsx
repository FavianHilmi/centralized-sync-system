'use client';

import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { JobStatus, JobSummary } from '@/lib/types';

const statusStyles: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  PENDING: { bg: 'bg-slate-50 border-slate-200/70', text: 'text-slate-600', dot: 'border-slate-400', label: 'Menunggu' },
  IN_PROGRESS: { bg: 'bg-sky-50 border-sky-200/70', text: 'text-sky-700', dot: 'bg-sky-500 animate-pulse', label: 'Berjalan' },
  SUCCESS: { bg: 'bg-emerald-50 border-emerald-200/70', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Berhasil' },
  FAILED: { bg: 'bg-rose-50 border-rose-200/70', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Gagal' },
  INCOMPATIBLE: { bg: 'bg-amber-50 border-amber-200/70', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Tidak kompatibel' },
  ONLINE: { bg: 'bg-emerald-50 border-emerald-200/70', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Online' },
  OFFLINE: { bg: 'bg-rose-50 border-rose-200/70', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Offline' },
  UNKNOWN: { bg: 'bg-slate-50 border-slate-200/70', text: 'text-slate-500', dot: 'border-slate-400', label: 'Belum terhubung' },
  ACTIVE: { bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500', label: 'Aktif' },
  INACTIVE: { bg: 'bg-rose-500/10 border-rose-500/20', text: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500', label: 'Nonaktif' },
};

export function StatusBadge({ status, label: customLabel }: { status: string; label?: string }) {
  const conf = statusStyles[status] ?? {
    bg: 'bg-slate-50 border-slate-200/70',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    label: status,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-normal transition-colors ${conf.bg} ${conf.text}`}
    >
      <span
        className={`size-1.5 shrink-0 rounded-full ${conf.dot.includes('border') ? 'border ' + conf.dot : conf.dot}`}
        aria-hidden
      />
      <span>{customLabel ?? conf.label}</span>
    </span>
  );
}

const ORDER: JobStatus[] = ['PENDING', 'IN_PROGRESS', 'SUCCESS', 'FAILED', 'INCOMPATIBLE'];

export function JobSummaryBadges({ summary }: { summary: JobSummary }) {
  const items = ORDER.filter((s) => (summary[s] ?? 0) > 0);
  if (!items.length) return <span className="text-slate-400">-</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((s) => {
        const conf = statusStyles[s];
        return (
          <span
            key={s}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-normal ${conf.bg} ${conf.text}`}
          >
            <span
              className={`size-1.5 shrink-0 rounded-full ${conf.dot.includes('border') ? 'border ' + conf.dot : conf.dot}`}
              aria-hidden
            />
            <span>{conf.label}</span>
            <span className="font-medium tabular-nums">({summary[s]})</span>
          </span>
        );
      })}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-slate-800 md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

export function EmptyState({ loading, children }: { loading?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center p-10 text-sm text-muted-foreground">
      {loading ? 'Memuat...' : children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  color,
  hint,
  statusDot,
  onClick,
}: {
  label: string;
  value: number | string;
  color?: string;
  hint?: string;
  statusDot?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative flex flex-col justify-between rounded-xl bg-white p-4.5 border border-slate-200/80 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {statusDot && (
          <span
            className={`size-2 rounded-full ${
              statusDot.includes('border') ? 'border ' + statusDot : statusDot
            }`}
            aria-hidden
          />
        )}
      </div>
      <div className="mt-2.5">
        <div className={`text-2xl font-semibold leading-none tracking-tight tabular-nums ${color ?? 'text-slate-800'}`}>
          {value}
        </div>
        {hint && <p className="mt-1.5 text-xs text-slate-500 font-normal">{hint}</p>}
      </div>
    </div>
  );
}

export function DataTable({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head.map((h, i) => (
            <TableHead key={i}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'data',
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}) {
  if (totalItems <= 0) return null;

  const startIdx = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const endIdx = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-5 py-3">
      <span className="text-xs text-muted-foreground">
        Menampilkan <b className="text-foreground">{startIdx}-{endIdx}</b> dari <b className="text-foreground">{totalItems}</b> {itemLabel}
        {totalPages > 1 && (
          <span className="ml-2 font-normal text-muted-foreground/80">
            (Halaman {currentPage} dari {totalPages})
          </span>
        )}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
        >
          Sebelumnya
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
