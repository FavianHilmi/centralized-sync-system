import Link from 'next/link';
import { fmtDate } from '@/lib/format';
import { JobSummaryBadges, TablePagination } from '@/components/common';
import type { BatchListItem } from '@/lib/types';

interface BatchTableProps {
  batches: BatchListItem[];
  totalItems: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function BatchTable({
  batches,
  totalItems,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
}: BatchTableProps) {
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border/70 bg-muted/40">
            <tr>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Batch</th>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Versi</th>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Cakupan</th>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Min. app</th>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Status job</th>
              <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Dibuat</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.uuid} className="border-b border-border/60 last:border-0 hover:bg-muted/30 transition-colors">
                <td className="px-5 py-3">
                  <Link href={`/batches/${b.uuid}`} className="font-medium hover:underline text-foreground">
                    {b.batchCode}
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <span className="font-medium">{b.versionTag}</span>
                </td>
                <td className="px-5 py-3 text-xs text-muted-foreground">
                  Menu: {b.menuScope}
                  <br />
                  RS: {b.hospitalScope}
                </td>
                <td className="px-5 py-3">{b.minAppVersion}</td>
                <td className="px-5 py-3">
                  <JobSummaryBadges summary={b.jobSummary ?? b.jobCounts ?? {}} />
                </td>
                <td className="px-5 py-3 text-muted-foreground">{fmtDate(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TablePagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={onPageChange}
        itemLabel="batch"
      />
    </>
  );
}
