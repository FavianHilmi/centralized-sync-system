import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';

export const ALL_STATUS = '__all__';

interface HospitalFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: string;
  onStatusChange: (value: string) => void;
  showInactive: boolean;
  onShowInactiveChange: (value: boolean) => void;
}

const statusOptions = [
  { value: ALL_STATUS, label: 'Semua status' },
  { value: 'ONLINE', label: 'ONLINE' },
  { value: 'OFFLINE', label: 'OFFLINE' },
  { value: 'UNKNOWN', label: 'Belum pernah terhubung' },
];

export function HospitalFilterBar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  showInactive,
  onShowInactiveChange,
}: HospitalFilterBarProps) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-5">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari kode atau nama RS"
            aria-label="Cari RS"
            className="pl-8"
          />
        </div>
        <Select items={statusOptions} value={status} onValueChange={(v) => onStatusChange(v ?? ALL_STATUS)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={showInactive}
            onCheckedChange={(v) => onShowInactiveChange(!!v)}
            aria-label="Tampilkan RS nonaktif"
          />
          Tampilkan RS nonaktif
        </div>
      </div>
    </div>
  );
}
