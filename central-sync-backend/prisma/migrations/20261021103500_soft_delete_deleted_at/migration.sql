-- Soft delete menu memakai satu atribut waktu: deleted_at
--   null  -> menu aktif
--   terisi -> menu dihapus (bisa diaktifkan kembali dengan deleted_at = NULL)
-- Kolom is_active dihapus supaya tidak ada dua sumber kebenaran.
ALTER TABLE "master_menus" RENAME COLUMN "deactivated_at" TO "deleted_at";

-- Data lama: menu yang sedang nonaktif (is_active = false) -> deleted_at terisi
UPDATE "master_menus" SET "deleted_at" = NOW() WHERE "is_active" = false;

ALTER TABLE "master_menus" DROP COLUMN "is_active";
