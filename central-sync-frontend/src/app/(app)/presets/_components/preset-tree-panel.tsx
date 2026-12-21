import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { AlertTriangle, ArrowLeft, ListTree, Trash2 } from 'lucide-react';
import type { DropTargetPosition, PresetItemConfig } from '../_types';
import { getItemSubtree } from '../_utils/preset-tree-helpers';
import { PresetTreeRow } from './preset-tree-row';

interface PresetTreePanelProps {
  itemsConfig: PresetItemConfig[];
  onClearAll: () => void;
  draggedIndex: number | null;
  dragOverIndex: number | null;
  dropPosition: DropTargetPosition | null;
  onDragStart: (idx: number, e: React.DragEvent) => void;
  onDragOver: (idx: number, e: React.DragEvent) => void;
  onDrop: (idx: number, e: React.DragEvent) => void;
  onDragEnd: () => void;
  onMoveItem: (idx: number, direction: 'up' | 'down') => void;
  onDetachParent: (idx: number) => void;
  onRemoveItem: (idx: number) => void;
  onRemoveInactive?: () => void;
}

export function PresetTreePanel({
  itemsConfig,
  onClearAll,
  draggedIndex,
  dragOverIndex,
  dropPosition,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveItem,
  onDetachParent,
  onRemoveItem,
  onRemoveInactive,
}: PresetTreePanelProps) {
  const movingInfo = draggedIndex !== null ? getItemSubtree(draggedIndex, itemsConfig) : null;
  const inactiveCount = itemsConfig.filter((it) => it.menuActive === false).length;

  return (
    <div className="col-span-7 flex flex-col rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
      <div className="p-3 border-b border-border bg-muted/30 flex items-center justify-between shrink-0">
        <div>
          <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <ListTree className="size-4 text-muted-foreground" />
            Susunan Menu Preset ({itemsConfig.length} menu)
          </Label>
        </div>
        {itemsConfig.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearAll}
            className="h-6 text-xs text-destructive hover:bg-destructive/10 px-2"
          >
            Kosongkan
          </Button>
        )}
      </div>

      {inactiveCount > 0 && (
        <div className="m-3 mb-0 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50/80 p-2.5 text-xs text-rose-800 shrink-0 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="size-4 text-rose-600 shrink-0" />
            <span>
              Terdapat <b>{inactiveCount}</b> menu nonaktif dalam preset ini. Hapus menu nonaktif sebelum menyimpan.
            </span>
          </div>
          {onRemoveInactive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRemoveInactive}
              className="h-6 shrink-0 gap-1 text-[11px] border-rose-300 text-rose-700 hover:bg-rose-100 hover:text-rose-800 dark:border-rose-800 dark:text-rose-300"
            >
              <Trash2 className="size-3" />
              Bersihkan
            </Button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {!itemsConfig.length ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center text-xs text-muted-foreground space-y-2">
            <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <ArrowLeft className="size-5" />
            </div>
            <p className="font-medium text-foreground">Preset masih kosong</p>
            <p className="max-w-xs text-[11px] text-muted-foreground">
              Pilih menu dari modul katalog di sebelah kiri untuk mulai merancang susunan menu preset ini.
            </p>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 border-b border-border bg-muted/60 backdrop-blur-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-center w-7"></th>
                <th className="px-2.5 py-2 text-left w-8">No</th>
                <th className="px-3 py-2 text-left">Nama & Kode Menu</th>
                <th className="px-3 py-2 text-left w-44">Parent (Induk)</th>
                <th className="px-2 py-2 text-center w-16">Geser</th>
                <th className="px-2 py-2 text-center w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {itemsConfig.map((item, idx) => {
                const isMoving = movingInfo ? movingInfo.movingCodes.has(item.menuCode) : false;
                const isOver = dragOverIndex === idx && !isMoving;

                return (
                  <PresetTreeRow
                    key={item.menuUuid}
                    item={item}
                    idx={idx}
                    itemsConfig={itemsConfig}
                    isMoving={isMoving}
                    isOver={isOver}
                    dropPosition={isOver ? dropPosition : null}
                    onDragStart={onDragStart}
                    onDragOver={onDragOver}
                    onDrop={onDrop}
                    onDragEnd={onDragEnd}
                    onMoveItem={onMoveItem}
                    onDetachParent={onDetachParent}
                    onRemoveItem={onRemoveItem}
                  />
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
