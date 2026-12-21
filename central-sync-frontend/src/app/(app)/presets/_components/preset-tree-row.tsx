import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowDown, ArrowUp, CornerDownRight, GripVertical, Trash2, X } from 'lucide-react';
import type { DropTargetPosition, PresetItemConfig } from '../_types';
import { findSiblingIndex, getItemDepth } from '../_utils/preset-tree-helpers';

interface PresetTreeRowProps {
  item: PresetItemConfig;
  idx: number;
  itemsConfig: PresetItemConfig[];
  isMoving: boolean;
  isOver: boolean;
  dropPosition: DropTargetPosition | null;
  onDragStart: (idx: number, e: React.DragEvent) => void;
  onDragOver: (idx: number, e: React.DragEvent) => void;
  onDrop: (idx: number, e: React.DragEvent) => void;
  onDragEnd: () => void;
  onMoveItem: (idx: number, direction: 'up' | 'down') => void;
  onDetachParent: (idx: number) => void;
  onRemoveItem: (idx: number) => void;
}

export function PresetTreeRow({
  item,
  idx,
  itemsConfig,
  isMoving,
  isOver,
  dropPosition,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveItem,
  onDetachParent,
  onRemoveItem,
}: PresetTreeRowProps) {
  const depth = getItemDepth(item, itemsConfig);
  const childCount = itemsConfig.filter((c) => c.parentCode === item.menuCode).length;
  const parentItem = item.parentCode ? itemsConfig.find((p) => p.menuCode === item.parentCode) : null;
  const parentName = parentItem?.name || item.parentCode;

  const hasPrevSibling = findSiblingIndex(idx, 'up', itemsConfig) !== null;
  const hasNextSibling = findSiblingIndex(idx, 'down', itemsConfig) !== null;

  let dropEffectClasses = '';
  if (isOver && dropPosition === 'inside') {
    dropEffectClasses = 'bg-accent/40 ring-2 ring-primary/40 shadow-md rounded-lg relative z-20';
  } else if (isOver && dropPosition === 'before') {
    dropEffectClasses = 'border-t-2 border-foreground/70 bg-muted/30';
  } else if (isOver && dropPosition === 'after') {
    dropEffectClasses = 'border-b-2 border-foreground/70 bg-muted/30';
  }

  return (
    <tr
      key={item.menuUuid}
      draggable
      onDragStart={(e) => onDragStart(idx, e)}
      onDragOver={(e) => onDragOver(idx, e)}
      onDrop={(e) => onDrop(idx, e)}
      onDragEnd={onDragEnd}
      className={`transition-all select-none group ${
        isMoving
          ? 'opacity-35 bg-muted/50'
          : item.menuActive === false
            ? 'bg-muted/90 hover:bg-muted/60 dark:bg-muted/30 dark:hover:bg-muted/40'
            : 'hover:bg-muted/40'
      } ${dropEffectClasses}`}
    >
      <td className="px-2 py-2 text-center cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground">
        <GripVertical className="size-3.5 inline-block" />
      </td>
      <td className="px-2.5 py-2 text-muted-foreground tabular-nums">{idx + 1}</td>
      <td className="px-3 py-2">
        <div
          className="flex items-center gap-1.5 flex-wrap"
          style={{ paddingLeft: `${depth * 18}px` }}
        >
          {depth > 0 && <CornerDownRight className="size-3 text-muted-foreground/60 shrink-0" />}
          <span
            className={`font-medium text-sm ${
              item.menuActive === false
                ? 'line-through text-muted-foreground'
                : depth > 0
                  ? 'text-foreground/90'
                  : 'text-foreground'
            }`}
          >
            {item.name}
          </span>
          {/* {item.menuActive === false && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded shrink-0 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400">
              <AlertTriangle className="size-3 text-rose-500 shrink-0" />
              Nonaktif
            </span>
          )} */}
          {childCount > 0 && (
            <span className="text-sm text-muted-foreground bg-blue/70 px-1.5 py-0.2 rounded border border-border/70 shrink-0 ml-1">
              {childCount} sub-menu
            </span>
          )}
        </div>
        <div
          className="text-[13px] text-muted-foreground flex items-center gap-1 mt-0.5"
          style={{ paddingLeft: `${depth * 18}px` }}
        >
          <span>{item.menuCode}</span>
          {item.path && <span>• {item.path}</span>}
        </div>

        {isOver && dropPosition === 'inside' && (
          <div
            className="flex items-center gap-1.5 text-[14px] font-medium text-primary mt-1"
            style={{ paddingLeft: `${depth * 18}px` }}
          >
            <CornerDownRight className="size-3 shrink-0" />
            <span>Akan menjadi sub-menu di dalam menu ini</span>
          </div>
        )}
      </td>
      <td className="px-3 py-2">
        {item.parentCode ? (
          <div className="flex items-center justify-between gap-1 max-w-42.5 group/parent">
            <div className="flex items-center gap-1.5 min-w-0 text-muted-foreground">
              <span className="truncate text-sm font-medium text-foreground/80" title={`Sub-menu dari: ${parentName}`}>
                {parentName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDetachParent(idx)}
              className="opacity-0 group-hover/parent:opacity-100 transition-opacity text-muted-foreground hover:text-foreground p-0.5 rounded hover:bg-muted shrink-0"
              title="Lepas dari induk (jadikan menu utama)"
            >
              <X className="size-3" />
            </button>
          </div>
        ) : (
          <span className="text-sm">
            Root (Menu Utama)
          </span>
        )}
      </td>
      <td className="px-2 py-2 text-center">
        <div className="inline-flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!hasPrevSibling}
            onClick={() => onMoveItem(idx, 'up')}
            className="h-6 w-6 p-0 hover:text-foreground disabled:opacity-30"
            title="Pindah ke atas (beserta sub-menu)"
          >
            <ArrowUp className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!hasNextSibling}
            onClick={() => onMoveItem(idx, 'down')}
            className="h-6 w-6 p-0 hover:text-foreground disabled:opacity-30"
            title="Pindah ke bawah (beserta sub-menu)"
          >
            <ArrowDown className="size-4" />
          </Button>
        </div>
      </td>
      <td className="px-2 py-2 text-center">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onRemoveItem(idx)}
          className="h-6 w-6 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10"
          title="Hapus dari preset"
        >
          <Trash2 className="size-4" />
        </Button>
      </td>
    </tr>
  );
}
