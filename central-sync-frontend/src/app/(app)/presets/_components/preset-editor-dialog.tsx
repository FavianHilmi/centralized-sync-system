import { useMemo, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, Copy, AlertTriangle } from 'lucide-react';
import type { Menu, Preset } from '@/lib/types';
import type { EditingState, PresetItemConfig } from '../_types';
import { usePresetTreeDnd } from '../_hooks/use-preset-tree-dnd';
import { PresetCatalogPanel } from './preset-catalog-panel';
import { PresetTreePanel } from './preset-tree-panel';

interface PresetEditorDialogProps {
  editing: EditingState;
  onClose: () => void;
  name: string;
  setName: (name: string) => void;
  version: string;
  setVersion: (version: string) => void;
  description: string;
  setDescription: (description: string) => void;
  itemsConfig: PresetItemConfig[];
  setItemsConfig: Dispatch<SetStateAction<PresetItemConfig[]>>;
  menus: Menu[];
  formError: string | null;
  saving: boolean;
  loadingNextVer: boolean;
  onProceed: (e: FormEvent) => void;
  onRemoveInactive?: () => void;
}

export function PresetEditorDialog({
  editing,
  onClose,
  name,
  setName,
  version,
  setVersion,
  description,
  setDescription,
  itemsConfig,
  setItemsConfig,
  menus,
  formError,
  saving,
  loadingNextVer,
  onProceed,
  onRemoveInactive,
}: PresetEditorDialogProps) {
  const isNew = editing === 'new';
  const isCloneMode = Boolean(editing && typeof editing === 'object' && 'cloneSource' in editing);

  const selectedUuidSet = useMemo(() => new Set(itemsConfig.map((it) => it.menuUuid)), [itemsConfig]);

  const {
    draggedIndex,
    dragOverIndex,
    dropPosition,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    moveItem,
    detachFromParent,
  } = usePresetTreeDnd(itemsConfig, setItemsConfig);

  function addMenuToPreset(m: Menu) {
    if (selectedUuidSet.has(m.uuid)) return;
    setItemsConfig((prev) => [
      ...prev,
      {
        menuUuid: m.uuid,
        menuCode: m.menuCode,
        name: m.name,
        path: m.path ?? null,
        icon: m.icon ?? null,
        parentCode: '',
        orderIndex: prev.length,
      },
    ]);
  }

  function addGroupToPreset(groupList: Menu[]) {
    const unselected = groupList.filter((m) => !selectedUuidSet.has(m.uuid));
    if (!unselected.length) return;
    setItemsConfig((prev) => [
      ...prev,
      ...unselected.map((m, idx) => ({
        menuUuid: m.uuid,
        menuCode: m.menuCode,
        name: m.name,
        path: m.path ?? null,
        icon: m.icon ?? null,
        parentCode: '',
        orderIndex: prev.length + idx,
      })),
    ]);
  }

  function removePresetItem(index: number) {
    setItemsConfig((prev) => {
      const removed = prev[index];
      const next = prev.filter((_, i) => i !== index);
      return next.map((it, idx) => ({
        ...it,
        parentCode: it.parentCode === removed.menuCode ? '' : it.parentCode,
        orderIndex: idx,
      }));
    });
  }

  return (
    <Dialog open={editing !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[96vw] max-w-350 h-[90vh] sm:max-w-350 sm:w-[96vw] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="shrink-0 pb-3 border-b border-border">
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-lg font-medium flex items-center gap-2">
              {isCloneMode ? (
                <>
                  <Copy className="size-5 text-sky-600" />
                  <span>Duplikat Susunan Preset: {(editing as { cloneSource: Preset }).cloneSource.presetName}</span>
                </>
              ) : isNew ? (
                'Desain Preset Baru'
              ) : (
                `Ubah Susunan Preset: ${name}`
              )}
            </DialogTitle>
          </div>
        </DialogHeader>

        <form onSubmit={onProceed} className="flex flex-col flex-1 min-h-0 space-y-4 pt-3">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 shrink-0 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle className="size-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {/* Nama, Versi & Deskripsi */}
          <div className="grid grid-cols-12 gap-4 shrink-0">
            <div className={`${isCloneMode ? 'col-span-6' : 'col-span-5'} space-y-2`}>
              <Label htmlFor="preset-name">Nama Preset {isCloneMode ? 'Baru' : ''}</Label>
              <Input
                id="preset-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={150}
              />
            </div>

            {!isCloneMode && (
              <div className="col-span-2 space-y-2">
                <Label htmlFor="preset-version">Versi Rilis</Label>
                <Input
                  id="preset-version"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  required
                  maxLength={20}
                  placeholder="1.0.0"
                />
              </div>
            )}

            <div className={`${isCloneMode ? 'col-span-6' : 'col-span-5'} space-y-2`}>
              <Label htmlFor="preset-desc">Deskripsi Singkat</Label>
              <Input
                id="preset-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={255}
              />
            </div>
          </div>

          {/* Dual Listbox: 2 Kolom Sejajar */}
          <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
            {/* Kolom Kiri: Katalog Master Menu */}
            <PresetCatalogPanel
              menus={menus}
              selectedUuidSet={selectedUuidSet}
              onAddMenu={addMenuToPreset}
              onAddGroup={addGroupToPreset}
            />

            {/* Kolom Kanan: Penyusun Hierarki & Drag-and-Drop Urutan */}
            <PresetTreePanel
              itemsConfig={itemsConfig}
              onClearAll={() => setItemsConfig([])}
              draggedIndex={draggedIndex}
              dragOverIndex={dragOverIndex}
              dropPosition={dropPosition}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onDragEnd={handleDragEnd}
              onMoveItem={moveItem}
              onDetachParent={detachFromParent}
              onRemoveItem={removePresetItem}
              onRemoveInactive={onRemoveInactive}
            />
          </div>

          {/* Footer Form */}
          <div className="flex items-center justify-between pt-3 border-t border-border shrink-0">
            <span className="text-sm text-muted-foreground">
              Total <b>{itemsConfig.length}</b> menu terdaftar dalam preset ini
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="lg" onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" size="lg" disabled={saving || loadingNextVer}>
                {loadingNextVer ? (
                  'Memuat Versi...'
                ) : saving ? (
                  'Menyimpan...'
                ) : isCloneMode ? (
                  <>
                    <span>Lanjut</span>
                    <ArrowRight className="size-5 ml-0.5" />
                  </>
                ) : isNew ? (
                  'Simpan Preset'
                ) : (
                  'Perbarui Preset'
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
