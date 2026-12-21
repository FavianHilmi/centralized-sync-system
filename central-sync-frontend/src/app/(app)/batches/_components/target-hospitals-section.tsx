import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { Hospital } from '@/lib/types';

type Scope = 'ALL' | 'SELECTIVE';

interface TargetHospitalsSectionProps {
  hospitalScope: Scope;
  onHospitalScopeChange: (scope: Scope) => void;
  hospitalOptions: Hospital[];
  selectedHospitalUuids: Set<string>;
  onToggleHospital: (uuid: string) => void;
}

export function TargetHospitalsSection({
  hospitalScope,
  onHospitalScopeChange,
  hospitalOptions,
  selectedHospitalUuids,
  onToggleHospital,
}: TargetHospitalsSectionProps) {
  return (
    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">3. Rumah Sakit Tujuan</h2>
      </div>

      <RadioGroup
        value={hospitalScope}
        onValueChange={(v) => onHospitalScopeChange(v as Scope)}
      >
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
            <RadioGroupItem value="ALL" /> Semua RS Aktif ({hospitalOptions.length} RS)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
            <RadioGroupItem value="SELECTIVE" /> Pilih Sebagian RS
          </label>
        </div>
      </RadioGroup>

      {hospitalScope === 'SELECTIVE' && (
        <div className="rounded-lg border border-border p-3 max-h-72 overflow-y-auto space-y-2 bg-muted/20">
          {hospitalOptions.map((h) => {
            const currentVer = h.lastAppliedBatch?.versionTag;

            return (
              <div
                key={h.uuid}
                className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 hover:bg-muted/40 transition-colors"
              >
                <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer flex-1">
                  <Checkbox
                    checked={selectedHospitalUuids.has(h.uuid)}
                    onCheckedChange={() => onToggleHospital(h.uuid)}
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{h.hospitalCode}</span>
                    <span className="text-muted-foreground">-</span>
                    <span>{h.hospitalName}</span>
                    <span className="text-xs text-muted-foreground">({h.appVersion})</span>
                  </div>
                </label>

                <div className="flex items-center gap-2 shrink-0">
                  {currentVer ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 text-muted-foreground px-2 py-0.5 text-xs font-normal"
                      title="Versi preset yang terpasang saat ini di RS"
                    >
                      <span>Versi aktif: {currentVer}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">
                      Belum ada preset terpasang
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          <div className="mt-2 text-sm font-medium text-sky-600">{selectedHospitalUuids.size} RS dipilih</div>
        </div>
      )}
    </div>
  );
}
