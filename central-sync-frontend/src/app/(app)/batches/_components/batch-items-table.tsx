import { EmptyState } from '@/components/common';
import type { BatchItemRow } from '@/lib/types';

interface BatchItemsTableProps {
  items: BatchItemRow[];
  loading: boolean;
}

export function BatchItemsTable({ items, loading }: BatchItemsTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
      <div className="border-b border-border/70 px-5 py-4 font-medium">Menu dalam batch</div>
      {!items.length ? (
        <EmptyState loading={loading}>Belum ada item.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border/70 bg-muted/40">
              <tr>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Kode</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Nama</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Parent</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Aksi</th>
                <th className="px-5 py-2.5 text-left font-medium text-muted-foreground">Versi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.menuUuid} className="border-b border-border/60 last:border-0">
                  <td className="px-5 py-3">{it.menuCode}</td>
                  <td className="px-5 py-3">{it.name}</td>
                  <td className="px-5 py-3 text-muted-foreground">{it.parentCode ?? '-'}</td>
                  <td className="px-5 py-3">{it.actionType}</td>
                  <td className="px-5 py-3">{it.versionPatch}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
