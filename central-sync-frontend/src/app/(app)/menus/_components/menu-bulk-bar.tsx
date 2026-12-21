import { Button } from '@/components/ui/button';
import { CircleSlash, RotateCcw } from 'lucide-react';

interface MenuBulkBarProps {
  selectedCount: number;
  onDeactivate: () => void;
  onReactivate: () => void;
  onClearSelection: () => void;
}

export function MenuBulkBar({
  selectedCount,
  onDeactivate,
  onReactivate,
  onClearSelection,
}: MenuBulkBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-muted/50 px-4 py-3">
      <span className="text-sm font-medium">{selectedCount} menu dipilih</span>
      <Button size="sm" onClick={onDeactivate}>
        <CircleSlash className="mr-1.5 h-4 w-4" />
        Nonaktifkan
      </Button>
      <Button size="sm" variant="outline" onClick={onReactivate}>
        <RotateCcw className="mr-1.5 h-4 w-4" />
        Aktifkan kembali
      </Button>
      <Button size="sm" variant="ghost" onClick={onClearSelection}>
        Batal pilihan
      </Button>
    </div>
  );
}
