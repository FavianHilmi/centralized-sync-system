import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import type { Hospital } from '@/lib/types';
import { Copy, Eye, EyeOff, Info, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { emptyHospitalForm, type HospitalFormState } from '../_types';

function generateSecureApiKey(): string {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const array = new Uint8Array(16);
    window.crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
}

interface HospitalFormDialogProps {
  editing: Hospital | 'new' | null;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export function HospitalFormDialog({
  editing,
  onClose,
  onSuccess,
}: HospitalFormDialogProps) {
  const isNew = editing === 'new';
  const editingHospital = editing && editing !== 'new' ? editing : null;

  const [form, setForm] = useState<HospitalFormState>(emptyHospitalForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [showCopiedAlert, setShowCopiedAlert] = useState(false);

  useEffect(() => {
    if (!editing) return;
    setShowKey(false);
    setShowCopiedAlert(false);
    if (editing === 'new') {
      setForm(emptyHospitalForm);
      setFormError(null);
    } else {
      setForm({
        hospitalCode: editing.hospitalCode,
        hospitalName: editing.hospitalName,
        region: editing.region ?? '',
        appVersion: editing.appVersion,
        agentApiUrl: editing.agentApiUrl,
        apiKey: '',
        isActive: editing.isActive,
      });
      setFormError(null);
    }
  }, [editing]);

  function handleGenerateKey() {
    const newKey = generateSecureApiKey();
    setForm((prev) => ({ ...prev, apiKey: newKey }));
    setShowKey(true);
    setShowCopiedAlert(true);

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(newKey)
        .then(() => toast.success('API key baru dibuat & otomatis disalin ke clipboard'))
        .catch(() => toast.success('API key baru dibuat'));
    } else {
      toast.success('API key baru dibuat');
    }
  }

  function handleCopyKey() {
    if (!form.apiKey) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(form.apiKey)
        .then(() => toast.success('API key berhasil disalin ke clipboard'))
        .catch(() => toast.error('Gagal menyalin ke clipboard'));
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        hospitalCode: form.hospitalCode.trim(),
        hospitalName: form.hospitalName.trim(),
        region: form.region.trim() || undefined,
        appVersion: form.appVersion.trim(),
        agentApiUrl: form.agentApiUrl.trim(),
        ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
        isActive: form.isActive,
      };
      if (isNew) {
        await api.hospitals.create(body);
        toast.success(`RS ${body.hospitalCode} didaftarkan`);
      } else if (editingHospital) {
        await api.hospitals.update(editingHospital.uuid, body);
        toast.success(`RS ${body.hospitalCode} diperbarui`);
      }
      onClose();
      await onSuccess();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-162.5">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Tambah RS' : `Ubah ${form.hospitalCode}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {formError && <p className="text-sm text-rose-600">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="rs-code">Kode RS</Label>
              <Input
                id="rs-code"
                value={form.hospitalCode}
                onChange={(e) => setForm({ ...form, hospitalCode: e.target.value })}
                disabled={!isNew}
                required
                maxLength={50}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rs-name">Nama RS</Label>
              <Input
                id="rs-name"
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                required
                maxLength={150}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="rs-region">Region</Label>
              <Input
                id="rs-region"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rs-app">Versi aplikasi RS</Label>
              <Input
                id="rs-app"
                value={form.appVersion}
                onChange={(e) => setForm({ ...form, appVersion: e.target.value })}
                required
                maxLength={50}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rs-url">URL agent</Label>
            <Input
              id="rs-url"
              value={form.agentApiUrl}
              onChange={(e) => setForm({ ...form, agentApiUrl: e.target.value })}
              required
              placeholder="http://localhost:4001"
              maxLength={255}
            />
            <p className="text-xs text-muted-foreground">
              Central memanggil URL ini + <code>/sync/ingest</code> untuk mengirim batch.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="rs-key">API key</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGenerateKey}
                className="h-7 px-2 text-xs"
              >
                <KeyRound className="mr-1.5 size-3.5" />
                {form.apiKey ? 'Generate Ulang' : 'Generate API Key'}
              </Button>
            </div>

            <div className="relative flex items-center">
              <Input
                id="rs-key"
                type={showKey ? 'text' : 'password'}
                value={form.apiKey}
                onChange={(e) => {
                  setForm({ ...form, apiKey: e.target.value });
                  if (e.target.value) setShowCopiedAlert(true);
                }}
                placeholder={isNew ? 'Klik "Generate API Key"' : 'Kosong = tidak diubah'}
                required={isNew}
                minLength={16}
                maxLength={100}
                className="pr-18 text-sm"
              />
              <div className="absolute right-1.5 flex items-center gap-0.5">
                {form.apiKey && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCopyKey}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title="Salin API key"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowKey(!showKey)}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title={showKey ? 'Sembunyikan' : 'Lihat'}
                    >
                      {showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {showCopiedAlert && form.apiKey && (
              <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-muted-foreground flex items-start gap-2.5">
                <Info className="size-4 shrink-0 text-muted-foreground mt-0.5" />
                <div className="text-sm leading-relaxed">
                  <span className="font-medium text-foreground block">Jangan lupa menyalin API key ini</span>
                  <span>
                    Salin dan tempelkan kunci ini ke konfigurasi agen RS (file .env) sebelum menyimpan. Demi keamanan, kunci tidak akan ditampilkan lagi setelah disimpan.
                  </span>
                </div>
              </div>
            )}

            {/* <p className="text-xs text-muted-foreground">
              API key <b>tidak pernah ditampilkan lagi</b> (disimpan terenkripsi). Mengisi ulang =
              mengganti key, jadi agent di RS harus dikonfigurasi dengan key yang sama — kalau tidak,
              heartbeat & pengiriman batch akan ditolak.
            </p> */}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={form.isActive}
              onCheckedChange={(v) => setForm({ ...form, isActive: !!v })}
              aria-label="RS aktif"
            />
            Aktif (RS nonaktif tidak ikut pengiriman batch)
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="lg" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
