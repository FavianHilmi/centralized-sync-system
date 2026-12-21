-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_menus" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "menu_code" VARCHAR(50) NOT NULL,
    "current_version_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" VARCHAR(36),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "master_menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_menu_versions" (
    "id" SERIAL NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "version_patch" VARCHAR(20) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "path" VARCHAR(150),
    "parent_code" VARCHAR(50),
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "change_note" VARCHAR(255),
    "created_by" VARCHAR(36),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "master_menu_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hospitals" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "hospital_code" VARCHAR(50) NOT NULL,
    "hospital_name" VARCHAR(150) NOT NULL,
    "region" VARCHAR(100),
    "app_version" VARCHAR(50) NOT NULL,
    "agent_api_url" VARCHAR(255) NOT NULL,
    "api_key_encrypted" VARCHAR(255) NOT NULL,
    "connection_status" VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
    "last_heartbeat_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hospitals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_presets" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "preset_name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" VARCHAR(36),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_presets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preset_menu_items" (
    "preset_id" INTEGER NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "preset_menu_items_pkey" PRIMARY KEY ("preset_id","menu_id")
);

-- CreateTable
CREATE TABLE "sync_batches" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "batch_code" VARCHAR(100) NOT NULL,
    "preset_id" INTEGER,
    "version_tag" VARCHAR(50) NOT NULL,
    "target_ver_num" INTEGER NOT NULL,
    "min_app_version" VARCHAR(50) NOT NULL DEFAULT 'v1.0.0',
    "menu_scope" VARCHAR(20) NOT NULL,
    "hospital_scope" VARCHAR(20) NOT NULL,
    "payload_json" JSONB NOT NULL,
    "created_by" VARCHAR(36),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_menu_items" (
    "batch_id" INTEGER NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "menu_version_id" INTEGER NOT NULL,
    "action_type" VARCHAR(20) NOT NULL DEFAULT 'UPSERT',
    "version_patch" VARCHAR(20) NOT NULL,

    CONSTRAINT "batch_menu_items_pkey" PRIMARY KEY ("batch_id","menu_id")
);

-- CreateTable
CREATE TABLE "sync_jobs" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "hospital_id" INTEGER NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "next_retry_at" TIMESTAMP(3),
    "last_http_status" INTEGER,
    "error_message" TEXT,
    "locked_at" TIMESTAMP(3),
    "dispatched_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_logs" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "log_entity" VARCHAR(50) NOT NULL,
    "entity_id" VARCHAR(100) NOT NULL,
    "hospital_code" VARCHAR(50),
    "action_type" VARCHAR(50) NOT NULL,
    "actor_type" VARCHAR(20) NOT NULL,
    "actor_identifier" VARCHAR(150),
    "payload_before" JSONB,
    "payload_after" JSONB,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_uuid_key" ON "users"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "master_menus_uuid_key" ON "master_menus"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "master_menus_menu_code_key" ON "master_menus"("menu_code");

-- CreateIndex
CREATE UNIQUE INDEX "master_menus_current_version_id_key" ON "master_menus"("current_version_id");

-- CreateIndex
CREATE INDEX "master_menu_versions_parent_code_idx" ON "master_menu_versions"("parent_code");

-- CreateIndex
CREATE UNIQUE INDEX "master_menu_versions_menu_id_version_patch_key" ON "master_menu_versions"("menu_id", "version_patch");

-- CreateIndex
CREATE UNIQUE INDEX "hospitals_uuid_key" ON "hospitals"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "hospitals_hospital_code_key" ON "hospitals"("hospital_code");

-- CreateIndex
CREATE UNIQUE INDEX "menu_presets_uuid_key" ON "menu_presets"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "sync_batches_uuid_key" ON "sync_batches"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "sync_batches_batch_code_key" ON "sync_batches"("batch_code");

-- CreateIndex
CREATE UNIQUE INDEX "sync_jobs_uuid_key" ON "sync_jobs"("uuid");

-- CreateIndex
CREATE INDEX "sync_jobs_status_next_retry_at_idx" ON "sync_jobs"("status", "next_retry_at");

-- CreateIndex
CREATE UNIQUE INDEX "sync_jobs_batch_id_hospital_id_key" ON "sync_jobs"("batch_id", "hospital_id");

-- CreateIndex
CREATE UNIQUE INDEX "system_logs_uuid_key" ON "system_logs"("uuid");

-- CreateIndex
CREATE INDEX "system_logs_log_entity_entity_id_idx" ON "system_logs"("log_entity", "entity_id");

-- CreateIndex
CREATE INDEX "system_logs_hospital_code_idx" ON "system_logs"("hospital_code");

-- CreateIndex
CREATE INDEX "system_logs_action_type_idx" ON "system_logs"("action_type");

-- CreateIndex
CREATE INDEX "system_logs_created_at_idx" ON "system_logs"("created_at");

-- AddForeignKey
ALTER TABLE "master_menus" ADD CONSTRAINT "master_menus_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("uuid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_menus" ADD CONSTRAINT "master_menus_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "master_menu_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_menu_versions" ADD CONSTRAINT "master_menu_versions_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "master_menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_menu_versions" ADD CONSTRAINT "master_menu_versions_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "master_menus"("menu_code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_menu_versions" ADD CONSTRAINT "master_menu_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("uuid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_presets" ADD CONSTRAINT "menu_presets_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("uuid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preset_menu_items" ADD CONSTRAINT "preset_menu_items_preset_id_fkey" FOREIGN KEY ("preset_id") REFERENCES "menu_presets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preset_menu_items" ADD CONSTRAINT "preset_menu_items_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "master_menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_batches" ADD CONSTRAINT "sync_batches_preset_id_fkey" FOREIGN KEY ("preset_id") REFERENCES "menu_presets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_batches" ADD CONSTRAINT "sync_batches_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("uuid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_menu_items" ADD CONSTRAINT "batch_menu_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "sync_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_menu_items" ADD CONSTRAINT "batch_menu_items_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "master_menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_menu_items" ADD CONSTRAINT "batch_menu_items_menu_version_id_fkey" FOREIGN KEY ("menu_version_id") REFERENCES "master_menu_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "sync_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
