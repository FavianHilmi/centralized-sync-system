import type { PresetItemConfig, SemVerType } from '../_types';

export function previewSemVer(currentVersion: string, bumpType: SemVerType): string {
  const clean = currentVersion.replace(/^v/, '');
  const parts = clean.split('.').map(Number);
  let [maj = 1, min = 0, pat = 0] = parts;
  if (isNaN(maj)) maj = 1;
  if (isNaN(min)) min = 0;
  if (isNaN(pat)) pat = 0;

  if (bumpType === 'MAJOR') {
    maj += 1;
    min = 0;
    pat = 0;
  } else if (bumpType === 'MINOR') {
    min += 1;
    pat = 0;
  } else if (bumpType === 'PATCH') {
    pat += 1;
  }
  return `v${maj}.${min}.${pat}`;
}

export function analyzeDiffAndRecommendBump(sourceItems: PresetItemConfig[], newItems: PresetItemConfig[]) {
  const sourceMap = new Map(sourceItems.map((it) => [it.menuUuid, it]));
  const newMap = new Map(newItems.map((it) => [it.menuUuid, it]));

  const added = newItems.filter((it) => !sourceMap.has(it.menuUuid));
  const removed = sourceItems.filter((it) => !newMap.has(it.menuUuid));

  let reorderedCount = 0;
  for (let i = 0; i < newItems.length; i++) {
    const it = newItems[i];
    const orig = sourceMap.get(it.menuUuid);
    if (orig && (orig.orderIndex !== i || orig.parentCode !== it.parentCode)) {
      reorderedCount++;
    }
  }

  const isIdentical =
    added.length === 0 &&
    removed.length === 0 &&
    reorderedCount === 0 &&
    sourceItems.length === newItems.length;

  let recommendedBump: SemVerType = 'PATCH';
  if (removed.length > 0) {
    recommendedBump = 'MAJOR';
  } else if (added.length > 0) {
    recommendedBump = 'MINOR';
  }

  return {
    added,
    removed,
    reorderedCount,
    isIdentical,
    recommendedBump,
  };
}
