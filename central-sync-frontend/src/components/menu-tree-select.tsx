'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { Menu } from '@/lib/types';

export interface MenuTreeNode {
  menu: Menu;
  children: MenuTreeNode[];
}

export function buildMenuForest(menus: Menu[]) {
  const byCode = new Map<string, Menu>();
  for (const menu of menus) byCode.set(menu.menuCode, menu);

  const childrenByParent = new Map<string, Menu[]>();
  const roots: Menu[] = [];

  for (const menu of menus) {
    const parentCode = menu.parentCode ?? menu.currentVersion?.parentCode ?? null;
    const parent = parentCode && byCode.has(parentCode) ? parentCode : null;
    if (parent) {
      const list = childrenByParent.get(parent) ?? [];
      list.push(menu);
      childrenByParent.set(parent, list);
    } else {
      roots.push(menu);
    }
  }

  const sort = (list: Menu[]) =>
    [...list].sort(
      (a, b) => a.menuCode.localeCompare(b.menuCode, 'id', { numeric: true }) || a.id - b.id,
    );

  const byUuid = new Map<string, MenuTreeNode>();
  const parentUuid = new Map<string, string>();
  const order: string[] = [];

  const build = (menu: Menu): MenuTreeNode => {
    const node: MenuTreeNode = { menu, children: [] };
    byUuid.set(menu.uuid, node);
    order.push(menu.uuid);
    for (const child of sort(childrenByParent.get(menu.menuCode) ?? [])) {
      parentUuid.set(child.uuid, menu.uuid);
      node.children.push(build(child));
    }
    return node;
  };

  const rootNodes = sort(roots).map(build);
  return { rootNodes, byUuid, parentUuid, order };
}

function collectDescendants(node: MenuTreeNode, out: string[] = []) {
  for (const child of node.children) {
    out.push(child.menu.uuid);
    collectDescendants(child, out);
  }
  return out;
}

function collectAncestors(uuid: string, parentUuid: Map<string, string>, out: string[] = []) {
  const parent = parentUuid.get(uuid);
  if (parent) {
    out.push(parent);
    collectAncestors(parent, parentUuid, out);
  }
  return out;
}

export function MenuTreeSelect({
  menus,
  selected,
  onChange,
}: {
  menus: Menu[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const [query, setQuery] = useState('');
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());

  const forest = useMemo(() => buildMenuForest(menus), [menus]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const menu of menus) {
      const haystack = `${menu.menuCode} ${menu.currentVersion?.name ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) continue;
      set.add(menu.uuid);
      for (const parent of collectAncestors(menu.uuid, forest.parentUuid)) set.add(parent);
    }
    return set;
  }, [query, menus, forest.parentUuid]);

  const selectedMenus = useMemo(
    () => forest.order.filter((uuid) => selected.has(uuid)).map((uuid) => forest.byUuid.get(uuid)!.menu),
    [forest, selected],
  );

  function toggle(uuid: string) {
    const node = forest.byUuid.get(uuid);
    if (!node) return;
    const next = new Set(selected);

    if (next.has(uuid)) {
      next.delete(uuid);
      for (const childUuid of collectDescendants(node)) next.delete(childUuid);
    } else {
      next.add(uuid);
      for (const parentUuid of collectAncestors(uuid, forest.parentUuid)) next.add(parentUuid);
      for (const childUuid of collectDescendants(node)) next.add(childUuid);
    }

    onChange(next);
  }

  function toggleCollapsed(uuid: string) {
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  }

  function expandAll() {
    setCollapsedNodes(new Set());
  }

  function collapseAll() {
    const parents = new Set<string>();
    for (const node of forest.byUuid.values()) {
      if (node.children.length > 0) parents.add(node.menu.uuid);
    }
    setCollapsedNodes(parents);
  }

  const searching = query.trim().length > 0;

  function renderNodes(nodes: MenuTreeNode[]): ReactNode {
    return nodes.map((node) => {
      const uuid = node.menu.uuid;
      if (visible && !visible.has(uuid)) return null;

      const hasChildren = node.children.length > 0;
      const expanded = searching || !collapsedNodes.has(uuid);
      const checked = selected.has(uuid);
      const name = node.menu.currentVersion?.name ?? node.menu.menuCode;

      return (
        <div key={uuid}>
          <div
            className={cn(
              'flex items-center gap-1 rounded-md px-1 py-1 transition-colors hover:bg-muted/60',
              checked && 'bg-accent/40',
            )}
          >
            <button
              type="button"
              onClick={() => toggleCollapsed(uuid)}
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted',
                !hasChildren && 'invisible',
              )}
              aria-label={expanded ? 'Tutup cabang' : 'Buka cabang'}
              tabIndex={hasChildren ? 0 : -1}
            >
              {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            </button>

            <Checkbox checked={checked} onCheckedChange={() => toggle(uuid)} aria-label={`Pilih ${name}`} />

            <button
              type="button"
              onClick={() => toggle(uuid)}
              className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
            >
              <span className="truncate text-sm">{name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{node.menu.menuCode}</span>
              <Badge
                variant="outline"
                className="ml-auto shrink-0 border-border/70 bg-muted/40 px-1.5 py-0 text-xs text-muted-foreground"
              >
                {node.menu.currentVersion?.versionPatch ?? '-'}
              </Badge>
            </button>
          </div>

          {hasChildren && expanded && (
            <div className="ml-2.5 border-l border-border/60 pl-2">{renderNodes(node.children)}</div>
          )}
        </div>
      );
    });
  }

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          'flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-left text-sm shadow-xs transition-colors',
          'hover:border-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {selectedMenus.length === 0 ? (
            <span className="text-muted-foreground">Pilih menu…</span>
          ) : (
            <>
              {selectedMenus.slice(0, 2).map((menu) => (
                <span
                  key={menu.uuid}
                  className="inline-flex max-w-37.5 items-center truncate rounded-md border border-border/60 bg-accent px-2 py-0.5 text-xs text-accent-foreground"
                >
                  <span className="truncate">{menu.currentVersion?.name ?? menu.menuCode}</span>
                </span>
              ))}
              {selectedMenus.length > 2 && (
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  +{selectedMenus.length - 2}
                </span>
              )}
            </>
          )}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {selected.size > 0 ? `${selected.size} dipilih` : ''}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[min(94vw,440px)] gap-0 p-0">
        <div className="space-y-2 border-b border-border/70 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari kode atau nama menu…"
              className="h-9 pl-8"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">{selected.size} dipilih</span>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-sm" onClick={expandAll}>
                Buka semua
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-sm" onClick={collapseAll}>
                Tutup semua
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-sm text-muted-foreground"
                onClick={() => onChange(new Set())}
                disabled={selected.size === 0}
              >
                Bersihkan
              </Button>
            </div>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {forest.rootNodes.length === 0 ? (
            <p className="p-4 text-center text-sm text-muted-foreground">Belum ada menu.</p>
          ) : visible && visible.size === 0 ? (
            <p className="p-4 text-center text-sm text-muted-foreground">Tidak ada menu yang cocok.</p>
          ) : (
            renderNodes(forest.rootNodes)
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
