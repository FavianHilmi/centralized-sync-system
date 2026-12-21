'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import { useAuth } from '@/lib/auth-context';
import { Layers } from 'lucide-react';
import { toast } from 'sonner';
import type { Preset, PresetDetail } from '@/lib/types';
import { ErrorAlert, PageHeader } from '@/components/common';

import type { EditingState, PresetItemConfig, SemVerType, Step2CloneState } from './_types';
import { analyzeDiffAndRecommendBump } from './_utils/preset-semver';
import { PresetTable } from './_components/preset-table';
import { PresetEditorDialog } from './_components/preset-editor-dialog';
import { PresetDiscardDialog } from './_components/preset-discard-dialog';
import { PresetStep2Dialog } from './_components/preset-step2-dialog';
import { PresetDetailDialog } from './_components/preset-detail-dialog';
import { PresetArchiveDialog } from './_components/preset-archive-dialog';
import { PresetInactiveAlertDialog } from './_components/preset-inactive-alert-dialog';

export default function PresetsPage() {
  const { canWrite } = useAuth();
  const presets = useQuery(() => api.presets.list());
  const menus = useQuery(() => api.menus.list());

  // Editing state: null = closed, 'new' = buat baru, Preset = edit, { cloneSource: Preset } = mode klon
  const [editing, setEditing] = useState<EditingState>(null);
  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [description, setDescription] = useState('');
  const [itemsConfig, setItemsConfig] = useState<PresetItemConfig[]>([]);
  const [initialItemsConfig, setInitialItemsConfig] = useState<PresetItemConfig[]>([]);
  const [initialFormState, setInitialFormState] = useState<{ name: string; description: string }>({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showInactiveAlert, setShowInactiveAlert] = useState(false);

  // State Dialog Langkah 2 Konfirmasi Kloning
  const [step2Clone, setStep2Clone] = useState<Step2CloneState | null>(null);
  const [loadingNextVer, setLoadingNextVer] = useState(false);

  // State Konfirmasi Unsaved Changes saat menutup editor
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [detail, setDetail] = useState<PresetDetail | null>(null);
  const [archiving, setArchiving] = useState<Preset | null>(null);

  const inactiveItems = useMemo(
    () => itemsConfig.filter((it) => it.menuActive === false),
    [itemsConfig],
  );

  // Deteksi dirty state
  const isDirty = useMemo(() => {
    if (!editing) return false;
    if (name !== initialFormState.name) return true;
    if (description !== initialFormState.description) return true;
    if (itemsConfig.length !== initialItemsConfig.length) return true;
    for (let i = 0; i < itemsConfig.length; i++) {
      const a = itemsConfig[i];
      const b = initialItemsConfig[i];
      if (!b || a.menuUuid !== b.menuUuid || a.parentCode !== b.parentCode) {
        return true;
      }
    }
    return false;
  }, [editing, name, description, itemsConfig, initialFormState, initialItemsConfig]);

  // Load items saat editing Preset atau Kloning
  useEffect(() => {
    if (!editing || editing === 'new') return;
    const targetUuid = 'cloneSource' in editing ? editing.cloneSource.uuid : editing.uuid;
    let cancelled = false;
    api.presets
      .get(targetUuid)
      .then((d) => {
        if (cancelled) return;
        const loadedItems = d.items.map((i, idx) => ({
          menuUuid: i.menuUuid,
          menuCode: i.menuCode,
          name: i.name,
          path: i.path ?? null,
          icon: i.icon ?? null,
          parentCode: i.parentCode ?? '',
          orderIndex: i.orderIndex ?? idx,
          menuActive: i.menuActive ?? true,
        }));
        setItemsConfig(loadedItems);
        setInitialItemsConfig(loadedItems);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
    };
  }, [editing]);

  async function openNew() {
    setName('');
    setDescription('');
    setItemsConfig([]);
    setInitialItemsConfig([]);
    setInitialFormState({ name: '', description: '' });
    setFormError(null);
    setEditing('new');

    try {
      const verInfo = await api.presets.previewNextVersion();
      if (!presets.data?.length) {
        setVersion('1.0.0');
      } else {
        setVersion(verInfo.nextMinor.replace(/^v/, ''));
      }
    } catch {
      setVersion('1.0.0');
    }
  }

  function openEdit(p: Preset) {
    if (p.isLocked) {
      toast.warning('Preset terkunci karena sudah didistribusikan', {
        description: 'Gunakan tombol Duplikat (Kloning) untuk membuat preset revisi baru.',
      });
      return;
    }
    setName(p.presetName);
    setVersion(p.version || '1.0.0');
    setDescription(p.description ?? '');
    setInitialFormState({ name: p.presetName, description: p.description ?? '' });
    setFormError(null);
    setEditing(p);
  }

  function openClone(p: Preset) {
    const defaultCloneName = `${p.presetName} (Duplikat)`;
    setName(defaultCloneName);
    setVersion(p.version || '1.0.0');
    setDescription(p.description ?? '');
    setInitialFormState({ name: defaultCloneName, description: p.description ?? '' });
    setFormError(null);
    setEditing({ cloneSource: p });
  }

  function handleCloseEditor() {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      setEditing(null);
    }
  }

  function cleanInactiveItems(items: PresetItemConfig[]): PresetItemConfig[] {
    const inactiveCodes = new Set(items.filter((it) => it.menuActive === false).map((it) => it.menuCode));
    if (!inactiveCodes.size) return items;

    const byCode = new Map(items.map((it) => [it.menuCode, it]));
    const remaining = items.filter((it) => !inactiveCodes.has(it.menuCode));
    return remaining.map((it, idx) => {
      let parent = it.parentCode;
      if (parent && inactiveCodes.has(parent)) {
        const parentObj = byCode.get(parent);
        parent = parentObj?.parentCode && !inactiveCodes.has(parentObj.parentCode) ? parentObj.parentCode : '';
      }
      return {
        ...it,
        parentCode: parent,
        orderIndex: idx,
      };
    });
  }

  async function executeSave(itemsToSave: PresetItemConfig[]) {
    // Mode klon
    if (editing && typeof editing === 'object' && 'cloneSource' in editing) {
      const source = editing.cloneSource;
      const diff = analyzeDiffAndRecommendBump(initialItemsConfig, itemsToSave);

      setLoadingNextVer(true);
      try {
        const verInfo = await api.presets.previewNextVersion(source.uuid);
        setStep2Clone({
          source,
          nextVersionInfo: verInfo,
          recommendedBump: diff.recommendedBump,
          bumpType: diff.recommendedBump,
          diff,
        });
      } catch (err) {
        toast.error('Gagal mengambil pratinjau versi berikutnya: ' + (err instanceof Error ? err.message : String(err)));
        setStep2Clone({
          source,
          recommendedBump: diff.recommendedBump,
          bumpType: diff.recommendedBump,
          diff,
        });
      } finally {
        setLoadingNextVer(false);
      }
      return;
    }

    // Mode biasa (Create / Update)
    setSaving(true);
    try {
      const body = {
        presetName: name.trim(),
        version: version.trim() || '1.0.0',
        description: description.trim() || undefined,
        items: itemsToSave.map((it, idx) => ({
          menuUuid: it.menuUuid,
          parentCode: it.parentCode || null,
          orderIndex: idx,
        })),
      };
      if (editing === 'new') {
        await api.presets.create(body);
        toast.success(`Preset "${body.presetName}" (${body.version}) dibuat`);
      } else if (editing) {
        await api.presets.update((editing as Preset).uuid, body);
        toast.success(`Preset "${body.presetName}" diperbarui`);
      }
      setEditing(null);
      await presets.reload(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('nonaktif')) {
        setShowInactiveAlert(true);
      }
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleProceedFromEditor(e: FormEvent) {
    e.preventDefault();
    if (!itemsConfig.length) {
      setFormError('Pilih minimal satu menu untuk preset ini dari katalog sebelah kiri');
      return;
    }
    setFormError(null);

    // Deteksi menu nonaktif sebelum memproses
    const inactives = itemsConfig.filter((it) => it.menuActive === false);
    if (inactives.length > 0) {
      setShowInactiveAlert(true);
      return;
    }

    await executeSave(itemsConfig);
  }

  function handleRemoveInactiveOnly() {
    setItemsConfig((prev) => cleanInactiveItems(prev));
    setShowInactiveAlert(false);
    toast.info('Menu nonaktif telah dibersihkan dari susunan preset.');
  }

  async function handleRemoveInactiveAndSave() {
    const cleaned = cleanInactiveItems(itemsConfig);
    setItemsConfig(cleaned);
    setShowInactiveAlert(false);

    if (!cleaned.length) {
      setFormError('Tidak ada menu aktif yang tersisa dalam preset ini.');
      return;
    }

    toast.info('Menu nonaktif dibersihkan. Memproses penyimpanan...');
    await executeSave(cleaned);
  }

  async function handleFinalCloneSubmit() {
    if (!step2Clone) return;
    setSaving(true);
    try {
      const cleanedItems = cleanInactiveItems(itemsConfig);
      const body = {
        presetName: name.trim(),
        description: description.trim() || undefined,
        bumpType: step2Clone.bumpType,
        items: cleanedItems.map((it, idx) => ({
          menuUuid: it.menuUuid,
          parentCode: it.parentCode || null,
          orderIndex: idx,
        })),
      };

      const res = await api.presets.clone(step2Clone.source.uuid, body);
      toast.success(`Preset duplikat "${res.presetName}" (${res.version}) berhasil dibuat`);
      setStep2Clone(null);
      setEditing(null);
      await presets.reload(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function showDetail(p: Preset) {
    try {
      const d = await api.presets.get(p.uuid);
      setDetail(d);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  async function archive() {
    if (!archiving) return;
    try {
      await api.presets.archive(archiving.uuid);
      toast.success(`Preset "${archiving.presetName}" diarsipkan`);
      setArchiving(null);
      await presets.reload(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="mx-auto w-full space-y-6">
      <PageHeader
        title="Preset Menu"
        subtitle="Paket rilis tampilan menu RS. Tentukan susunan menu, hierarki parent-child, dan urutan khusus per tipe rumah sakit dengan versi SemVer."
        actions={
          canWrite ? (
            <Button onClick={openNew}>
              <Layers className="h-4 w-4 mr-1.5" />
              Buat Preset Baru
            </Button>
          ) : undefined
        }
      />
      <ErrorAlert message={presets.error} />

      {/* Tabel Daftar Preset */}
      <PresetTable
        presets={presets.data ?? []}
        loading={presets.loading}
        canWrite={canWrite}
        onShowDetail={showDetail}
        onOpenEdit={openEdit}
        onOpenClone={openClone}
        onOpenArchive={setArchiving}
      />

      {/* Editor Modal Dual-Listbox (Buat, Edit, & Kloning) */}
      <PresetEditorDialog
        editing={editing}
        onClose={handleCloseEditor}
        name={name}
        setName={setName}
        version={version}
        setVersion={setVersion}
        description={description}
        setDescription={setDescription}
        itemsConfig={itemsConfig}
        setItemsConfig={setItemsConfig}
        menus={menus.data ?? []}
        formError={formError}
        saving={saving}
        loadingNextVer={loadingNextVer}
        onProceed={handleProceedFromEditor}
        onRemoveInactive={handleRemoveInactiveOnly}
      />

      {/* Dialog Konfirmasi Unsaved Changes */}
      <PresetDiscardDialog
        open={showDiscardConfirm}
        onOpenChange={setShowDiscardConfirm}
        onConfirmDiscard={() => {
          setShowDiscardConfirm(false);
          setEditing(null);
        }}
      />

      {/* Dialog Peringatan Menu Nonaktif */}
      <PresetInactiveAlertDialog
        open={showInactiveAlert}
        onOpenChange={setShowInactiveAlert}
        inactiveItems={inactiveItems}
        onRemoveAndSave={handleRemoveInactiveAndSave}
        saving={saving}
      />

      {/* Dialog Langkah 2: Review Perubahan & Pemilihan Versi SemVer Kloning */}
      <PresetStep2Dialog
        step2Clone={step2Clone}
        onClose={() => setStep2Clone(null)}
        onSelectBumpType={(type: SemVerType) => {
          if (step2Clone) {
            setStep2Clone({ ...step2Clone, bumpType: type });
          }
        }}
        onSubmit={handleFinalCloneSubmit}
        saving={saving}
      />

      {/* Detail Isi Preset Drawer/Dialog */}
      <PresetDetailDialog
        detail={detail}
        onClose={() => setDetail(null)}
      />

      {/* Konfirmasi Arsip */}
      <PresetArchiveDialog
        archiving={archiving}
        onClose={() => setArchiving(null)}
        onConfirm={archive}
      />
    </div>
  );
}
