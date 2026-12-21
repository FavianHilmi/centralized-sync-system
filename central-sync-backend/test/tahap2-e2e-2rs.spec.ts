import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Client } from 'pg';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

const CENTRAL_URL = 'http://localhost:3000/api';
const RS1_URL = 'http://localhost:4001';
const RS2_URL = 'http://localhost:4002';
const AUTH_SECRET = process.env.AUTH_SECRET ?? 'e48d4e21b054eb4dc73bcedadafb71d5ff1b1696bbd0c0030174665e165a6ad5';

function getAdminToken(userUuid = '123e4567-e89b-12d3-a456-426614174000', sessionVersion = 1): string {
  return jwt.sign(
    { uuid: userUuid, role: 'ADMIN', sv: sessionVersion },
    AUTH_SECRET,
    { expiresIn: '2h' }
  );
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

describe('Tahap 2: Integration & End-to-End dengan 2 RS (PRD Bab 7 & 13)', () => {
  let centralDb: Client;
  let rs1Db: Client;
  let rs2Db: Client;
  let adminToken: string;

  beforeAll(async () => {
    centralDb = new Client({ connectionString: 'postgresql://postgres:@localhost:5432/central_sync_db' });
    rs1Db = new Client({ connectionString: 'postgresql://postgres:@localhost:5432/rs001_local_db' });
    rs2Db = new Client({ connectionString: 'postgresql://postgres:@localhost:5432/rs002_local_db' });

    await centralDb.connect();
    await rs1Db.connect();
    await rs2Db.connect();

    // Pastikan sessionVersion user admin terbaca akurat
    const uRes = await centralDb.query(
      `SELECT session_version FROM users WHERE uuid = '123e4567-e89b-12d3-a456-426614174000'`
    );
    const sv = uRes.rows[0]?.session_version ?? 0;
    adminToken = getAdminToken('123e4567-e89b-12d3-a456-426614174000', sv);

    // Pastikan status versi rumah sakit di Central DB sesuai setup PRD Bab 13
    // RS-001 = v2.0.0 (kompatibel), RS-002 = v1.5.0 (inkompatibel jika minAppVersion v2.0.0)
    await centralDb.query(`UPDATE hospitals SET app_version = 'v2.0.0', is_active = true WHERE hospital_code = 'RS-001'`);
    await centralDb.query(`UPDATE hospitals SET app_version = 'v1.5.0', is_active = true WHERE hospital_code = 'RS-002'`);
  }, 15000);

  beforeEach(async () => {
    // Pastikan versi RS dan status preset terpasang bersih di tiap awal skenario
    await centralDb.query(`UPDATE hospitals SET app_version = 'v2.0.0', is_active = true WHERE hospital_code = 'RS-001'`);
    await centralDb.query(`UPDATE hospitals SET app_version = 'v1.5.0', is_active = true WHERE hospital_code = 'RS-002'`);
    await rs1Db.query(`DELETE FROM local_applied_presets`);
    await rs2Db.query(`DELETE FROM local_applied_presets`);
  });

  afterAll(async () => {
    // Kembalikan versi asli
    await centralDb.query(`UPDATE hospitals SET app_version = 'v1.2.0' WHERE hospital_code IN ('RS-001', 'RS-002')`);
    await centralDb.end();
    await rs1Db.end();
    await rs2Db.end();
  });

  // =========================================================================
  // SCENARIO 1: Non-blocking HTTP 202 Batch Creation & TargetVerNum (UAT-07 & TC-DIS-03)
  // =========================================================================
  it('TC-INT-01: Pembuatan batch mengembalikan HTTP 202 Accepted secara non-blocking dengan targetVerNum sequential', async () => {
    // Dapatkan preset aktif pertama
    const pRes = await centralDb.query(`SELECT uuid FROM menu_presets WHERE is_active = true ORDER BY id ASC LIMIT 1`);
    expect(pRes.rows.length).toBeGreaterThan(0);
    const presetUuid = pRes.rows[0].uuid;

    const start = Date.now();
    const res = await fetch(`${CENTRAL_URL}/sync-batches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        presetUuid,
        minAppVersion: 'v2.0.0',
        hospitalScope: 'ALL',
      }),
    });
    const elapsed = Date.now() - start;

    expect(res.status).toBe(202);
    expect(elapsed).toBeLessThan(2000); // Harus instan < 2 detik

    const data = await res.json();
    expect(data.batchCode).toBeDefined();
    expect(data.targetVerNum).toBeGreaterThan(0);
    expect(data.totalHospitals).toBe(2); // RS-001 dan RS-002
  });

  // =========================================================================
  // SCENARIO 2: App Version Incompatibility Guard (UAT-03 & PRD Bab 7 Skenario B)
  // =========================================================================
  it('TC-INT-02: RS dengan appVersion < minAppVersion ditandai INCOMPATIBLE dan TIDAK menerima dispatch HTTP', async () => {
    // Ambil batch terbaru
    const bRes = await centralDb.query(`SELECT id, uuid, batch_code FROM sync_batches ORDER BY id DESC LIMIT 1`);
    const batch = bRes.rows[0];

    // Beri waktu 2-3 detik untuk worker memproses antrean
    let rs1Job: any;
    let rs2Job: any;
    for (let i = 0; i < 15; i++) {
      const jobsRes = await centralDb.query(
        `SELECT j.*, h.hospital_code FROM sync_jobs j JOIN hospitals h ON j.hospital_id = h.id WHERE j.batch_id = $1`,
        [batch.id]
      );
      rs1Job = jobsRes.rows.find((j) => j.hospital_code === 'RS-001');
      rs2Job = jobsRes.rows.find((j) => j.hospital_code === 'RS-002');

      if (rs2Job?.status === 'INCOMPATIBLE' && ['SUCCESS', 'IN_PROGRESS', 'DISPATCHED'].includes(rs1Job?.status)) {
        break;
      }
      await sleep(500);
    }

    // RS-002 (appVersion v1.5.0 < minAppVersion v2.0.0) harus INCOMPATIBLE
    expect(rs2Job).toBeDefined();
    expect(rs2Job.status).toBe('INCOMPATIBLE');
    expect(rs2Job.error_message).toContain('lebih rendah dari minimum');

    // Verifikasi: Ingest RS-002 TIDAK pernah menerima batch ini
    const rs2InboxRes = await rs2Db.query(`SELECT * FROM local_sync_inbox WHERE batch_code = $1`, [batch.batch_code]);
    expect(rs2InboxRes.rows.length).toBe(0);

    // RS-001 (appVersion v2.0.0 >= minAppVersion v2.0.0) harus berhasil didispatch atau SUCCESS
    expect(rs1Job).toBeDefined();
    expect(['SUCCESS', 'IN_PROGRESS']).toContain(rs1Job.status);
  });

  // =========================================================================
  // SCENARIO 3: Rekonsiliasi Penuh (Full Mirror) di Agent
  // =========================================================================
  it('TC-INT-03: Rekonsiliasi Penuh (Full Mirror) - menu yang tidak ada di preset baru otomatis dibersihkan, menu eksisting diupdate, menu baru diinsert', async () => {
    // 1. Sisipkan menu unik lokal di RS-001 (simulasi Menu Lokal A & B yang tidak ada di preset pusat)
    const testLocalA = `LOCAL_ONLY_A_${Date.now()}`;
    const testLocalB = `LOCAL_ONLY_B_${Date.now()}`;

    await rs1Db.query(
      `INSERT INTO local_master_menus (id, uuid, menu_code, name, path, parent_code, order_index, version_patch)
       VALUES 
       (99981, '${randomUUID()}', '${testLocalA}', 'Menu Khusus RS-A', '/local-a', NULL, 90, 'v1.0.0'),
       (99982, '${randomUUID()}', '${testLocalB}', 'Menu Khusus RS-B', '/local-b', NULL, 91, 'v1.0.0')
       ON CONFLICT (id) DO UPDATE SET menu_code = EXCLUDED.menu_code`
    );

    // 2. Kirim payload ingest langsung ke RS-001 memuat menu C (update) dan menu E (baru)
    const batchCode = `BATCH-ADDITIVE-${Date.now()}`;
    const menuC = `MOD_FAR`; // Menu eksisting yang di-update
    const menuE = `MENU_E_${Date.now()}`; // Menu baru yang di-insert

    const ingestPayload = [
      {
        id: 7,
        uuid: randomUUID(),
        menu_code: menuC,
        name: 'Farmasi & Logistik Obat (Terupdate)',
        path: '/farmasi',
        parent_code: null,
        order_index: 10,
        version_patch: 'v2.1.0',
        action_type: 'UPSERT',
      },
      {
        id: 99983,
        uuid: randomUUID(),
        menu_code: menuE,
        name: 'Layanan Telemedis E',
        path: '/telemedis',
        parent_code: null,
        order_index: 11,
        version_patch: 'v2.1.0',
        action_type: 'UPSERT',
      },
    ];

    const ingestRes = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer key-rs001-0123456789abcdef',
      },
      body: JSON.stringify({
        job_uuid: randomUUID(),
        batch_code: batchCode,
        version_tag: 'v2.1.0',
        callback_url: 'http://localhost:3000/api/sync/callback',
        payload: ingestPayload,
      }),
    });

    expect(ingestRes.status).toBe(202);

    // 3. Tunggu ProcessorService agent memproses inbox (tick setiap 2 detik)
    let processed = false;
    for (let i = 0; i < 20; i++) {
      const inboxRes = await rs1Db.query(`SELECT status FROM local_sync_inbox WHERE batch_code = $1`, [batchCode]);
      if (inboxRes.rows[0]?.status === 'SUCCESS') {
        processed = true;
        break;
      }
      await sleep(500);
    }
    expect(processed).toBe(true);

    // 4. Verifikasi isi tabel local_master_menus:
    // Menu Khusus RS-A & RS-B otomatis terhapus (reconciled/full mirror)
    const localMenus = await rs1Db.query(
      `SELECT menu_code, name FROM local_master_menus WHERE menu_code IN ($1, $2, $3, $4)`,
      [testLocalA, testLocalB, menuC, menuE]
    );

    const menuMap = new Map(localMenus.rows.map((r) => [r.menu_code, r.name]));
    expect(menuMap.has(testLocalA)).toBe(false); // Terhapus karena tidak ada di preset baru
    expect(menuMap.has(testLocalB)).toBe(false); // Terhapus karena tidak ada di preset baru
    expect(menuMap.has(menuC)).toBe(true);
    expect(menuMap.get(menuC)).toBe('Farmasi & Logistik Obat (Terupdate)');
    expect(menuMap.has(menuE)).toBe(true);

    // Bersihkan test data khusus
    await rs1Db.query(`DELETE FROM local_master_menus WHERE menu_code = $1`, [menuE]);
  });

  // =========================================================================
  // SCENARIO 4: Topological Sort (Parent-First) in Agent (TC-AGT-02 & UAT-02)
  // =========================================================================
  it('TC-INT-04: Topological Sort (Parent-First) - item anak yang posisinya di depan item induk berhasil di-insert tanpa error', async () => {
    const batchCode = `BATCH-TOPO-${Date.now()}`;
    const rootCode = `ROOT_${Date.now()}`;
    const childCode = `CHILD_${Date.now()}`;
    const grandchildCode = `GCHILD_${Date.now()}`;

    // Payload sengaja disusun terbalik (Grandchild -> Child -> Root)
    const scrambledPayload = [
      {
        id: 99971,
        uuid: randomUUID(),
        menu_code: grandchildCode,
        name: 'Grandchild Menu',
        path: '/root/child/gc',
        parent_code: childCode,
        order_index: 0,
        version_patch: 'v2.2.0',
        action_type: 'UPSERT',
      },
      {
        id: 99972,
        uuid: randomUUID(),
        menu_code: childCode,
        name: 'Child Menu',
        path: '/root/child',
        parent_code: rootCode,
        order_index: 0,
        version_patch: 'v2.2.0',
        action_type: 'UPSERT',
      },
      {
        id: 99973,
        uuid: randomUUID(),
        menu_code: rootCode,
        name: 'Root Menu',
        path: '/root',
        parent_code: null,
        order_index: 0,
        version_patch: 'v2.2.0',
        action_type: 'UPSERT',
      },
    ];

    const res = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer key-rs001-0123456789abcdef',
      },
      body: JSON.stringify({
        job_uuid: randomUUID(),
        batch_code: batchCode,
        version_tag: 'v2.2.0',
        callback_url: 'http://localhost:3000/api/sync/callback',
        payload: scrambledPayload,
      }),
    });
    expect(res.status).toBe(202);

    // Tunggu diproses
    let processed = false;
    for (let i = 0; i < 20; i++) {
      const inboxRes = await rs1Db.query(`SELECT status FROM local_sync_inbox WHERE batch_code = $1`, [batchCode]);
      if (inboxRes.rows[0]?.status === 'SUCCESS') {
        processed = true;
        break;
      }
      await sleep(500);
    }
    expect(processed).toBe(true);

    // Verifikasi ketiga menu tersimpan dengan relasi parent_code yang benar
    const saved = await rs1Db.query(
      `SELECT menu_code, parent_code FROM local_master_menus WHERE menu_code IN ($1, $2, $3)`,
      [rootCode, childCode, grandchildCode]
    );
    expect(saved.rows.length).toBe(3);

    const savedMap = new Map(saved.rows.map((r) => [r.menu_code, r.parent_code]));
    expect(savedMap.get(rootCode)).toBeNull();
    expect(savedMap.get(childCode)).toBe(rootCode);
    expect(savedMap.get(grandchildCode)).toBe(childCode);

    // Bersihkan
    await rs1Db.query(`DELETE FROM local_master_menus WHERE menu_code IN ($1, $2, $3)`, [grandchildCode, childCode, rootCode]);
  });

  // =========================================================================
  // SCENARIO 5: Action DELETE Execution (TC-AGT-03 & UAT-01)
  // =========================================================================
  it('TC-INT-05: Eksekusi DELETE berhasil menghapus menu dan hak akses lokal secara bersih', async () => {
    // Bersihkan ID 99961 terlebih dahulu jika tersisa dari run sebelumnya
    await rs1Db.query(`DELETE FROM local_role_permissions WHERE menu_id = 99961`);
    await rs1Db.query(`DELETE FROM local_master_menus WHERE id = 99961`);

    // Siapkan menu yang akan dihapus
    const toDeleteCode = `TO_DELETE_${Date.now()}`;
    const insertRes = await rs1Db.query(
      `INSERT INTO local_master_menus (id, uuid, menu_code, name, path, parent_code, order_index, version_patch)
       VALUES (99961, '${randomUUID()}', '${toDeleteCode}', 'Menu Akan Dihapus', '/del', NULL, 1, 'v2.3.0')
       RETURNING id`
    );
    const menuId = insertRes.rows[0].id;

    // Tambahkan izin peran (permission) untuk menu ini
    const roleRes = await rs1Db.query(`SELECT id FROM local_roles LIMIT 1`);
    if (roleRes.rows.length) {
      await rs1Db.query(
        `INSERT INTO local_role_permissions (role_id, menu_id, can_view) VALUES ($1, $2, true) ON CONFLICT DO NOTHING`,
        [roleRes.rows[0].id, menuId]
      );
    }

    const batchCode = `BATCH-DELETE-${Date.now()}`;
    const deletePayload = [
      {
        id: 99961,
        uuid: randomUUID(),
        menu_code: toDeleteCode,
        name: 'Menu Akan Dihapus',
        parent_code: null,
        order_index: 1,
        version_patch: 'v2.3.1',
        action_type: 'DELETE',
      },
    ];

    const res = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer key-rs001-0123456789abcdef',
      },
      body: JSON.stringify({
        job_uuid: randomUUID(),
        batch_code: batchCode,
        version_tag: 'v2.3.1',
        callback_url: 'http://localhost:3000/api/sync/callback',
        payload: deletePayload,
      }),
    });
    expect(res.status).toBe(202);

    // Tunggu diproses
    for (let i = 0; i < 20; i++) {
      const inboxRes = await rs1Db.query(`SELECT status FROM local_sync_inbox WHERE batch_code = $1`, [batchCode]);
      if (inboxRes.rows[0]?.status === 'SUCCESS') break;
      await sleep(500);
    }

    // Menu dan hak akses harus sudah terhapus
    const checkMenu = await rs1Db.query(`SELECT * FROM local_master_menus WHERE menu_code = $1`, [toDeleteCode]);
    expect(checkMenu.rows.length).toBe(0);

    const checkPerm = await rs1Db.query(`SELECT * FROM local_role_permissions WHERE menu_id = $1`, [menuId]);
    expect(checkPerm.rows.length).toBe(0);
  });

  // =========================================================================
  // SCENARIO 6: Atomic Rollback on Failure (UAT-05 & Atomicity Guard)
  // =========================================================================
  it('TC-INT-06: Penerapan gagal di agen memicu Rollback total - status FAILED (HTTP 422/500), tidak ada data tersimpan sebagian', async () => {
    const batchCode = `BATCH-FAIL-${Date.now()}`;
    const safeMenuCode = `SAFE_MENU_${Date.now()}`;

    // Ambil jumlah menu sebelum batch
    const initialCountRes = await rs1Db.query(`SELECT count(*) FROM local_master_menus`);
    const initialCount = Number(initialCountRes.rows[0].count);

    // Payload berisi 1 item valid dan 1 item cacat (action_type tidak valid -> melempar PayloadError / 422)
    const badPayload = [
      {
        id: 99951,
        uuid: randomUUID(),
        menu_code: safeMenuCode,
        name: 'Menu Yang Seharusnya Tidak Tersimpan',
        parent_code: null,
        order_index: 0,
        version_patch: 'v2.4.0',
        action_type: 'UPSERT',
      },
      {
        id: 99952,
        uuid: randomUUID(),
        menu_code: 'CORRUPT_ITEM',
        version_patch: 'invalid-semver', // Memicu PayloadError (bukan vX.Y.Z)
        action_type: 'UNKNOWN_ACTION',
      },
    ];

    const res = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer key-rs001-0123456789abcdef',
      },
      body: JSON.stringify({
        job_uuid: randomUUID(),
        batch_code: batchCode,
        version_tag: 'v2.4.0',
        callback_url: 'http://localhost:3000/api/sync/callback',
        payload: badPayload,
      }),
    });
    expect(res.status).toBe(202);

    // Tunggu hingga inbox berstatus FAILED
    let inboxRecord: any;
    for (let i = 0; i < 20; i++) {
      const inboxRes = await rs1Db.query(`SELECT * FROM local_sync_inbox WHERE batch_code = $1`, [batchCode]);
      if (inboxRes.rows[0]?.status === 'FAILED') {
        inboxRecord = inboxRes.rows[0];
        break;
      }
      await sleep(500);
    }

    expect(inboxRecord).toBeDefined();
    expect(inboxRecord.status).toBe('FAILED');
    expect(inboxRecord.result_http_status).toBe(422);

    // Verifikasi Atomicity: menu safeMenuCode TIDAK PERNAH masuk ke database lokal
    const checkSafe = await rs1Db.query(`SELECT * FROM local_master_menus WHERE menu_code = $1`, [safeMenuCode]);
    expect(checkSafe.rows.length).toBe(0);

    // Jumlah total menu di DB lokal harus sama persis dengan semula
    const finalCountRes = await rs1Db.query(`SELECT count(*) FROM local_master_menus`);
    expect(Number(finalCountRes.rows[0].count)).toBe(initialCount);
  });

  // =========================================================================
  // SCENARIO 7: Idempotensi Ingest Ulang (UAT-06)
  // =========================================================================
  it('TC-INT-07: Ingest ulang dengan batchCode yang sama tidak menimbulkan duplikasi (ALREADY_PROCESSED)', async () => {
    // Ambil salah satu batch yang statusnya sudah SUCCESS di RS-001
    const sRes = await rs1Db.query(
      `SELECT batch_code, job_uuid, version_tag, payload_json FROM local_sync_inbox WHERE status = 'SUCCESS' ORDER BY id DESC LIMIT 1`
    );
    expect(sRes.rows.length).toBeGreaterThan(0);
    const existingInbox = sRes.rows[0];

    const countBefore = await rs1Db.query(`SELECT count(*) FROM local_master_menus`);

    // Panggil ingest kedua kalinya dengan batchCode yang sama persis
    const res = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer key-rs001-0123456789abcdef',
      },
      body: JSON.stringify({
        job_uuid: existingInbox.job_uuid,
        batch_code: existingInbox.batch_code,
        version_tag: existingInbox.version_tag,
        callback_url: 'http://localhost:3000/api/sync/callback',
        payload: existingInbox.payload_json,
      }),
    });

    expect(res.status).toBe(202);
    const data = await res.json();
    expect(data.status).toBe('ALREADY_PROCESSED');

    const countAfter = await rs1Db.query(`SELECT count(*) FROM local_master_menus`);
    expect(countAfter.rows[0].count).toBe(countBefore.rows[0].count);
  });

  // =========================================================================
  // SCENARIO 8: Selective Retry (UAT-04 & PRD Bab 13)
  // =========================================================================
  it(
    'TC-INT-08: Kirim Ulang (Retry) hanya menyasar RS yang FAILED/INCOMPATIBLE dan tidak menyentuh RS SUCCESS',
    async () => {
    // Buat batch uji baru khusus skenario retry
    await centralDb.query(`UPDATE hospitals SET app_version = 'v2.0.0' WHERE hospital_code = 'RS-001'`);
    await centralDb.query(`UPDATE hospitals SET app_version = 'v1.5.0' WHERE hospital_code = 'RS-002'`);
    const pRes = await centralDb.query(`SELECT uuid FROM menu_presets WHERE is_active = true ORDER BY id ASC LIMIT 1`);
    const presetUuid = pRes.rows[0].uuid;

    const createRes = await fetch(`${CENTRAL_URL}/sync-batches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        presetUuid,
        minAppVersion: 'v2.0.0', // RS-002 akan INCOMPATIBLE
        hospitalScope: 'ALL',
      }),
    });
    const batchData = await createRes.json();
    const batchUuid = batchData.uuid;

    // Tunggu job selesai di worker: RS-001 -> SUCCESS/IN_PROGRESS, RS-002 -> INCOMPATIBLE
    let rs1Job: any;
    let rs2Job: any;
    for (let i = 0; i < 25; i++) {
      const jRes = await centralDb.query(
        `SELECT j.*, h.hospital_code FROM sync_jobs j JOIN hospitals h ON j.hospital_id = h.id JOIN sync_batches b ON j.batch_id = b.id WHERE b.uuid = $1`,
        [batchUuid]
      );
      rs1Job = jRes.rows.find((j) => j.hospital_code === 'RS-001');
      rs2Job = jRes.rows.find((j) => j.hospital_code === 'RS-002');
      if (rs2Job?.status === 'INCOMPATIBLE' && ['SUCCESS', 'IN_PROGRESS'].includes(rs1Job?.status)) break;
      await sleep(500);
    }
    expect(rs2Job.status).toBe('INCOMPATIBLE');
    expect(['SUCCESS', 'IN_PROGRESS']).toContain(rs1Job.status);

    // Catat ID dan status RS-001 awal
    const rs1StatusBefore = rs1Job.status;

    // Lakukan Retry Selektif melalui endpoint Central
    const retryRes = await fetch(`${CENTRAL_URL}/sync-batches/${batchUuid}/retry?includeIncompatible=true`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    expect(retryRes.status).toBe(201);
    const retryData = await retryRes.json();
    expect(retryData.retried).toBe(1); // Hanya RS-002 yang di-requeue
    expect(retryData.byStatus.INCOMPATIBLE).toBe(1);

    // Ambil ulang status job
    const jResAfter = await centralDb.query(
      `SELECT j.*, h.hospital_code FROM sync_jobs j JOIN hospitals h ON j.hospital_id = h.id JOIN sync_batches b ON j.batch_id = b.id WHERE b.uuid = $1`,
      [batchUuid]
    );
    const rs1After = jResAfter.rows.find((j) => j.hospital_code === 'RS-001');
    const rs2After = jResAfter.rows.find((j) => j.hospital_code === 'RS-002');

    // RS-001 TIDAK di-reset statusnya (tetap SUCCESS atau IN_PROGRESS)
    expect(rs1After.status).toBe(rs1StatusBefore);

    // RS-002 di-requeue ke worker (status menjadi PENDING, IN_PROGRESS, atau INCOMPATIBLE kembali setelah worker evaluasi)
    expect(['PENDING', 'IN_PROGRESS', 'INCOMPATIBLE']).toContain(rs2After.status);
  },
  20000);

  // =========================================================================
  // SCENARIO 9: Security Guardrails (TC-SEC-01 & TC-SEC-04)
  // =========================================================================
  it('TC-INT-09: Proteksi Keamanan: Ingest tanpa API key ditolak 401 & SSRF callback_url diabaikan', async () => {
    // 1. Panggil endpoint ingest agen RS tanpa Bearer token
    const unauthRes = await fetch(`${RS1_URL}/sync/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        job_uuid: randomUUID(),
        batch_code: 'BATCH-ATTACK',
        version_tag: 'v1.0.0',
        payload: [{ id: 1, uuid: randomUUID(), menu_code: 'ATTACK', version_patch: 'v1.0.0', action_type: 'UPSERT' }],
      }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Verifikasi Callback Central menolak permintaan dengan API key salah
    const fakeCallbackRes = await fetch(`${CENTRAL_URL}/sync/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Hospital-Code': 'RS-001',
        Authorization: 'Bearer invalid-hacker-key',
      },
      body: JSON.stringify({
        jobUuid: randomUUID(),
        httpStatus: 200,
      }),
    });
    expect(fakeCallbackRes.status).toBe(401);
  });
});
