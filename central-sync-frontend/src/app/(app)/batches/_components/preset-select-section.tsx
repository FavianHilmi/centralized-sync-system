import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Layers } from 'lucide-react';
import type { Preset } from '@/lib/types';

interface PresetSelectSectionProps {
  presets: Preset[];
  presetUuid: string;
  presetVersionTag: string;
  onPresetChange: (uuid: string) => void;
}

export function PresetSelectSection({
  presets,
  presetUuid,
  presetVersionTag,
  onPresetChange,
}: PresetSelectSectionProps) {
  const selectedPreset = presets.find((p) => p.uuid === presetUuid);

  const presetOptions = presets.map((p) => {
    const vTag = p.version ? (p.version.startsWith('v') ? p.version : `v${p.version}`) : 'v1.0.0';
    return {
      value: p.uuid,
      label: `${p.presetName} (${vTag}) — ${p.itemCount} menu`,
    };
  });

  return (
    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">1. Pilih Paket Rilis (Preset)</h2>
        </div>
        <Link
          href="/presets"
          className="text-sm font-medium text-sky-600 hover:underline inline-flex items-center gap-1"
        >
          Kelola Preset
        </Link>
      </div>

      {!presets.length ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0 text-amber-600" />
          <span>
            Belum ada Preset yang dibuat. Silakan buat preset di menu{' '}
            <Link href="/presets" className="font-semibold underline">
              Preset Menu
            </Link>{' '}
            terlebih dahulu sebelum mendistribusikan.
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          <Select
            items={presetOptions}
            value={presetUuid}
            onValueChange={(v) => v && onPresetChange(v)}
          >
            <SelectTrigger className="w-full sm:w-96 text-sm">
              <SelectValue placeholder="Pilih preset..." />
            </SelectTrigger>
            <SelectContent className="min-w-96">
              {presetOptions.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedPreset && (
            <div className="rounded-xl border border-border/80 bg-muted/40 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-foreground">
                  <Layers className="size-4 text-sky-600" />
                  <span className="font-medium text-sm">{selectedPreset.presetName}</span>
                  <span className="text-sm font-medium px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                    {presetVersionTag}
                  </span>
                </div>
                <span className="text-sm text-muted-foreground font-medium">
                  {selectedPreset.itemCount} menu terdaftar
                </span>
              </div>
              {selectedPreset.description && (
                <p className="text-sm text-muted-foreground">{selectedPreset.description}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
