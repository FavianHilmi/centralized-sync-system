import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import type { Menu } from '@/lib/types';
import { toast } from 'sonner';
import { emptyMenuForm, type MenuFormState } from '../_types';

interface MenuFormDialogProps {
  editing: Menu | 'new' | null;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export function MenuFormDialog({
  editing,
  onClose,
  onSuccess,
}: MenuFormDialogProps) {
  const isNew = editing === 'new';
  const editingMenu = editing && editing !== 'new' ? editing : null;

  const [form, setForm] = useState<MenuFormState>(emptyMenuForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    if (editing === 'new') {
      setForm(emptyMenuForm);
      setFormError(null);
    } else {
      setForm({
        menuCode: editing.menuCode,
        name: editing.name,
        path: editing.path ?? '',
        icon: editing.icon ?? '',
      });
      setFormError(null);
    }
  }, [editing]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (isNew) {
        await api.menus.create({
          menuCode: form.menuCode.trim().toUpperCase(),
          name: form.name.trim(),
          path: form.path.trim() || undefined,
          icon: form.icon.trim() || undefined,
        });
        toast.success(`Menu ${form.menuCode.trim().toUpperCase()} berhasil ditambahkan ke katalog`);
      } else if (editingMenu) {
        await api.menus.update(editingMenu.uuid, {
          name: form.name.trim(),
          path: form.path.trim() || null,
          icon: form.icon.trim() || null,
        });
        toast.success(`Menu ${editingMenu.menuCode} berhasil diperbarui`);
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
    <Dialog open={editing !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-162.5">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Tambah Menu Katalog' : `Ubah ${editingMenu?.menuCode}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {formError && <p className="text-sm text-rose-600">{formError}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="menu-code">Kode Menu</Label>
              <Input
                id="menu-code"
                value={form.menuCode}
                onChange={(e) => setForm({ ...form, menuCode: e.target.value.toUpperCase() })}
                disabled={!isNew}
                required
                placeholder="RAWAT_JALAN"
                maxLength={50}
              />
              <p className="text-xs text-muted-foreground">
                Format UPPER_SNAKE_CASE pengenal permanen menu.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="menu-name">Nama Menu</Label>
              <Input
                id="menu-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="Pendaftaran Rawat Jalan"
                maxLength={150}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="menu-path">Route Path (Opsional)</Label>
              <Input
                id="menu-path"
                value={form.path}
                onChange={(e) => setForm({ ...form, path: e.target.value })}
                placeholder="/rawat-jalan/pendaftaran"
                maxLength={255}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="menu-icon">Nama Icon Lucide (Opsional)</Label>
              <Input
                id="menu-icon"
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
                placeholder="Users, Clipboard, Activity"
                maxLength={50}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : isNew ? 'Tambah ke Katalog' : 'Simpan'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
