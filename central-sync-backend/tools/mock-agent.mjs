// Agent RS tiruan untuk menguji alur central tanpa membangun agent asli.
// Jalankan: node tools/mock-agent.mjs  (atur lewat env, lihat UPDATE.md)
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 4001);
const CODE = process.env.HOSPITAL_CODE ?? 'RS-001';
const KEY = process.env.API_KEY ?? 'change-me-please-123';
const CENTRAL = process.env.CENTRAL_URL ?? 'http://localhost:3000';
const VERSION = process.env.APP_VERSION ?? 'v1.2.0';
// ok | ingest-500 (tolak saat ingest) | callback-fail (eksekusi lokal gagal) | silent (tidak pernah callback)
const MODE = process.env.MODE ?? 'ok';

const authHeaders = {
  'Content-Type': 'application/json',
  'X-Hospital-Code': CODE,
  Authorization: `Bearer ${KEY}`,
};
const seen = new Set();
const log = (...a) => console.log(`[${CODE}]`, ...a);

async function heartbeat() {
  try {
    const r = await fetch(`${CENTRAL}/hospitals/heartbeat`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ appVersion: VERSION }),
    });
    log(`heartbeat -> ${r.status} (app ${VERSION})`);
  } catch (e) {
    log('heartbeat gagal:', e.message);
  }
}

async function callback(url, jobUuid) {
  const fail = MODE === 'callback-fail';
  const r = await fetch(url, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      jobUuid,
      httpStatus: fail ? 500 : 200,
      errorMessage: fail ? 'Simulasi: transaksi lokal gagal, semua perubahan di-rollback' : undefined,
    }),
  });
  log(`callback -> ${r.status} ${await r.text()}`);
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/sync/ingest') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const send = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { message: 'unauthorized' });
      const body = JSON.parse(raw || '{}');
      log(`ingest batch ${body.batch_code} (${body.payload?.length ?? 0} menu), mode=${MODE}`);

      if (MODE === 'ingest-500') return send(500, { message: 'Simulasi: agent error saat ingest' });

      const dup = seen.has(body.batch_code);
      seen.add(body.batch_code);
      send(202, { status: dup ? 'ALREADY_RECEIVED' : 'ACCEPTED' });

      if (MODE !== 'silent') setTimeout(() => callback(body.callback_url, body.job_uuid), 2000);
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  log(`mock agent di :${PORT}, app ${VERSION}, mode=${MODE}`);
  heartbeat();
  setInterval(heartbeat, 30_000);
});
