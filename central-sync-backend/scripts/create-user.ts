#!/usr/bin/env node
// Usage: npx tsx scripts/create-user.ts --email admin@pusat.com --password "secret123" --name "Admin Pusat" --role ADMIN
// Requires: tsx (npx tsx)

import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/password.util.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const args = process.argv.slice(2);
  const params: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      params[args[i].slice(2)] = args[i + 1] ?? '';
    }
  }

  const email = params.email;
  const password = params.password;
  const name = params.name;
  const role = params.role ?? 'OPERATOR';

  if (!email || !password || !name) {
    console.error('Usage: --email <email> --password <password> --name <name> [--role ADMIN|OPERATOR|VIEWER]');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Password minimal 8 karakter');
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`User ${email} sudah ada. Mengupdate password dan role...`);
    const hash = await hashPassword(password);
    await prisma.user.update({
      where: { email },
      data: { password: hash, role, sessionVersion: { increment: 1 }, isActive: true },
    });
    console.log('Berhasil diupdate.');
    return;
  }

  const hash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      uuid: randomUUID(),
      email,
      name,
      password: hash,
      role,
    },
  });

  console.log(`User dibuat: ${user.email} (${user.role}) - uuid: ${user.uuid}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });