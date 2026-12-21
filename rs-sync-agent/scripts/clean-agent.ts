import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  console.log(`--- Memulai pembersihan data Agent DB (${process.env.HOSPITAL_CODE || 'RS'}) ---`);

  const delLogs = await prisma.systemLog.deleteMany({});
  console.log(`- system_logs terhapus: ${delLogs.count}`);

  const delPerms = await prisma.localRolePermission.deleteMany({});
  console.log(`- local_role_permissions terhapus: ${delPerms.count}`);

  const delBackups = await prisma.localMenuBackup.deleteMany({});
  console.log(`- local_menu_backups terhapus: ${delBackups.count}`);

  const delInbox = await prisma.localSyncInbox.deleteMany({});
  console.log(`- local_sync_inbox terhapus: ${delInbox.count}`);

  // Putuskan self-relation parent_code pada local_master_menus sebelum delete
  await prisma.$executeRawUnsafe(`UPDATE local_master_menus SET parent_code = NULL`);
  const delMenus = await prisma.localMasterMenu.deleteMany({});
  console.log(`- local_master_menus terhapus: ${delMenus.count}`);

  console.log('--- Pembersihan Agent DB selesai! ---\n');
}

main()
  .catch((e) => {
    console.error('Pembersihan agent gagal:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
