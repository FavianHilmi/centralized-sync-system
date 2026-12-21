/*
  Warnings:

  - You are about to drop the column `menu_version_id` on the `batch_menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `current_version_id` on the `master_menus` table. All the data in the column will be lost.
  - You are about to drop the column `menu_version_id` on the `preset_menu_items` table. All the data in the column will be lost.
  - You are about to drop the `master_menu_versions` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `name` to the `master_menus` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "batch_menu_items" DROP CONSTRAINT "batch_menu_items_menu_version_id_fkey";

-- DropForeignKey
ALTER TABLE "master_menu_versions" DROP CONSTRAINT "master_menu_versions_created_by_fkey";

-- DropForeignKey
ALTER TABLE "master_menu_versions" DROP CONSTRAINT "master_menu_versions_menu_id_fkey";

-- DropForeignKey
ALTER TABLE "master_menu_versions" DROP CONSTRAINT "master_menu_versions_parent_code_fkey";

-- DropForeignKey
ALTER TABLE "master_menus" DROP CONSTRAINT "master_menus_current_version_id_fkey";

-- DropForeignKey
ALTER TABLE "preset_menu_items" DROP CONSTRAINT "preset_menu_items_menu_version_id_fkey";

-- DropIndex
DROP INDEX "master_menus_current_version_id_key";

-- AlterTable
ALTER TABLE "batch_menu_items" DROP COLUMN "menu_version_id",
ALTER COLUMN "version_patch" SET DEFAULT 'v1.0.0';

-- AlterTable
ALTER TABLE "master_menus" DROP COLUMN "current_version_id",
ADD COLUMN     "icon" VARCHAR(50),
ADD COLUMN     "name" VARCHAR(150) NOT NULL,
ADD COLUMN     "path" VARCHAR(150);

-- AlterTable
ALTER TABLE "menu_presets" ADD COLUMN     "based_on_preset_id" INTEGER,
ADD COLUMN     "version" VARCHAR(20) NOT NULL DEFAULT '1.0.0';

-- AlterTable
ALTER TABLE "preset_menu_items" DROP COLUMN "menu_version_id";

-- DropTable
DROP TABLE "master_menu_versions";

-- AddForeignKey
ALTER TABLE "menu_presets" ADD CONSTRAINT "menu_presets_based_on_preset_id_fkey" FOREIGN KEY ("based_on_preset_id") REFERENCES "menu_presets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
