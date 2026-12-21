'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { AlertCircle, Lock, Mail, User } from 'lucide-react';

interface LoginFormProps {
  redirectTo: string;
}

export function LoginForm({ redirectTo }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Jika sudah terautentikasi, otomatis alihkan ke redirectTo atau /
  useEffect(() => {
    let mounted = true;
    api.auth
      .me()
      .then(() => {
        if (mounted) {
          window.location.href = redirectTo || '/';
        }
      })
      .catch(() => {
        if (mounted) {
          setCheckingAuth(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [redirectTo]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.auth.login({ email: email.trim(), password });
      window.location.href = redirectTo || '/';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal');
      setSaving(false);
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center space-y-2">
          <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto" />
          <p className="text-xs text-muted-foreground">Memeriksa sesi...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-primary/10 ring-1 ring-primary/20">
            <User className="size-6 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl font-semibold">Masuk ke Central Sync</CardTitle>
            <CardDescription>Masukkan email dan password Anda</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@pusat.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-10"
                  disabled={saving}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pl-10"
                  disabled={saving}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Cookie HttpOnly & Sesi 12 Jam aktif.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
