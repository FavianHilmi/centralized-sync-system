import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, Folder, Plus, Search, X } from 'lucide-react';
import type { Menu } from '@/lib/types';

interface PresetCatalogPanelProps {
  menus: Menu[];
  selectedUuidSet: Set<string>;
  onAddMenu: (menu: Menu) => void;
  onAddGroup: (groupList: Menu[]) => void;
}

export function PresetCatalogPanel({
  menus,
  selectedUuidSet,
  onAddMenu,
  onAddGroup,
}: PresetCatalogPanelProps) {
  const [catalogSearch, setCatalogSearch] = useState('');

  // Kelompokkan menu katalog berdasarkan modul
  const groupedCatalog = useMemo(() => {
    const list = menus ?? [];
    const q = catalogSearch.trim().toLowerCase();

    const filtered = list.filter((m) => {
      if (!q) return true;
      const code = m.menuCode.toLowerCase();
      const mName = m.name.toLowerCase();
      const path = (m.path ?? '').toLowerCase();
      return code.includes(q) || mName.includes(q) || path.includes(q);
    });

    const groups: Record<string, typeof list> = {};
    for (const m of filtered) {
      let groupName = 'Modul Utama / Umum';
      const path = m.path?.trim() ?? '';
      if (path.startsWith('/')) {
        const seg = path.split('/')[1];
        if (seg) {
          groupName = seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ');
        }
      } else if (m.menuCode.includes('-')) {
        const prefix = m.menuCode.split('-')[0];
        groupName = `Modul ${prefix}`;
      }

      if (!groups[groupName]) groups[groupName] = [];
      groups[groupName].push(m);
    }

    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [menus, catalogSearch]);

  return (
    <div className="col-span-5 flex flex-col rounded-xl border border-border/80 bg-muted/30 overflow-hidden">
      <div className="p-3 border-b border-border bg-card shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Folder className="size-5 text-sky-600" />
            Katalog Menu Pusat
          </Label>
          <span className="text-sm text-muted-foreground">
            {menus.length} tersedia
          </span>
        </div>
        <div className="relative">
          <Search className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari kode, nama, path..."
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            className="h-7 text-xs pl-8 bg-muted/40"
          />
          {catalogSearch && (
            <button
              type="button"
              onClick={() => setCatalogSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {!groupedCatalog.length ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            Tidak ada menu yang sesuai pencarian.
          </div>
        ) : (
          groupedCatalog.map(([groupName, groupList]) => {
            const allInGroupSelected = groupList.every((m) => selectedUuidSet.has(m.uuid));

            return (
              <div key={groupName} className="rounded-lg border border-border/70 bg-card overflow-hidden shadow-2xs">
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-muted/50 border-b border-border/60">
                  <span className="text-[15px] font-semibold text-foreground flex items-center gap-1.5">
                    <Folder className="size-4 text-muted-foreground" />
                    {groupName}
                  </span>
                  {!allInGroupSelected && (
                    <button
                      type="button"
                      onClick={() => onAddGroup(groupList)}
                      className="text-sm text-sky-600 hover:underline font-medium"
                    >
                      + Tambah Semua
                    </button>
                  )}
                </div>
                <div className="divide-y divide-border/40">
                  {groupList.map((m) => {
                    const isSelected = selectedUuidSet.has(m.uuid);

                    return (
                      <div
                        key={m.uuid}
                        className={`flex items-center justify-between p-2 text-xs transition-colors ${
                          isSelected ? 'bg-sky-500/5 text-muted-foreground' : 'hover:bg-muted/40'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-medium text-[15px] text-foreground truncate">
                            {m.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <span>{m.menuCode}</span>
                            {m.path && (
                              <>
                                <span>•</span>
                                <span className="truncate">{m.path}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 shrink-0">
                            <Check className="size-4" />
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onAddMenu(m)}
                            className="h-6 px-2 text-sm text-sky-600 border-sky-500/30 hover:bg-sky-500/10 shrink-0"
                          >
                            <Plus className="size-4 mr-0.5" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
