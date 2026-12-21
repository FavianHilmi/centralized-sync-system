import type { PresetItemConfig } from '../_types';

export function getDescendantCodes(rootCode: string, items: PresetItemConfig[]): Set<string> {
  const result = new Set<string>();
  let currentLevel = [rootCode];
  while (currentLevel.length > 0) {
    const nextLevel: string[] = [];
    for (const item of items) {
      if (item.parentCode && currentLevel.includes(item.parentCode) && !result.has(item.menuCode)) {
        result.add(item.menuCode);
        nextLevel.push(item.menuCode);
      }
    }
    currentLevel = nextLevel;
  }
  return result;
}

export function getItemSubtree(rootIndex: number, items: PresetItemConfig[]) {
  const rootItem = items[rootIndex];
  if (!rootItem) return { movingItems: [], movingCodes: new Set<string>() };

  const descendants = getDescendantCodes(rootItem.menuCode, items);
  const movingCodes = new Set<string>([rootItem.menuCode, ...descendants]);

  const movingItems = items.filter((it) => movingCodes.has(it.menuCode));
  return { movingItems, movingCodes };
}

export function getItemDepth(item: PresetItemConfig, items: PresetItemConfig[]): number {
  let depth = 0;
  let curr = item.parentCode;
  const visited = new Set<string>();
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    depth++;
    const parent = items.find((it) => it.menuCode === curr);
    curr = parent?.parentCode || '';
  }
  return depth;
}

export function findSiblingIndex(index: number, direction: 'up' | 'down', items: PresetItemConfig[]): number | null {
  const current = items[index];
  if (!current) return null;
  const currentParent = current.parentCode || '';

  if (direction === 'up') {
    for (let i = index - 1; i >= 0; i--) {
      if ((items[i].parentCode || '') === currentParent) {
        return i;
      }
    }
  } else {
    for (let i = index + 1; i < items.length; i++) {
      if ((items[i].parentCode || '') === currentParent) {
        return i;
      }
    }
  }
  return null;
}

export function getSubtreeEndIndex(rootIndex: number, items: PresetItemConfig[]): number {
  const rootItem = items[rootIndex];
  if (!rootItem) return rootIndex;
  const descendants = getDescendantCodes(rootItem.menuCode, items);
  if (descendants.size === 0) return rootIndex;
  let lastIdx = rootIndex;
  for (let i = rootIndex + 1; i < items.length; i++) {
    if (descendants.has(items[i].menuCode)) {
      lastIdx = i;
    }
  }
  return lastIdx;
}
