import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup } from '@/components/ui/radio-group';
import { Info } from 'lucide-react';
import type { SemVerType, Step2CloneState } from '../_types';
import { previewSemVer } from '../_utils/preset-semver';

interface PresetStep2DialogProps {
  step2Clone: Step2CloneState | null;
  onClose: () => void;
  onSelectBumpType: (type: SemVerType) => void;
  onSubmit: () => void;
  saving: boolean;
}

export function PresetStep2Dialog({
  step2Clone,
  onClose,
  onSelectBumpType,
  onSubmit,
  saving,
}: PresetStep2DialogProps) {
  return (
    <Dialog open={step2Clone !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tinjau & Tetapkan Versi</DialogTitle>
        </DialogHeader>

        {step2Clone && (
          <div className="space-y-4 pt-1 text-xs">
            {/* Alert jika identik tanpa perubahan */}
            {step2Clone.diff.isIdentical ? (
              <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-muted-foreground flex items-start gap-2.5">
                <Info className="size-4 shrink-0 text-muted-foreground mt-0.5" />
                <div>
                  <span className="font-medium text-sm text-foreground block">Susunan menu tidak berubah</span>
                  <span className="text-sm text-muted-foreground">
                    Susunan menu, parent, dan urutan identik dengan preset sumber. Preset duplikat akan dibuat dengan susunan yang sama.
                  </span>
                </div>
              </div>
            ) : (
              /* Ringkasan Diff */
              <div className="rounded-lg border border-border/70 bg-muted/30 p-3 space-y-2">
                <div className="text-sm font-medium text-muted-foreground">Ringkasan perubahan:</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {step2Clone.diff.added.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-sm text-emerald-700 dark:text-emerald-400">
                      {step2Clone.diff.added.length} menu baru
                    </span>
                  )}
                  {step2Clone.diff.removed.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-sm text-rose-700 dark:text-rose-400">
                      {step2Clone.diff.removed.length} menu dihapus
                    </span>
                  )}
                  {step2Clone.diff.reorderedCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-0.5 text-sm text-blue-700 dark:text-blue-400">
                      {step2Clone.diff.reorderedCount} posisi/parent diubah
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Selector Kenaikan Versi SemVer */}
            <div className="space-y-3 rounded-lg border border-border/70 p-3.5 bg-card">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-foreground">Tipe kenaikan versi</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">Target rilis:</span>
                  <span className="font-medium text-sm px-2 py-0.5 rounded-md bg-muted text-foreground border border-border">
                    {step2Clone.nextVersionInfo
                      ? step2Clone.bumpType === 'PATCH'
                        ? step2Clone.nextVersionInfo.nextPatch
                        : step2Clone.bumpType === 'MINOR'
                        ? step2Clone.nextVersionInfo.nextMinor
                        : step2Clone.nextVersionInfo.nextMajor
                      : previewSemVer(step2Clone.source.version || '1.0.0', step2Clone.bumpType)}
                  </span>
                </div>
              </div>

              {step2Clone.nextVersionInfo && step2Clone.nextVersionInfo.highestVersion !== step2Clone.source.version && (
                <div className="flex items-start gap-2 text-[14px] text-muted-foreground bg-muted/40 p-2.5 rounded-md border border-border/60">
                  <Info className="size-4 shrink-0 mt-0.5 text-muted-foreground" />
                  <span>
                    Preset sumber adalah <b>{step2Clone.source.version}</b>, namun versi rilis tertinggi dalam sistem adalah <b>{step2Clone.nextVersionInfo.highestVersion}</b>. Versi target dinaikkan dari versi tertinggi tersebut untuk menjaga kronologi rilis global.
                  </span>
                </div>
              )}

              <RadioGroup
                value={step2Clone.bumpType}
                onValueChange={(v) => onSelectBumpType(v as SemVerType)}
                className="grid grid-cols-3 gap-2 pt-1"
              >
                {/* Pilihan Patch */}
                <div
                  className={`relative flex flex-col items-center justify-center p-3 rounded-lg border text-center cursor-pointer transition-colors ${
                    step2Clone.bumpType === 'PATCH'
                      ? 'border-foreground/30 bg-muted/60 text-foreground ring-1 ring-border'
                      : 'border-border/70 bg-card hover:bg-muted/30 text-muted-foreground'
                  }`}
                  onClick={() => onSelectBumpType('PATCH')}
                >
                  {step2Clone.recommendedBump === 'PATCH' && (
                    <span className="absolute -top-2 px-2 py-0.2 rounded-full border border-border bg-card text-[9px] font-medium text-muted-foreground shadow-xs">
                      Disarankan
                    </span>
                  )}
                  <span className="font-semibold text-lg text-foreground">Patch</span>
                  <span className="text-sm mt-0.5">+0.0.1 (koreksi)</span>
                </div>

                {/* Pilihan Minor */}
                <div
                  className={`relative flex flex-col items-center justify-center p-3 rounded-lg border text-center cursor-pointer transition-colors ${
                    step2Clone.bumpType === 'MINOR'
                      ? 'border-foreground/30 bg-muted/60 text-foreground ring-1 ring-border'
                      : 'border-border/70 bg-card hover:bg-muted/30 text-muted-foreground'
                  }`}
                  onClick={() => onSelectBumpType('MINOR')}
                >
                  {step2Clone.recommendedBump === 'MINOR' && (
                    <span className="absolute -top-2 px-2 py-0.2 rounded-full border border-border bg-card text-[9px] font-medium text-muted-foreground shadow-xs">
                      Disarankan
                    </span>
                  )}
                  <span className="font-semibold text-lg text-foreground">Minor</span>
                  <span className="text-sm text-muted-foreground mt-0.5">+0.1.0 (menu baru)</span>
                </div>

                {/* Pilihan Major */}
                <div
                  className={`relative flex flex-col items-center justify-center p-3 rounded-lg border text-center cursor-pointer transition-colors ${
                    step2Clone.bumpType === 'MAJOR'
                      ? 'border-foreground/30 bg-muted/60 text-foreground ring-1 ring-border'
                      : 'border-border/70 bg-card hover:bg-muted/30 text-muted-foreground'
                  }`}
                  onClick={() => onSelectBumpType('MAJOR')}
                >
                  {step2Clone.recommendedBump === 'MAJOR' && (
                    <span className="absolute -top-2 px-2 py-0.2 rounded-full border border-border bg-card text-sm font-medium text-muted-foreground shadow-xs">
                      Disarankan
                    </span>
                  )}
                  <span className="font-semibold text-lg text-foreground">Major</span>
                  <span className="text-sm text-muted-foreground mt-0.5">+1.0.0 (rombak)</span>
                </div>
              </RadioGroup>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-border/70">
              <Button variant="outline" size="lg" onClick={onClose}>
                Kembali
              </Button>
              <Button size="lg" onClick={onSubmit} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Preset'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
