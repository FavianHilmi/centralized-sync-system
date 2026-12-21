import { describe, expect, it } from 'vitest';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Penjaga konvensi waktu: semua kolom waktu di DB = UTC.
 * - session TimeZone database harus UTC (ALTER DATABASE ... SET timezone TO 'UTC')
 * - now() polos harus sama dengan now() AT TIME ZONE 'UTC'
 * Kalau DB baru dibuat tanpa setting tersebut, test ini gagal (dan SQL mentah
 * akan menulis waktu lokal +7 jam).
 */
describe('konvensi waktu database (e2e)', () => {
  it('session TimeZone = UTC dan now() = now() AT TIME ZONE UTC', async () => {
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });
    try {
      const tz = await prisma.$queryRawUnsafe<{ TimeZone: string }[]>('SHOW timezone');
      expect(String(tz[0].TimeZone)).toBe('UTC');

      const same = await prisma.$queryRawUnsafe<{ sama: boolean }[]>(
        `SELECT (now() = (now() AT TIME ZONE 'UTC')) AS sama`,
      );
      expect(same[0].sama).toBe(true);
    } finally {
      await prisma.$disconnect();
    }
  });
});
