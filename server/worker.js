// خادم التذكير بالصلاة على النبي ﷺ لتطبيق أذكاري (Cloudflare Worker، وقاعدته SQLite في داخله: Durable Object واحد)
// يحفظ لكل هاتف: عنوان اشتراكه عند شركة الإشعارات، والعدد، والساعتين، والتوقيت. لا اسم ولا موقع ولا بريد.
// الإشعار يُرسل بلا محتوى، ونصه في التطبيق نفسه (sw.js).
const APP = 'https://maherbrtn.github.io', SITE = APP + '/alkulify-adhkar/';
const HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const MIN = 6e4, BATCH = 40, MAX = 20000; // الخطة المجانية: ٥٠ اتصالًا خارجيًا في كل تشغيل

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const txt = s => new TextEncoder().encode(s);
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };

// مفتاح الخادم: يُولَّد مرة واحدة ويُحفظ في قاعدة البيانات
let KEY;
async function vapid(db) {
  if (KEY) return KEY;
  let r = await db.prepare("SELECT v FROM kv WHERE k='vapid'").first();
  if (!r) {
    const p = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
    const v = { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) };
    await db.prepare("INSERT OR IGNORE INTO kv(k,v) VALUES('vapid',?)").bind(JSON.stringify(v)).run();
    r = await db.prepare("SELECT v FROM kv WHERE k='vapid'").first();
  }
  const v = JSON.parse(r.v);
  return KEY = { pub: v.pub, key: await crypto.subtle.importKey('jwk', v.jwk, ALG, false, ['sign']) };
}
const JWT = new Map();
async function auth(db, aud, now) {
  const c = JWT.get(aud);
  if (c && c.exp - now > 36e5) return c.h;
  const { pub, key } = await vapid(db), exp = now + 12 * 36e5;
  const t = b64(txt('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(txt(JSON.stringify({ aud, exp: Math.floor(exp / 1e3), sub: SITE })));
  const h = `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, txt(t)))}, k=${pub}`;
  JWT.set(aud, { h, exp });
  return h;
}
const push = async (db, ep, now) => fetch(ep, { method: 'POST', headers: { Authorization: await auth(db, new URL(ep).origin, now), TTL: '1800', Urgency: 'high', Topic: 'salat' } });

// الموعد التالي: يُقسم ما بين الساعتين على العدد، ولكل هاتف موضع ثابت في كل قسم، حتى لا تجتمع الهواتف في دقيقة واحدة
const FM = new Map();
function local(tz, t) {
  let f = FM.get(tz);
  if (!f) FM.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  const o = {};
  for (const p of f.formatToParts(t)) o[p.type] = +p.value;
  return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute);
}
export function next(s, now) {
  const day = Math.floor(local(s.tz, now) / 864e5) * 864e5;
  for (let d = 0; d < 3; d++) {
    const D = day + d * 864e5, m = Math.max(1, Math.min(s.n * (s.fri && new Date(D).getUTCDay() === 5 ? 2 : 1), Math.floor((s.b - s.a) / 10)));
    for (let i = 0; i < m; i++) {
      const w = D + Math.floor(s.a + (s.b - s.a) * (i + s.ph) / m) * MIN; // ساعة الحائط
      let t = w - (local(s.tz, w) - w);
      t = w - (local(s.tz, t) - t); // مرة ثانية ليالي تغيير التوقيت
      if (t > now) return t;
    }
  }
  return now + 864e5;
}

async function clean(q) {
  const bad = m => { throw new Response(m, { status: 400 }) };
  let u; try { u = new URL(q.ep) } catch { bad('ep') }
  if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.some(h => h.test(u.hostname)) || q.ep.length > 1000) bad('ep');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', txt(q.ep)));
  return { id: b64(h).slice(0, 24), ep: q.ep, ph: (h[0] * 256 + h[1]) / 65536 };
}
function prefs(q) {
  const int = (v, a, b) => { if (!Number.isInteger(v) || v < a || v > b) throw new Response('range', { status: 400 }); return v };
  const s = { n: int(q.n, 1, 12), a: int(q.a, 0, 1380), b: int(q.b, 60, 1440), fri: q.fri ? 1 : 0, tz: String(q.tz) };
  if (s.b - s.a < 60) throw new Response('range', { status: 400 });
  try { local(s.tz, 0) } catch { throw new Response('tz', { status: 400 }) }
  return s;
}

async function api(req, db) {
  const p = new URL(req.url).pathname, now = Date.now();
  if (req.method === 'GET' && p === '/key') return Response.json({ key: (await vapid(db)).pub });
  if (req.method !== 'POST') return new Response('', { status: 404 });
  if (req.headers.get('Origin') !== APP) return new Response('origin', { status: 403 });
  const raw = await req.text(); if (raw.length > 2000) return new Response('size', { status: 413 });
  let q; try { q = JSON.parse(raw) } catch { } if (!q || typeof q !== 'object') return new Response('json', { status: 400 });
  const s = await clean(q);
  if (p === '/off') { await db.prepare('DELETE FROM sub WHERE id=?').bind(s.id).run(); return Response.json({ ok: 1 }) }
  if (p === '/on') {
    Object.assign(s, prefs(q)); s.next = next(s, now);
    const r = await db.prepare(`INSERT INTO sub(id,ep,ph,n,a,b,fri,tz,next,bad,tried) SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,0,0 WHERE EXISTS(SELECT 1 FROM sub WHERE id=?1) OR (SELECT COUNT(*) FROM sub)<${MAX}
      ON CONFLICT(id) DO UPDATE SET n=?4,a=?5,b=?6,fri=?7,tz=?8,next=?9,bad=0`).bind(s.id, s.ep, s.ph, s.n, s.a, s.b, s.fri, s.tz, s.next).run();
    if (!r.meta.changes) return new Response('full', { status: 503 });
    return Response.json({ next: s.next });
  }
  if (p === '/try') { // تجربة فورية لهاتف مسجل، مرة كل نصف دقيقة
    const r = await db.prepare('UPDATE sub SET tried=?2 WHERE id=?1 AND tried<?3').bind(s.id, now, now - 3e4).run();
    if (!r.meta.changes) return new Response('wait', { status: 429 });
    let c = 0; try { const x = await push(db, s.ep, now); await x.body?.cancel(); c = x.status } catch (e) { console.log('try', String(e)) }
    return Response.json({ status: c });
  }
  return new Response('', { status: 404 });
}

export async function run(db, now) {
  const { results: l } = await db.prepare('SELECT id,ep,ph,n,a,b,fri,tz,next,bad FROM sub WHERE next<=? ORDER BY next LIMIT ?').bind(now, BATCH).all();
  if (!l.length) return 0;
  // يُحدد الموعد التالي قبل الإرسال، فلا يصل التذكير مرتين
  await db.prepare("UPDATE sub SET next=(SELECT json_extract(value,'$[1]') FROM json_each(?1) WHERE json_extract(value,'$[0]')=sub.id) WHERE id IN (SELECT json_extract(value,'$[0]') FROM json_each(?1))")
    .bind(JSON.stringify(l.map(s => [s.id, next(s, now)]))).run();
  const gone = [], bad = [], good = [];
  await Promise.all(l.filter(s => now - s.next < 30 * MIN).map(async s => { // ما فات وقته لا يُرسل
    try {
      const r = await push(db, s.ep, now); await r.body?.cancel();
      if (r.status === 404 || r.status === 410) gone.push(s.id);
      else if (r.ok) { if (s.bad) good.push(s.id) } else { bad.push(s.id); console.log('push', new URL(s.ep).hostname, r.status) }
    } catch (e) { bad.push(s.id); console.log('push', String(e)) }
  }));
  const each = (q, ids) => ids.length && db.prepare(q + ' WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).run();
  await each('DELETE FROM sub', gone); await each('UPDATE sub SET bad=0', good); await each('UPDATE sub SET bad=bad+1', bad);
  if (bad.length) await db.prepare('DELETE FROM sub WHERE bad>60').run();
  return l.length;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sub(id TEXT PRIMARY KEY, ep TEXT NOT NULL, ph REAL NOT NULL, n INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, fri INTEGER NOT NULL, tz TEXT NOT NULL, next INTEGER NOT NULL, bad INTEGER NOT NULL DEFAULT 0, tried INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS sub_next ON sub(next);
CREATE INDEX IF NOT EXISTS sub_bad ON sub(bad) WHERE bad>0;`;

export class Store {
  constructor(ctx) {
    const sql = ctx.storage.sql; sql.exec(SCHEMA);
    this.db = { prepare(q) { let a = []; const go = () => sql.exec(q, ...a).toArray(); return {
      bind(...x) { a = x; return this }, async first() { return go()[0] ?? null }, async all() { return { results: go() } },
      async run() { go(); return { meta: { changes: sql.exec('SELECT changes() c').one().c } } } } } };
  }
  async fetch(req) {
    const p = new URL(req.url).pathname;
    if (p === '/run') { const n = await run(this.db, Date.now()); await this.db.prepare("INSERT INTO kv(k,v) VALUES('last',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(new Date().toISOString()).run(); return Response.json({ n }) }
    if (req.method === 'GET' && p === '/') return Response.json({ app: 'adhkari', phones: (await this.db.prepare('SELECT COUNT(*) c FROM sub').first()).c, failing: (await this.db.prepare('SELECT COUNT(*) c FROM sub WHERE bad>0').first()).c, last: (await this.db.prepare("SELECT v FROM kv WHERE k='last'").first())?.v ?? null });
    try { return await api(req, this.db) } catch (e) { if (e instanceof Response) return e; console.log(String(e?.stack || e)); return new Response('error', { status: 500 }) }
  }
}
const store = env => env.STORE.get(env.STORE.idFromName('main'));

export default {
  async fetch(req, env) {
    let r;
    if (req.method === 'OPTIONS') r = new Response(null, { status: 204 });
    else if (new URL(req.url).pathname === '/run') r = new Response('', { status: 404 });
    else r = await store(env).fetch(req);
    r = new Response(r.body, r);
    r.headers.set('Access-Control-Allow-Origin', APP); r.headers.set('Access-Control-Allow-Headers', 'Content-Type'); r.headers.set('Access-Control-Max-Age', '86400'); r.headers.set('Vary', 'Origin');
    return r;
  },
  async scheduled(e, env) { const r = await store(env).fetch('https://store/run'); await r.body?.cancel() }
};
