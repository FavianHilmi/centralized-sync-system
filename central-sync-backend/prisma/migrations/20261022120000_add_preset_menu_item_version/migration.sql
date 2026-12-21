-- Preset mengunci versi menu: simpan versi yang dipakai saat preset disimpan.
--   null   -> kolom belum diisi (backfill)
--   terisi -> versi terkunci
ALTER TABLE "preset_menu_items" ADD COLUMN "menu_version_id" INTEGER;

-- Backfill: versi yang sedang dipakai preset = versi aktif menu saat ini.
UPDATE "preset_menu_items" pmi
SET "menu_version_id" = mm."current_version_id"
FROM "master_menus" mm
WHERE mm."id" = pmi."menu_id" AND mm."current_version_id" IS NOT NULL;

-- Semua item wajib punya versi terkunci.
DELETE FROM "preset_menu_items" WHERE "menu_version_id" IS NULL;
ALTER TABLE "preset_menu_items" ALTER COLUMN "menu_version_id" SET NOT NULL;

ALTER TABLE "preset_menu_items"
  ADD CONSTRAINT "preset_menu_items_menu_version_id_fkey"
  FOREIGN KEY ("menu_version_id") REFERENCES "master_menu_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
