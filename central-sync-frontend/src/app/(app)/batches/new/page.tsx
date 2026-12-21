'use client';

import { useRouter } from 'next/navigation';
import { useState, useMemo, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import { ErrorAlert, PageHeader } from '@/components/common';
import { Send } from 'lucide-react';
import { PresetSelectSection } from '../_components/preset-select-section';
import { ReleaseParamsSection } from '../_components/release-params-section';
import { TargetHospitalsSection } from '../_components/target-hospitals-section';

type Scope = 'ALL' | 'SELECTIVE';

export default function NewBatchPage() {
  const router = useRouter();
  const batches = useQuery(() => api.batches.list());
  const hospitals = useQuery(() => api.hospitals.list());
  const presets = useQuery(() => api.presets.list());

  const [presetUuid, setPresetUuid] = useState<string>('');
  const [minAppVersion, setMinAppVersion] = useState('v1.0.0');
  const [hospitalScope, setHospitalScope] = useState<Scope>('ALL');
  const [selHosp, setSelHosp] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Set default preset saat data presets termuat
  useMemo(() => {
    if (presets.data?.length && !presetUuid) {
      setPresetUuid(presets.data[0].uuid);
    }
  }, [presets.data, presetUuid]);

  const selectedPreset = presets.data?.find((p) => p.uuid === presetUuid);

  // Versi tag otomatis diambil dari versi Preset yang dipilih
  const presetVersionTag = useMemo(() => {
    if (!selectedPreset?.version) return 'v1.0.0';
    return selectedPreset.version.startsWith('v') ? selectedPreset.version : `v${selectedPreset.version}`;
  }, [selectedPreset]);

  // TargetVerNum otomatis dihitung sequential
  const nextTargetVerNum = useMemo(() => {
    if (!batches.data?.length) return 1;
    let max = 0;
    for (const b of batches.data) {
      if (b.targetVerNum > max) max = b.targetVerNum;
    }
    return max + 1;
  }, [batches.data]);

  const hospitalOptions = useMemo(() => {
    return (hospitals.data ?? []).filter((h) => h.isActive);
  }, [hospitals.data]);

  function toggleHosp(id: string) {
    setSelHosp((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!presetUuid) {
      return setError('Pilih Preset terlebih dahulu. Distribusi wajib menggunakan Preset.');
    }
    if (hospitalScope === 'SELECTIVE' && !selHosp.size) {
      return setError('Pilih minimal satu RS target.');
    }

    setSaving(true);
    try {
      const res = await api.batches.create({
        presetUuid,
        versionTag: presetVersionTag,
        targetVerNum: nextTargetVerNum,
        minAppVersion: minAppVersion.trim(),
        hospitalScope,
        ...(hospitalScope === 'SELECTIVE' ? { hospitalUuids: Array.from(selHosp) } : {}),
      });

      router.push(`/batches/${res.uuid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHeader
        title="Buat Distribusi Menu"
        subtitle="Rilis dan kirimkan paket blueprint preset menu ke Rumah Sakit tujuan."
      />
      <ErrorAlert message={error ?? hospitals.error ?? presets.error} />

      <form onSubmit={submit} className="space-y-5">
        {/* Step 1: Pilih Preset */}
        <PresetSelectSection
          presets={presets.data ?? []}
          presetUuid={presetUuid}
          presetVersionTag={presetVersionTag}
          onPresetChange={setPresetUuid}
        />

        {/* Step 2: Parameter Rilis Distribusi */}
        <ReleaseParamsSection
          presetVersionTag={presetVersionTag}
          nextTargetVerNum={nextTargetVerNum}
          minAppVersion={minAppVersion}
          onMinAppVersionChange={setMinAppVersion}
        />

        {/* Step 3: RS Tujuan */}
        <TargetHospitalsSection
          hospitalScope={hospitalScope}
          onHospitalScopeChange={setHospitalScope}
          hospitalOptions={hospitalOptions}
          selectedHospitalUuids={selHosp}
          onToggleHospital={toggleHosp}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="lg" onClick={() => router.push('/batches')}>
            Batal
          </Button>
          <Button type="submit" disabled={saving || !presets.data?.length} size="lg">
            <Send className="size-4 mr-1.5" />
            {saving ? 'Memproses Pengiriman...' : 'Distribusikan'}
          </Button>
        </div>
      </form>
    </div>
  );
}
