import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { PresetItemConfig } from '../_types';

interface PresetInactiveAlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inactiveItems: PresetItemConfig[];
  onRemoveAndSave: () => void;
  saving?: boolean;
}

export function PresetInactiveAlertDialog({
  open,
  onOpenChange,
  inactiveItems,
  onRemoveAndSave,
  saving = false,
}: PresetInactiveAlertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-start gap-3 text-rose-600 dark:text-rose-400">
            <div className="flex size-9 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/60 shrink-0 mt-0.5">
              <AlertTriangle className="size-5 text-rose-600" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-foreground">
                Terdapat Menu yang Sudah Dinonaktifkan
              </DialogTitle>
              {/* <DialogDescription className="text-[13px] text-muted-foreground mt-1 mr-5">
                Preset tidak dapat disimpan karena memuat menu yang statusnya sudah dinonaktifkan di Katalog Master Menu.
              </DialogDescription> */}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <p className="text-sm font-medium text-foreground">
            Daftar menu nonaktif ({inactiveItems.length} menu):
          </p>
          <div className="max-h-52 overflow-y-auto rounded-lg border border-border bg-muted/40 p-2.5 divide-y divide-border/60 text-xs">
            {inactiveItems.map((it) => (
              <div key={it.menuUuid} className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-sm text-muted-foreground/80">
                    {it.name}
                  </div>
                  <div className="text-[12px] text-muted-foreground">
                    {it.menuCode} {it.path ? `• ${it.path}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-muted-foreground">
            Menu nonaktif di atas harus dikeluarkan dari preset agar blueprint dapat disimpan dan didistribusikan ke Rumah Sakit.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Kembali
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            onClick={onRemoveAndSave}
            disabled={saving}
            className="gap-1.5"
          >
            <Trash2 className="size-4" />
            {saving ? 'Menyimpan...' : 'Hapus Menu Nonaktif & Simpan'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
