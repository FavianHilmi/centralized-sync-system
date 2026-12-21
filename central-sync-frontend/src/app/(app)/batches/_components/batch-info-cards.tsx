import { fmtDate } from '@/lib/format';
import type { BatchDetail } from '@/lib/types';

interface BatchInfoCardsProps {
  batch: BatchDetail;
}

export function BatchInfoCards({ batch }: BatchInfoCardsProps) {
  const cards = [
    { label: 'Min. app', value: batch.minAppVersion },
    { label: 'Menu', value: batch._count?.items ?? 0 },
    { label: 'RS target', value: batch._count?.jobs ?? batch.totalJobs ?? 0 },
    { label: 'Dibuat', value: fmtDate(batch.createdAt) },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((item) => (
        <div key={item.label} className="rounded-xl border border-border/70 bg-card p-5 shadow-sm">
          <div className="text-sm font-medium text-muted-foreground">
            {item.label}
          </div>
          <div className="mt-1.5 font-medium">{item.value}</div>
        </div>
      ))}
    </div>
  );
}
