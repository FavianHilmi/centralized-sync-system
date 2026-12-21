import { useState, useMemo } from 'react';
import { EmptyState, StatusBadge, TablePagination } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fmtDate, timeAgo } from '@/lib/format';
import type { Hospital } from '@/lib/types';
import { FolderTree, Pencil } from 'lucide-react';

const PAGE_SIZE = 10;

interface HospitalTableProps {
  rows: Hospital[];
  totalCount: number;
  loading: boolean;
  isAdmin: boolean;
  onEdit: (hospital: Hospital) => void;
  onViewMenus: (hospital: Hospital) => void;
}

export function HospitalTable({
  rows,
  totalCount,
  loading,
  isAdmin,
  onEdit,
  onViewMenus,
}: HospitalTableProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalFiltered = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (activePage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, activePage]);

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
      {!rows.length ? (
        <EmptyState loading={loading}>
          {totalCount ? 'Tidak ada RS yang cocok dengan filter.' : 'Belum ada RS terdaftar.'}
        </EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/70 bg-muted/40">
                <tr>
                  <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Kode</th>
                  <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Nama</th>
                  <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Region</th>
                  <th className="px-5 py-2.5 text-center font-medium text-muted-foreground">Versi App</th>
                  <th className="px-5 py-2.5 text-center font-medium text-muted-foreground">Status</th>
                  <th className="px-5 py-2.5 text-center font-medium text-muted-foreground">Heartbeat</th>
                  <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">URL Agent</th>
                  <th className="px-5 py-2.5 text-center font-medium text-muted-foreground">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((h) => (
                  <tr
                    key={h.uuid}
                    className={`border-b border-border/60 last:border-0 hover:bg-muted/30 ${h.isActive ? '' : 'bg-muted/20 opacity-70'}`}
                  >
                    <td className="px-5 py-3">
                      <span className="rounded bg-muted px-1.5 py-0.5">{h.hospitalCode}</span>
                      {!h.isActive && (
                        <Badge variant="outline" className="ml-2 border-amber-200 bg-amber-50 text-amber-700">
                          Nonaktif
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-3 font-medium text-foreground">{h.hospitalName}</td>
                    <td className="px-5 py-3 text-muted-foreground">{h.region ?? '-'}</td>
                    <td className="px-5 py-3 text-center">{h.appVersion}</td>
                    <td className="px-5 py-3 text-center">
                      <StatusBadge status={h.connectionStatus} />
                    </td>
                    <td className="px-5 py-3 text-muted-foreground text-center" title={fmtDate(h.lastHeartbeatAt)}>
                      {timeAgo(h.lastHeartbeatAt)}
                    </td>
                    <td className="px-5 py-3 text-sm text-muted-foreground">{h.agentApiUrl}</td>
                    <td className="px-5 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onViewMenus(h)}
                          title="Lihat Menu RS"
                          className="h-8 w-8 p-0"
                        >
                          <FolderTree className="h-4 w-4 text-emerald-600" />
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEdit(h)}
                            title="Ubah data RS"
                            className="h-8 w-8 p-0"
                          >
                            <Pencil className="h-4 w-4 text-blue-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            currentPage={activePage}
            totalPages={totalPages}
            totalItems={totalFiltered}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            itemLabel="RS"
          />
        </>
      )}
    </div>
  );
}
