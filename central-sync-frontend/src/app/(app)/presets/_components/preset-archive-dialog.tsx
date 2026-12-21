import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Preset } from '@/lib/types';

interface PresetArchiveDialogProps {
  archiving: Preset | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function PresetArchiveDialog({
  archiving,
  onClose,
  onConfirm,
}: PresetArchiveDialogProps) {
  return (
    <Dialog open={archiving !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Arsipkan Preset?</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-xs text-muted-foreground">
          <p>
            Preset <b>{archiving?.presetName}</b> akan diarsipkan dan tidak muncul di pilihan distribusi baru. Batch lama yang pernah memakainya tetap tersimpan utuh di RS.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button variant="destructive" onClick={onConfirm}>
              Arsipkan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
