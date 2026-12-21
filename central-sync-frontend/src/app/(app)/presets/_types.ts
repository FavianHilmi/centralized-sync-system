import type { Preset } from '@/lib/types';

export interface PresetItemConfig {
  menuUuid: string;
  menuCode: string;
  name: string;
  path: string | null;
  icon?: string | null;
  parentCode: string;
  orderIndex: number;
  menuActive?: boolean;
}

export type DropTargetPosition = 'before' | 'inside' | 'after';

export type SemVerType = 'PATCH' | 'MINOR' | 'MAJOR';

export type EditingState = Preset | 'new' | { cloneSource: Preset } | null;

export interface Step2CloneState {
  source: Preset;
  nextVersionInfo?: {
    sourceVersion: string;
    highestVersion: string;
    nextPatch: string;
    nextMinor: string;
    nextMajor: string;
  };
  recommendedBump: SemVerType;
  bumpType: SemVerType;
  diff: {
    added: PresetItemConfig[];
    removed: PresetItemConfig[];
    reorderedCount: number;
    isIdentical: boolean;
  };
}
