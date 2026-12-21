import { useState, type Dispatch, type SetStateAction } from 'react';
import type { DropTargetPosition, PresetItemConfig } from '../_types';
import {
  findSiblingIndex,
  getDescendantCodes,
  getItemSubtree,
  getSubtreeEndIndex,
} from '../_utils/preset-tree-helpers';

export function usePresetTreeDnd(
  itemsConfig: PresetItemConfig[],
  setItemsConfig: Dispatch<SetStateAction<PresetItemConfig[]>>,
) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [dropPosition, setDropPosition] = useState<DropTargetPosition | null>(null);

  function detachFromParent(index: number) {
    setItemsConfig((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], parentCode: '' };
      return next;
    });
  }

  function handleDragStart(index: number, e: React.DragEvent) {
    setDraggedIndex(index);
    setDragOverIndex(null);
    setDropPosition(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  }

  function handleDragOver(index: number, e: React.DragEvent) {
    e.preventDefault();
    if (draggedIndex === null) return;

    const { movingCodes } = getItemSubtree(draggedIndex, itemsConfig);
    const targetItem = itemsConfig[index];
    if (!targetItem || movingCodes.has(targetItem.menuCode)) {
      e.dataTransfer.dropEffect = 'none';
      if (dragOverIndex !== null) {
        setDragOverIndex(null);
        setDropPosition(null);
      }
      return;
    }

    e.dataTransfer.dropEffect = 'move';

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const height = rect.height;

    let pos: DropTargetPosition;
    if (relY < height * 0.28) {
      pos = 'before';
    } else if (relY > height * 0.72) {
      pos = 'after';
    } else {
      pos = 'inside';
    }

    setDragOverIndex(index);
    setDropPosition(pos);
  }

  function handleDrop(targetIndex: number, e: React.DragEvent) {
    e.preventDefault();
    if (draggedIndex === null || dropPosition === null) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      setDropPosition(null);
      return;
    }

    const { movingItems, movingCodes } = getItemSubtree(draggedIndex, itemsConfig);
    const targetItem = itemsConfig[targetIndex];

    if (!targetItem || movingCodes.has(targetItem.menuCode)) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      setDropPosition(null);
      return;
    }

    setItemsConfig((prev) => {
      const remaining = prev.filter((it) => !movingCodes.has(it.menuCode));
      const targetIdxInRemaining = remaining.findIndex((it) => it.menuCode === targetItem.menuCode);
      if (targetIdxInRemaining === -1) return prev;

      const clonedMoving = movingItems.map((it) => ({ ...it }));
      const rootMoving = clonedMoving[0];

      let insertIndex = targetIdxInRemaining;

      if (dropPosition === 'inside') {
        rootMoving.parentCode = targetItem.menuCode;

        const targetDescendants = getDescendantCodes(targetItem.menuCode, remaining);
        let lastDescendantIdx = targetIdxInRemaining;
        for (let i = targetIdxInRemaining + 1; i < remaining.length; i++) {
          if (targetDescendants.has(remaining[i].menuCode)) {
            lastDescendantIdx = i;
          }
        }
        insertIndex = lastDescendantIdx + 1;
      } else if (dropPosition === 'before') {
        rootMoving.parentCode = targetItem.parentCode || '';
        insertIndex = targetIdxInRemaining;
      } else if (dropPosition === 'after') {
        rootMoving.parentCode = targetItem.parentCode || '';
        const targetDescendants = getDescendantCodes(targetItem.menuCode, remaining);
        let lastDescendantIdx = targetIdxInRemaining;
        for (let i = targetIdxInRemaining + 1; i < remaining.length; i++) {
          if (targetDescendants.has(remaining[i].menuCode)) {
            lastDescendantIdx = i;
          }
        }
        insertIndex = lastDescendantIdx + 1;
      }

      const nextList = [
        ...remaining.slice(0, insertIndex),
        ...clonedMoving,
        ...remaining.slice(insertIndex),
      ];

      return nextList.map((it, idx) => ({ ...it, orderIndex: idx }));
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
    setDropPosition(null);
  }

  function handleDragEnd() {
    setDraggedIndex(null);
    setDragOverIndex(null);
    setDropPosition(null);
  }

  function moveItem(index: number, direction: 'up' | 'down') {
    setItemsConfig((prev) => {
      const siblingIndex = findSiblingIndex(index, direction, prev);
      if (siblingIndex === null) return prev;

      const { movingItems, movingCodes } = getItemSubtree(index, prev);
      if (!movingItems.length) return prev;

      const remaining = prev.filter((it) => !movingCodes.has(it.menuCode));
      const siblingItem = prev[siblingIndex];
      const siblingIdxInRemaining = remaining.findIndex((it) => it.menuCode === siblingItem.menuCode);
      if (siblingIdxInRemaining === -1) return prev;

      let insertIndex: number;

      if (direction === 'up') {
        insertIndex = siblingIdxInRemaining;
      } else {
        const siblingSubtreeEnd = getSubtreeEndIndex(siblingIdxInRemaining, remaining);
        insertIndex = siblingSubtreeEnd + 1;
      }

      const nextList = [
        ...remaining.slice(0, insertIndex),
        ...movingItems,
        ...remaining.slice(insertIndex),
      ];

      return nextList.map((it, idx) => ({ ...it, orderIndex: idx }));
    });
  }

  return {
    draggedIndex,
    dragOverIndex,
    dropPosition,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    moveItem,
    detachFromParent,
  };
}
