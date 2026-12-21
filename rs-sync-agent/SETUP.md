# rs-sync-agent (agent di sisi RS)

Project NestJS TERPISAH dari central, dengan DB lokal sendiri.

## 1. Buat project
Cara paling mudah: salin folder central-sync-backend, ganti nama jadi rs-sync-agent, lalu
HAPUS isi src/ dan prisma/ miliknya (pakai package.json, tsconfig.json, nest-cli.json yang sudah jalan).
Lalu salin isi zip ini (src/, prisma/, prisma.config.ts, .env.example) ke dalamnya.

Dependency yang dibutuhkan (sama dengan central):
    npm i @prisma/client @prisma/adapter-pg pg dotenv class-validator class-transformer @nestjs/schedule
    npm i -D prisma @types/pg

## 2. Database lokal
Buat database kosong, mis. `rs001_local_db`, lalu:
    copy .env.example .env     (sesuaikan DATABASE_URL, HOSPITAL_CODE, AGENT_API_KEY, port)
    npx prisma validate
    npx prisma migrate dev --name init_local_schema
    npm run start:dev

## 3. Hubungkan dengan central
AGENT_API_KEY di .env agent HARUS sama dengan apiKey RS tersebut di central:
    PATCH {central}/hospitals/<uuid RS-001>
    { "apiKey": "key-rs001-0123456789abcdef", "agentApiUrl": "http://localhost:4001" }
Agent mengirim heartbeat tiap 30 detik, GET {central}/hospitals harus menampilkan ONLINE.

## 4. Uji
- (opsional) POST /local/roles { "roleName": "admin" }  -> role ini otomatis dapat can_view menu baru
- Di central: POST /sync-batches, lalu pantau GET /local/inbox dan GET /local/menus di agent.
- Ubah menu di central (PATCH), kirim batch lagi: menu lokal ter-UPDATE ke patch baru.
- Uji rollback: di DB lokal, sisipkan menu dengan uuid sama dengan salah satu menu payload tapi menu_code berbeda,
  lalu kirim batch. Create terakhir bentrok -> seluruh batch di-rollback, inbox FAILED, menu lain tidak berubah,
  dan central menerima callback FAILED + pesan error. Perbaiki data, lalu POST /sync-batches/<uuid>/retry di central.
