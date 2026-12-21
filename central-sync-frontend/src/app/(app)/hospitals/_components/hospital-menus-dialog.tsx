'use client';

import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { fmtDate, timeAgo } from '@/lib/format';
import type { Hospital } from '@/lib/types';
import { AlertTriangle, FolderTree, Info, RefreshCw, Search, X } from 'lucide-react';

interface HospitalMenusDialogProps {
  hospital: Hospital | null;
  onClose: () => void;
}

type MenuData = Awaited<ReturnType<typeof api.hospitals.getMenus>>;

export function HospitalMenusDialog({ hospital, onClose }: HospitalMenusDialogProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MenuData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAlert, setShowAlert] = useState(false);

  const loadMenus = async () => {
    if (!hospital) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.hospitals.getMenus(hospital.uuid);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospital) {
      setSearch('');
      loadMenus();
    } else {
      setData(null);
      setError(null);
      setShowAlert(false);
    }
  }, [hospital]);

  useEffect(() => {
    if (data?.source === 'FALLBACK') {
      setShowAlert(true);
      const timer = setTimeout(() => {
        setShowAlert(false);
      }, 6000);
      return () => clearTimeout(timer);
    } else {
      setShowAlert(false);
    }
  }, [data]);

  const filteredMenus = useMemo(() => {
    if (!data?.menus) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.menus;
    return data.menus.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.menuCode.toLowerCase().includes(q) ||
        (m.path && m.path.toLowerCase().includes(q)) ||
        (m.parentCode && m.parentCode.toLowerCase().includes(q))
    );
  }, [data?.menus, search]);

  if (!hospital) return null;

  return (
    <Dialog open={hospital !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[88vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="shrink-0 pb-4 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
            <div className="space-y-1.5">
              <DialogTitle className="text-lg font-semibold flex items-center gap-2">
                {/* <FolderTree className="h-5 w-5 text-primary" /> */}
                <span>Katalog Menu Aktif: {hospital.hospitalName}</span>
                <span className="rounded bg-muted px-2 py-0.5 text-sm text-muted-foreground font-normal">
                  {hospital.hospitalCode}
                </span>
              </DialogTitle>
              {/* <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-2">
                <span>Versi SIMRS RS: <b className="text-foreground">{hospital.appVersion}</b></span>
                <span>•</span>
                <span>Agent URL: <span>{hospital.agentApiUrl}</span></span>
              </div> */}
            </div>

            <div className="flex items-center gap-2">
              {data && (
                data.source === 'LIVE' ? (
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center gap-1.5 px-2.5 py-1 text-sm">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="font-medium">Live dari Database RS</span>
                  </Badge>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAlert((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-50 px-2.5 py-1 text-xs text-amber-700 hover:bg-amber-100 transition-colors dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-950/70 cursor-pointer"
                      title={showAlert ? "Sembunyikan info fallback" : "Tampilkan info fallback"}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      <span className="font-medium">RS Offline</span>
                    </button>
                    <Button
                      type="button"
                      variant={showAlert ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => setShowAlert((v) => !v)}
                      className={`h-8 w-8 p-0 rounded-md transition-colors ${
                        showAlert
                          ? 'bg-muted text-foreground'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
                      }`}
                      title={showAlert ? "Sembunyikan rincian info fallback" : "Tampilkan rincian info fallback"}
                      aria-label="Informasi status RS"
                    >
                      <Info className="h-4 w-4" />
                    </Button>
                  </div>
                )
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={loadMenus}
                disabled={loading}
                className="h-8 gap-1.5 text-sm"
                title="Perbarui data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Notifikasi Fallback jika RS Offline */}
        {data?.source === 'FALLBACK' && showAlert && (
          <div className="shrink-0 my-1 rounded-lg border border-border/80 bg-muted/40 p-3 text-muted-foreground flex items-start justify-between gap-3 animate-in fade-in duration-200">
            <div className="flex items-start gap-2.5">
              <Info className="size-4 shrink-0 text-muted-foreground mt-0.5" />
              <div className="text-sm leading-relaxed space-y-0.5">
                <span className="font-medium text-foreground block">
                  {data.offlineReason && data.offlineReason.toLowerCase() !== 'fetch failed'
                    ? data.offlineReason
                    : 'Agen RS sedang offline atau tidak dapat dijangkau'}
                </span>
                <span>
                  {data.batchInfo ? (
                    <>
                      Menampilkan data susunan menu dari distribusi terakhir batch <b>{data.batchInfo.batchCode}</b>
                      {data.batchInfo.presetName ? ` (Preset: ${data.batchInfo.presetName})` : ''} dengan versi tag <b>{data.batchInfo.versionTag}</b>
                      {data.batchInfo.completedAt ? ` pada ${fmtDate(data.batchInfo.completedAt)}` : ''}.
                    </>
                  ) : (
                    'Belum ada riwayat distribusi sukses yang tercatat di Central untuk RS ini.'
                  )}
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground shrink-0 rounded"
              onClick={() => setShowAlert(false)}
              title="Sembunyikan informasi"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {/* Bar Pencarian & Info Total */}
        <div className="shrink-0 flex items-center justify-between gap-4 py-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama menu, kode, atau path..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
          <div className="text-sm text-muted-foreground">
            Total: <b className="text-foreground">{filteredMenus.length}</b> menu {search && `(dari total ${data?.menus.length ?? 0})`}
          </div>
        </div>

        {/* Tabel Data Menu */}
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-border">
          {loading && !data ? (
            <div className="flex h-64 items-center justify-center">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                <span>Menghubungi RS & memuat data menu...</span>
              </div>
            </div>
          ) : error ? (
            <div className="p-8 text-center text-rose-600 space-y-2">
              <AlertTriangle className="h-8 w-8 mx-auto" />
              <p className="font-medium text-sm">Gagal mengambil data menu</p>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
          ) : !filteredMenus.length ? (
            <div className="p-12 text-center text-muted-foreground text-sm">
              {search ? 'Tidak ada menu yang sesuai dengan filter pencarian.' : 'Tidak ada menu yang terdaftar di RS ini.'}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-muted/80 backdrop-blur z-10 border-b border-border font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 w-12 text-center">No</th>
                  <th className="px-4 py-2.5">Nama Menu</th>
                  {/* <th className="px-4 py-2.5">Kode Menu</th> */}
                  <th className="px-4 py-2.5">Route Path</th>
                  <th className="px-4 py-2.5">Parent</th>
                  <th className="px-4 py-2.5 text-center">Urutan</th>
                  <th className="px-4 py-2.5 text-center">Versi Patch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredMenus.map((m, idx) => (
                  <tr key={m.menuCode || idx} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5 text-center text-muted-foreground tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-foreground">
                      <div className="flex items-center gap-1.5">
                        {m.parentCode && <span className="text-muted-foreground/60 select-none">↳</span>}
                        <span>{m.name}</span>
                      </div>
                    </td>
                    {/* <td className="px-4 py-2.5 text-muted-foreground text-sm">{m.menuCode}</td> */}
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">{m.path || '-'}</td>
                    <td className="px-4 py-2.5 text-sm">
                      {m.parentCode ? (
                        <span className="rounded bg-muted/80 px-2 py-0.5 text-foreground">
                          {m.parentCode}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Root (Utama)</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground tabular-nums">{m.orderIndex}</td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground">
                      {/* <span className="rounded-md bg-sky-500/10 text-sky-600 border border-sky-500/20 px-2 py-0.5 text-xs font-medium"> */}
                        {m.versionPatch}
                      {/* </span> */}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-between pt-4 border-t border-border text-sm text-muted-foreground">
          <div>
            {data?.fetchedAt && (
              <span>Diambil pada: {fmtDate(data.fetchedAt)} ({timeAgo(data.fetchedAt)})</span>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={onClose} className="text-sm">
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
