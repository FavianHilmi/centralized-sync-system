-- CreateTable
CREATE TABLE "local_sync_inbox" (
    "id" SERIAL NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "batch_code" VARCHAR(100) NOT NULL,
    "job_uuid" VARCHAR(36) NOT NULL,
    "version_tag" VARCHAR(50) NOT NULL,
    "payload_json" JSONB NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "result_http_status" INTEGER,
    "callback_sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "local_sync_inbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "local_menu_backups" (
    "id" SERIAL NOT NULL,
    "batch_code" VARCHAR(100) NOT NULL,
    "snapshot_menu_json" JSONB NOT NULL,
    "snapshot_permission_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_menu_backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "local_master_menus" (
    "id" INTEGER NOT NULL,
    "uuid" VARCHAR(36) NOT NULL,
    "menu_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "path" VARCHAR(150),
    "parent_code" VARCHAR(50),
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "version_patch" VARCHAR(20) NOT NULL DEFAULT 'v1.0.0',
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_master_menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "local_roles" (
    "id" SERIAL NOT NULL,
    "role_name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "local_role_permissions" (
    "id" SERIAL NOT NULL,
    "role_id" INTEGER NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "can_view" BOOLEAN NOT NULL DEFAULT true,
    "can_create" BOOLEAN NOT NULL DEFAULT false,
    "can_edit" BOOLEAN NOT NULL DEFAULT false,
    "can_delete" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_role_permissions_pkey" PRIMARY KEY ("id")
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
CREATE UNIQUE INDEX "local_sync_inbox_uuid_key" ON "local_sync_inbox"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "local_sync_inbox_batch_code_key" ON "local_sync_inbox"("batch_code");

-- CreateIndex
CREATE INDEX "local_sync_inbox_status_created_at_idx" ON "local_sync_inbox"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "local_master_menus_uuid_key" ON "local_master_menus"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "local_master_menus_menu_code_key" ON "local_master_menus"("menu_code");

-- CreateIndex
CREATE UNIQUE INDEX "local_roles_role_name_key" ON "local_roles"("role_name");

-- CreateIndex
CREATE UNIQUE INDEX "local_role_permissions_role_id_menu_id_key" ON "local_role_permissions"("role_id", "menu_id");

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
ALTER TABLE "local_menu_backups" ADD CONSTRAINT "local_menu_backups_batch_code_fkey" FOREIGN KEY ("batch_code") REFERENCES "local_sync_inbox"("batch_code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "local_master_menus" ADD CONSTRAINT "local_master_menus_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "local_master_menus"("menu_code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "local_role_permissions" ADD CONSTRAINT "local_role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "local_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "local_role_permissions" ADD CONSTRAINT "local_role_permissions_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "local_master_menus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
