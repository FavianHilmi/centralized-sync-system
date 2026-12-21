import { useState, useMemo } from 'react';
import { EmptyState, StatusBadge, TablePagination } from '@/components/common';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import type { Menu } from '@/lib/types';
import { CircleSlash, Edit2, Ellipsis, RotateCcw, Search, X } from 'lucide-react';

const PAGE_SIZE = 10;

interface MenuTableProps {
  menus: Menu[];
  totalRawCount: number;
  loading: boolean;
  canWrite: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  showInactive: boolean;
  onShowInactiveChange: (value: boolean) => void;
  selected: Set<string>;
  onToggleSelectAll: () => void;
  onToggleSelect: (uuid: string) => void;
  onEdit: (menu: Menu) => void;
  onDeactivate: (uuid: string) => void;
  onReactivate: (uuid: string) => void;
}

export function MenuTable({
  menus,
  totalRawCount,
  loading,
  canWrite,
  search,
  onSearchChange,
  showInactive,
  onShowInactiveChange,
  selected,
  onToggleSelectAll,
  onToggleSelect,
  onEdit,
  onDeactivate,
  onReactivate,
}: MenuTableProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalFiltered = menus.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedMenus = useMemo(() => {
    const start = (activePage - 1) * PAGE_SIZE;
    return menus.slice(start, start + PAGE_SIZE);
  }, [menus, activePage]);

  const allVisibleSelected =
    paginatedMenus.length > 0 && paginatedMenus.every((m: Menu) => selected.has(m.uuid));

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari kode atau nama menu..."
              aria-label="Cari menu"
              className="h-8 pl-8 pr-8"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox
              checked={showInactive}
              onCheckedChange={(v) => onShowInactiveChange(!!v)}
              aria-label="Tampilkan menu nonaktif"
            />
            Tampilkan menu nonaktif
          </div>
        </div>
        <span className="text-sm text-muted-foreground">
          {search
            ? `${menus.length} dari ${totalRawCount} menu cocok`
            : `${menus.length} menu di katalog`}
        </span>
      </div>

      {!menus.length ? (
        <EmptyState loading={loading}>
          {search ? 'Tidak ada menu yang cocok dengan pencarian.' : 'Belum ada menu di katalog.'}
        </EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
            <thead className="border-b border-border/70 bg-muted/40">
              <tr>
                {canWrite && (
                  <th className="w-10 px-5 py-3 text-center">
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={onToggleSelectAll}
                      aria-label="Pilih semua menu terlihat"
                    />
                  </th>
                )}
                <th className="px-5 py-3 text-left font-medium text-muted-foreground">Kode Menu</th>
                <th className="px-5 py-3 text-left font-medium text-muted-foreground">Nama Menu</th>
                <th className="px-5 py-3 text-left font-medium text-muted-foreground">Route Path</th>
                <th className="px-5 py-3 text-center font-medium text-muted-foreground">Icon</th>
                <th className="px-5 py-3 text-center font-medium text-muted-foreground">Status</th>
                <th className="px-5 py-3 text-center font-medium text-muted-foreground">Distribusi</th>
                <th className="px-5 py-3 text-center font-medium text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paginatedMenus.map((m: Menu) => {
                const isInactive = !!m.deletedAt;
                const isChecked = selected.has(m.uuid);

                return (
                  <tr
                    key={m.uuid}
                    className={`hover:bg-muted/30 transition-colors ${isChecked ? 'bg-primary/5' : ''}`}
                  >
                    {canWrite && (
                      <td className="px-5 py-3.5 text-center">
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => onToggleSelect(m.uuid)}
                          aria-label={`Pilih ${m.menuCode}`}
                        />
                      </td>
                    )}
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {m.menuCode}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {m.name}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">
                      {m.path || <span className="text-muted-foreground/40 italic">-</span>}
                    </td>
                    <td className="px-5 py-3.5 text-center text-muted-foreground">
                      {m.icon || <span className="text-muted-foreground/40 italic">-</span>}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <StatusBadge status={isInactive ? 'INACTIVE' : 'ACTIVE'} />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {m.distribution?.isDistributed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          {m.distribution.distributedHospitalCount} RS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground">
                          <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                          Belum ada
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {canWrite && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                            title="Menu Aksi"
                          >
                            <Ellipsis className="size-4 cursor-pointer" />
                            <span className="sr-only">Aksi untuk {m.name}</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem onClick={() => onEdit(m)}>
                              <Edit2 className="size-4" />
                              <span>Edit</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {isInactive ? (
                              <DropdownMenuItem
                                onClick={() => onReactivate(m.uuid)}
                                className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                              >
                                <RotateCcw className="size-4" />
                                <span>Aktifkan</span>
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => onDeactivate(m.uuid)}
                              >
                                <CircleSlash className="size-4" />
                                <span>Nonaktifkan</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={activePage}
          totalPages={totalPages}
          totalItems={totalFiltered}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          itemLabel="menu"
        />
      </>
    )}
  </div>
);
}
