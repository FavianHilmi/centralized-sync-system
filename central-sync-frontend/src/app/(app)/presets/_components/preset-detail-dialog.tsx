import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Lock } from 'lucide-react';
import type { PresetDetail } from '@/lib/types';

interface PresetDetailDialogProps {
  detail: PresetDetail | null;
  onClose: () => void;
}

export function PresetDetailDialog({ detail, onClose }: PresetDetailDialogProps) {
  return (
    <Dialog open={detail !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="flex items-center gap-2">
              <span>{detail?.presetName}</span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 border border-sky-500/20">
                {detail?.version ? (detail.version.startsWith('v') ? detail.version : `v${detail.version}`) : 'v1.0.0'}
              </span>
            </DialogTitle>
            {detail?.isLocked && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
                <Lock className="size-3" />
                Terdistribusi
              </span>
            )}
          </div>
        </DialogHeader>

        {detail && (
          <div className="max-h-96 overflow-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 border-b border-border bg-muted/60 font-medium text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2 text-left w-10">No</th>
                  <th className="px-3.5 py-2 text-left">Menu</th>
                  <th className="px-3.5 py-2 text-left">Route Path</th>
                  <th className="px-3.5 py-2 text-left">Parent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {detail.items.map((i, idx) => (
                  <tr key={i.menuUuid} className="hover:bg-muted/30">
                    <td className="px-3.5 py-2 text-muted-foreground tabular-nums">{idx + 1}</td>
                    <td className="px-3.5 py-2">
                      <div className="font-medium text-sm text-foreground">{i.name}</div>
                      <div className="text-xs text-muted-foreground">{i.menuCode}</div>
                    </td>
                    <td className="px-3.5 py-2 text-sm text-muted-foreground">
                      {i.path || '-'}
                    </td>
                    <td className="px-3.5 py-2">
                      {i.parentCode ? (
                        <span className="text-sm bg-muted/80 px-1.5 py-0.5 rounded">
                          {i.parentCode}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">Root (Utama)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
