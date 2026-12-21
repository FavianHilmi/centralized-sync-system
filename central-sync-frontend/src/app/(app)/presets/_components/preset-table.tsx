import { useState, useMemo } from 'react';
import { EmptyState, TablePagination } from '@/components/common';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fmtDate } from '@/lib/format';
import type { Preset } from '@/lib/types';
import { Archive, Copy, Ellipsis, Eye, Lock, Pencil } from 'lucide-react';

const PAGE_SIZE = 10;

interface PresetTableProps {
  presets: Preset[];
  loading: boolean;
  canWrite: boolean;
  onShowDetail: (p: Preset) => void;
  onOpenEdit: (p: Preset) => void;
  onOpenClone: (p: Preset) => void;
  onOpenArchive: (p: Preset) => void;
}

export function PresetTable({
  presets,
  loading,
  canWrite,
  onShowDetail,
  onOpenEdit,
  onOpenClone,
  onOpenArchive,
}: PresetTableProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalItems = presets.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedPresets = useMemo(() => {
    const start = (activePage - 1) * PAGE_SIZE;
    return presets.slice(start, start + PAGE_SIZE);
  }, [presets, activePage]);

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
      {!presets.length ? (
        <EmptyState loading={loading}>Belum ada preset dibuat.</EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/70 bg-muted/40">
                <tr>
                  <th className="px-5 py-3 text-left font-medium text-muted-foreground">Nama Preset</th>
                  <th className="px-5 py-3 text-left font-medium text-muted-foreground">Deskripsi</th>
                  <th className="px-5 py-3 text-center font-medium text-muted-foreground">Versi</th>
                  <th className="px-5 py-3 text-center font-medium text-muted-foreground">Jumlah Menu</th>
                  <th className="px-5 py-3 text-center font-medium text-muted-foreground">Distribusi</th>
                  <th className="px-5 py-3 text-left font-medium text-muted-foreground">Dibuat</th>
                  <th className="px-5 py-3 text-center font-medium text-muted-foreground">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {paginatedPresets.map((p) => (
                  <tr key={p.uuid} className="hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <span>{p.presetName}</span>
                        {p.isLocked && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                            title="Preset ini sudah pernah didistribusikan sehingga terkunci (Read-Only)"
                          >
                            <Lock className="size-3" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground max-w-xs truncate">{p.description ?? '-'}</td>
                    <td className="px-5 py-3.5 text-center">
                      {p.version ? (p.version.startsWith('v') ? p.version : `v${p.version}`) : 'v1.0.0'}
                    </td>
                    <td className="px-5 py-3.5 text-foreground font-medium tabular-nums text-center">{p.itemCount} menu</td>
                    <td className="px-5 py-3.5 text-center">
                      {p.distribution?.isDistributed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          {p.distribution.distributedHospitalCount} RS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground">
                          <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                          Belum terdistribusi
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">{fmtDate(p.createdAt)}</td>
                    <td className="px-5 py-3.5 text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          title="Menu Aksi"
                        >
                          <Ellipsis className="size-4 cursor-pointer" />
                          <span className="sr-only">Aksi untuk {p.presetName}</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onClick={() => onShowDetail(p)}>
                            <Eye className="size-4" />
                            <span>Lihat Isi</span>
                          </DropdownMenuItem>

                          {canWrite && !p.isLocked && (
                            <DropdownMenuItem onClick={() => onOpenEdit(p)}>
                              <Pencil className="size-4" />
                              <span>Ubah</span>
                            </DropdownMenuItem>
                          )}

                          {canWrite && (
                            <DropdownMenuItem onClick={() => onOpenClone(p)}>
                              <Copy className="size-4 text-sky-500" />
                              <span>Duplikat</span>
                            </DropdownMenuItem>
                          )}

                          {canWrite && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => onOpenArchive(p)}
                              >
                                <Archive className="size-4" />
                                <span>Arsipkan</span>
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            currentPage={activePage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            itemLabel="preset"
          />
        </>
      )}
    </div>
  );
}
