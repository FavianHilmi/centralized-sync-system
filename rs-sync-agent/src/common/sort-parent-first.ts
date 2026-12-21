export function sortParentFirst<T extends { menu_code: string; parent_code?: string | null }>(items: T[]): T[] {
  const byCode = new Map(items.map((i) => [i.menu_code, i]));
  const state = new Map<string, 1 | 2>();
  const out: T[] = [];

  const visit = (item: T) => {
    const s = state.get(item.menu_code);
    if (s === 2) return;
    if (s === 1) throw new Error(`parent_code melingkar pada ${item.menu_code}`);
    state.set(item.menu_code, 1);
    const parent = item.parent_code ? byCode.get(item.parent_code) : undefined;
    if (parent) visit(parent);
    state.set(item.menu_code, 2);
    out.push(item);
  };
  items.forEach(visit);
  return out;
}
