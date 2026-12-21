import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface PresetDiscardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmDiscard: () => void;
}

export function PresetDiscardDialog({
  open,
  onOpenChange,
  onConfirmDiscard,
}: PresetDiscardDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buang Perubahan?</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Ada perubahan susunan menu atau form preset yang belum disimpan. Jika Anda keluar sekarang, perubahan tersebut tidak akan disimpan.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Lanjut Mengedit
          </Button>
          <Button variant="destructive" size="lg" onClick={onConfirmDiscard}>
            Buang Perubahan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
