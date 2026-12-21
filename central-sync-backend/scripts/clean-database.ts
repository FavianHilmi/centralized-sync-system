import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  console.log('--- Memulai pembersihan data Central Sync DB ---');

  // 1. Bersihkan transaksi distribusi
  const delJobs = await prisma.syncJob.deleteMany({});
  console.log(`- sync_jobs terhapus: ${delJobs.count}`);

  const delBatchItems = await prisma.batchMenuItem.deleteMany({});
  console.log(`- batch_menu_items terhapus: ${delBatchItems.count}`);

  const delBatches = await prisma.syncBatch.deleteMany({});
  console.log(`- sync_batches terhapus: ${delBatches.count}`);

  // 2. Bersihkan preset
  const delPresetItems = await prisma.presetMenuItem.deleteMany({});
  console.log(`- preset_menu_items terhapus: ${delPresetItems.count}`);

  const delPresets = await prisma.menuPreset.deleteMany({});
  console.log(`- menu_presets terhapus: ${delPresets.count}`);

  // 3. Bersihkan katalog menu
  const delMenus = await prisma.masterMenu.deleteMany({});
  console.log(`- master_menus terhapus: ${delMenus.count}`);

  // 4. Bersihkan log aktivitas
  const delLogs = await prisma.systemLog.deleteMany({});
  console.log(`- system_logs terhapus: ${delLogs.count}`);

  // Hitung data yang dipertahankan
  const userCount = await prisma.user.count();
  const hospitalCount = await prisma.hospital.count();

  console.log('\n--- Status Data yang Dipertahankan ---');
  console.log(`- Total Users tersimpan: ${userCount}`);
  console.log(`- Total Hospitals tersimpan: ${hospitalCount}`);
  console.log('--- Pembersihan Central Sync DB selesai dengan sukses! ---\n');
}

main()
  .catch((e) => {
    console.error('Pembersihan gagal:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
