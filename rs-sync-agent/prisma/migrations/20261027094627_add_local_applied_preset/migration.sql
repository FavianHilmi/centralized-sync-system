-- CreateTable
CREATE TABLE "local_applied_presets" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "preset_version" VARCHAR(50) NOT NULL,
    "batch_code" VARCHAR(100) NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_applied_presets_pkey" PRIMARY KEY ("id")
);
