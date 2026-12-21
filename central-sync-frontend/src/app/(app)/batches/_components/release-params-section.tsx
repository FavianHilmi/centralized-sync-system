import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CheckCircle2 } from 'lucide-react';

interface ReleaseParamsSectionProps {
  presetVersionTag: string;
  nextTargetVerNum: number;
  minAppVersion: string;
  onMinAppVersionChange: (val: string) => void;
}

export function ReleaseParamsSection({
  presetVersionTag,
  nextTargetVerNum,
  minAppVersion,
  onMinAppVersionChange,
}: ReleaseParamsSectionProps) {
  return (
    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">2. Parameter Rilis</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-muted-foreground">Tag Versi (Preset)</Label>
          <div className="flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-muted/50 text-sm font-medium text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
            <span>{presetVersionTag}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-muted-foreground">Nomor Rilis (Auto Sequential)</Label>
          <Input
            type="number"
            min={1}
            value={nextTargetVerNum}
            readOnly
            disabled
            className="text-sm bg-muted/30"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-muted-foreground">Versi Aplikasi Minimum RS</Label>
          <Input
            value={minAppVersion}
            onChange={(e) => onMinAppVersionChange(e.target.value)}
            required
            maxLength={50}
            className="text-sm"
          />
        </div>
      </div>
    </div>
  );
}
