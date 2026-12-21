import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { MenuBulkConfirmState } from '../_types';

interface MenuConfirmDialogProps {
  confirm: MenuBulkConfirmState | null;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
}

export function MenuConfirmDialog({
  confirm,
  onClose,
  onConfirm,
  busy,
}: MenuConfirmDialogProps) {
  return (
    <Dialog open={confirm !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {confirm?.action === 'deactivate' ? 'Nonaktifkan Menu' : 'Aktifkan Kembali Menu'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {confirm?.action === 'deactivate'
              ? `Apakah Anda yakin ingin menonaktifkan ${confirm.uuids.length} menu? Menu yang dinonaktifkan tidak akan disertakan pada paket preset baru.`
              : `Aktifkan kembali ${confirm?.uuids.length} menu ke dalam katalog aktif.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant={confirm?.action === 'deactivate' ? 'destructive' : 'default'}
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? 'Memproses...' : confirm?.action === 'deactivate' ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
