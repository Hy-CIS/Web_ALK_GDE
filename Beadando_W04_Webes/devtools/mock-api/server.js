#!/usr/bin/env node
/*
 * MeetingNotes FEJLESZTŐI TESZT-API (MOCK) - Node 22, csak node:http, külső csomag nélkül.
 *
 * NEM valódi AI-kimenet! A MeetingNotesAPI (.NET 10) + OmegaAI (Python) szerződését
 * utánozza a ref/ forrásai alapján, hogy a HTML5 kliens fejleszthető és automatikusan
 * tesztelhető legyen olyan gépen is, ahol a valódi backend nem futtatható.
 * A végleges bemutatót a valódi MeetingNotesAPI + OmegaAI rendszerrel kell készíteni.
 *
 * Utánzott szerződés (ref/Program.cs, AuthController.cs, ClientKeyMiddleware.cs,
 * MeetingsController.cs, OmegaAiGateway.cs, main.py):
 *  - CORS: csak a megengedett frontend-eredetek, AllowCredentials, nincs '*'.
 *  - Identity süti: MeetingNotes.Identity, HttpOnly, SameSite=Lax, Path=/api.
 *  - Antiforgery: MeetingNotes.Antiforgery süti + X-CSRF-TOKEN fejléc, felhasználóhoz kötött
 *    token (bejelentkezés után új token kell), hiba esetén 400.
 *  - Nem engedélyezett Origin módosító kérésnél 403.
 *  - Bejelentkezés nélkül /api/* (kivéve /api/auth/*, /api/health/live): 401.
 *  - Más felhasználó (vagy nem létező) megbeszélés-azonosítója: 404
 *    {"error":"Nincs ilyen saját feldolgozás."} (ClientKeyMiddleware).
 *  - Nem kész átirat/összesítő/szakasz: 404 {"detail": "..."} (OmegaAI HTTPException továbbítva).
 *
 * Indítás: node server.js   (port: MOCK_API_PORT, alapértelmezés 5200)
 * Megengedett eredetek: MOCK_ALLOWED_ORIGINS (vesszővel elválasztva),
 *   alapértelmezés: http://localhost:5500,http://127.0.0.1:5500
 * Teszteléshez: POST /__mock/reset visszaállítja a seed.json állapotát (nem /api útvonal).
 */
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.MOCK_API_PORT || 5200);
// Csak helyi (loopback) címeken figyel: IPv4 és IPv6 is, mert a böngésző a
// "localhost" nevet bármelyikre feloldhatja.
const HOSTS = (process.env.MOCK_API_HOSTS || '127.0.0.1,::1').split(',').map(x => x.trim()).filter(Boolean);
const ALLOWED_ORIGINS = (process.env.MOCK_ALLOWED_ORIGINS || 'http://localhost:5500,http://127.0.0.1:5500')
  .split(',').map(x => x.trim().replace(/\/+$/, '')).filter(Boolean);
const SEED_FILE = process.env.MOCK_SEED_FILE || path.join(__dirname, 'seed.json');
const MAX_UPLOAD_MB = 100;
const SECRET = crypto.randomBytes(32); // a CSRF-tokenek aláírásához, indításonként új
const TERMINAL = new Set(['completed', 'failed', 'canceled']);
const ID_RE = /^[a-f0-9]{32}$/;

// ---------------------------------------------------------------- állapot
let db;
const sessions = new Map(); // Identity süti értéke -> userId
const enrollments = new Map(); // hangminta-feldolgozások
function loadSeed() {
  const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
  db = {
    users: seed.users.map(u => ({ ...u })),
    meetings: new Map(seed.meetings.map(m => [m.id, structuredClone(m)])),
    people: seed.people.map(p => structuredClone(p)),
  };
  enrollments.clear();
}
loadSeed();

// ---------------------------------------------------------------- segédek
// Időformátumok a valódi rendszer szerint:
// - OmegaAI (Python, datetime.now(timezone.utc).isoformat()): "2026-11-03T09:41:12.084512+00:00";
// - MeetingNotesAPI lista "time" (C# CreatedAtUtc, EF Core SQLite, Kind=Unspecified): eltolás nélkül,
//   7 tizedesjeggyel, de UTC: "2026-11-03T09:41:12.1234567";
// - started_at: a kliens datetime-local mezőjének értéke változatlanul (helyi idő, pl. "2026-11-03T09:00").
const pyIso = date => date.toISOString().replace(/\.(\d{3})Z$/, '.$1000+00:00');
const dotnetNaiveUtc = date => date.toISOString().replace(/\.(\d{3})Z$/, '.$10000');
const nowIso = () => pyIso(new Date());
const hex32 = () => crypto.randomBytes(16).toString('hex');
const ownerHash = userId => 'p-' + crypto.createHash('sha256').update(userId).digest('hex').slice(0, 48);

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function addCookie(res, cookie) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, cookie) : [cookie]);
}
function corsHeaders(req, res) {
  const origin = String(req.headers.origin || '').replace(/\/+$/, '');
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    return true;
  }
  return false;
}
function send(res, status, body, type) {
  if (res.headersSent) return;
  let payload = body;
  if (body === undefined || body === null) payload = '';
  else if (typeof body !== 'string' && !Buffer.isBuffer(body)) { payload = JSON.stringify(body); type = type || 'application/json; charset=utf-8'; }
  if (type) res.setHeader('Content-Type', type);
  res.statusCode = status;
  res.end(payload);
}
const json = (res, status, obj) => send(res, status, obj, 'application/json; charset=utf-8');
const text = (res, status, str) => send(res, status, str, 'text/plain; charset=utf-8');
// FastAPI HTTPException, a .NET gateway változatlanul továbbítja (application/json).
const upstreamError = (res, status, detail) => json(res, status, { detail });

async function readBody(req, limit = 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) { const e = new Error('too large'); e.code = 'TOO_LARGE'; throw e; }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  const raw = (await readBody(req)).toString('utf8');
  if (!raw.trim()) return null;
  try { return JSON.parse(raw); } catch { return undefined; }
}
// ASP.NET Core [ApiController] automatikus 400-as ValidationProblemDetails válasza.
function validationProblem(res, errors) {
  send(res, 400, JSON.stringify({
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
    title: 'One or more validation errors occurred.', status: 400, errors,
    traceId: '00-' + crypto.randomBytes(16).toString('hex') + '-' + crypto.randomBytes(8).toString('hex') + '-00',
  }), 'application/problem+json; charset=utf-8');
}
function parseMultipart(buffer, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) return null;
  const boundary = Buffer.from('--' + (m[1] || m[2]));
  const parts = {}; let pos = buffer.indexOf(boundary);
  while (pos >= 0) {
    const start = pos + boundary.length;
    if (buffer.slice(start, start + 2).toString() === '--') break;
    const headerEnd = buffer.indexOf('\r\n\r\n', start);
    if (headerEnd < 0) break;
    const headers = buffer.slice(start + 2, headerEnd).toString('utf8');
    const next = buffer.indexOf(boundary, headerEnd + 4);
    if (next < 0) break;
    const data = buffer.slice(headerEnd + 4, next - 2);
    const name = /name="([^"]*)"/i.exec(headers)?.[1];
    const filename = /filename="([^"]*)"/i.exec(headers)?.[1];
    const ctype = /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1];
    if (name) parts[name] = filename !== undefined ? { filename, contentType: ctype, data } : data.toString('utf8');
    pos = next;
  }
  return parts;
}
// Rövid, halk szinuszhang WAV (16 kHz, mono, PCM16) a hangrészlet-lejátszáshoz.
function toneWav(seconds, freq = 330) {
  const rate = 16000, n = Math.max(1, Math.round(Math.min(25, Math.max(0.25, seconds)) * rate));
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, i / 800, (n - i) / 800);
    buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 2500 * env), 44 + i * 2);
  }
  return buf;
}

// ---------------------------------------------------------------- CSRF (ASP.NET antiforgery utánzat)
const sign = data => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
function issueCsrf(req, res, userId) {
  let cookieToken = parseCookies(req)['MeetingNotes.Antiforgery'];
  if (!cookieToken || !/^[A-Za-z0-9_-]{20,}$/.test(cookieToken)) {
    cookieToken = crypto.randomBytes(24).toString('base64url');
    addCookie(res, `MeetingNotes.Antiforgery=${cookieToken}; Path=/; HttpOnly; SameSite=Lax`);
  }
  const nonce = crypto.randomBytes(12).toString('base64url');
  return `CfDJ8${nonce}.${sign(`${cookieToken}|${userId || ''}|${nonce}`)}`;
}
function validCsrf(req, userId) {
  const cookieToken = parseCookies(req)['MeetingNotes.Antiforgery'];
  const header = String(req.headers['x-csrf-token'] || '');
  const m = /^CfDJ8([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(header);
  if (!cookieToken || !m) return false;
  const expected = Buffer.from(sign(`${cookieToken}|${userId || ''}|${m[1]}`));
  const given = Buffer.from(m[2]);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

// ---------------------------------------------------------------- feladatállapot
// Szimulált (feltöltött vagy újragenerált) munkák időalapú előrehaladása.
const AUDIO_PLAN = [
  [2000, { status: 'queued', stage: 'queued', progress: 0, message: 'Sorban áll' }],
  [4000, { status: 'running', stage: 'convert', progress: 4, stage_percent: 50, message: 'Hang előkészítése' }],
  [10000, { status: 'running', stage: 'whisper', progress: 40, stage_percent: 50, message: 'Whisper átirat' }],
  [13000, { status: 'running', stage: 'diarization', progress: 78, message: 'Beszélők elkülönítése' }],
  [18000, { status: 'running', stage: 'summary', progress: 92, message: 'Qwen összesítő' }],
];
const SUMMARY_PLAN = [
  [2000, { status: 'queued', stage: 'summary_queued', message: 'Az átirat kész, csak a Qwen összesítő várakozik.' }],
  [6000, { status: 'running', stage: 'summary', progress: 95, message: 'Qwen folyamatosan generálja az összesítőt' }],
];
function advance(m) {
  if (!m.sim) return;
  const st = m.status;
  if (st.status === 'canceled') { delete m.sim; return; }
  const elapsed = Date.now() - m.sim.t0;
  const plan = m.sim.kind === 'audio' ? AUDIO_PLAN : SUMMARY_PLAN;
  const step = plan.find(([until]) => elapsed < until);
  if (step) {
    Object.assign(st, step[1], { elapsed_sec: Math.round(elapsed / 1000), last_progress_utc: nowIso() });
    if (st.status === 'running' && !st.started_processing_utc) st.started_processing_utc = nowIso();
    if (st.stage === 'whisper') Object.assign(st, { completed_seconds: Math.min(60, Math.round((elapsed - 4000) / 100)), total_seconds: 60, chunks_completed: 1, chunks_total: 2, device: 'cuda' });
    return;
  }
  // kész
  if (m.sim.kind === 'audio') { m.transcript = m.sim.transcript; m.segments = m.sim.segments; }
  m.summary = m.sim.summary;
  Object.assign(st, {
    status: 'completed', stage: 'completed', progress: 100, stage_percent: 100, message: 'Feldolgozás kész',
    has_transcript: true, has_summary: true, summary_resume_available: false,
    finished_at_utc: nowIso(), elapsed_sec: Math.round(elapsed / 1000), summary_generated_chars: m.summary.length,
  });
  delete m.sim;
}
// main.py enriched_job(): a lemezes állapot + sorpozíció mezők.
function enriched(m) {
  advance(m);
  const s = { ...m.status, owner_id: ownerHash(m.owner_id) };
  s.has_transcript = typeof m.transcript === 'string';
  s.has_summary = typeof m.summary === 'string';
  if (TERMINAL.has(s.status)) s.summary_resume_available = s.has_transcript && !s.has_summary;
  if (s.status === 'queued') {
    const all = [...db.meetings.values()];
    const waiting = all.filter(x => x.status.status === 'queued').sort((a, b) => a.created_at_utc.localeCompare(b.created_at_utc)).map(x => x.id);
    const active = all.filter(x => x.status.status === 'running').length;
    const ahead = waiting.indexOf(m.id);
    Object.assign(s, { queue_position: ahead + 1, queue_ahead: ahead, waiting_ahead: ahead, jobs_ahead: ahead + active,
      queue_position_overall: ahead + active + 1, active_jobs: active, total_waiting_jobs: waiting.length,
      queue_message: ahead + active ? `Sorban áll: ${ahead + active} feldolgozás van előtted.` : 'A következő induló feldolgozás a tiéd.' });
  } else if (s.status === 'running') {
    Object.assign(s, { queue_position: null, queue_ahead: null, waiting_ahead: 0, jobs_ahead: 0, queue_position_overall: 1,
      active_jobs: 1, total_waiting_jobs: null, queue_message: 'A te hanganyagodat dolgozzuk fel.' });
  } else {
    Object.assign(s, { queue_position: null, queue_ahead: null, waiting_ahead: null, jobs_ahead: null,
      queue_position_overall: null, active_jobs: null, total_waiting_jobs: null, queue_message: null });
  }
  return s;
}
function queueSnapshot() {
  const all = [...db.meetings.values()].map(m => enriched(m));
  return { activeJobs: all.filter(x => x.status === 'running').length, waitingJobs: all.filter(x => x.status === 'queued').length,
    capacity: 8, maxParallelAudioJobs: 1 };
}
const fmtTs = sec => { const s = Math.floor(sec), h = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), r = s % 60;
  const p = n => String(n).padStart(2, '0'); return (h ? p(h) + ':' : '') + p(mm) + ':' + p(r); };
const transcriptFrom = (segments, names = {}) => segments.map(s => `[${fmtTs(s.start)}] ${names[s.speaker_id] || s.speaker_id}: ${s.text}`).join('\n') + '\n';

function scheduleSummary(res, m, reset) {
  const st = enriched(m);
  if (!TERMINAL.has(st.status) || m.sim) return upstreamError(res, 409, 'A feladat még folyamatban van; nem indítható még egyszer.');
  if (typeof m.transcript !== 'string') return upstreamError(res, 409, 'Nincs kész átirat: a Qwen önállóan nem folytatható.');
  if (typeof m.summary === 'string' && !reset) return upstreamError(res, 409, 'Az összesítő már kész; csak a regenerate-summary kérhet újragenerálást.');
  const base = m.summaryBackup || m.summary || mockSummary(m.title);
  m.summaryBackup = base;
  m.summary = null;
  m.sim = { kind: 'summary', t0: Date.now(), summary: base };
  Object.assign(m.status, { status: 'queued', job_mode: 'summary_only', stage: 'summary_queued', stage_detail: 'Qwen-only folytatás a központi sorban',
    summary_requested: true, summary_resume_available: true, summary_resume_attempts: (m.status.summary_resume_attempts || 0) + 1,
    has_summary: false, finished_at_utc: null, progress: Math.max(85, Math.min(98, m.status.progress || 85)),
    message: 'Az átirat kész, csak a Qwen összesítő várakozik.' });
  const now = enriched(m);
  json(res, 202, { id: m.id, status: now.status, mode: 'summary_only', jobs_ahead: now.jobs_ahead, queue_message: now.queue_message,
    poll_url: `/v1/jobs/${m.id}`, events_url: `/v1/jobs/${m.id}/events`, summary_url: `/v1/jobs/${m.id}/summary` });
}
function mockSummary(title) {
  return `**MEGBESZÉLÉS ÖSSZEFOGLALÓ**\n${title}\n\n**ÖSSZEFOGLALÓ**\nEz a fejlesztői teszt-API (mock) által előállított minta-összesítő, NEM valódi AI-kimenet.\n\n**KÖVETKEZŐ LÉPÉSEK**\n- ☐ 1. A valódi eredményhez a MeetingNotesAPI + OmegaAI rendszer szükséges.\n`;
}

// ---------------------------------------------------------------- útvonalak
function currentUser(req) {
  const sid = parseCookies(req)['MeetingNotes.Identity'];
  const userId = sid && sessions.get(sid);
  return userId ? db.users.find(u => u.id === userId) || null : null;
}

async function handleAuth(req, res, route, user) {
  const m = req.method;
  if (route === '/api/auth/csrf' && m === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { csrfToken: issueCsrf(req, res, user?.id) });
  }
  if (route === '/api/auth/me' && m === 'GET') {
    if (!user || !user.emailConfirmed) return send(res, 401, '');
    return json(res, 200, { authenticated: true, client: user.fullName, email: user.email });
  }
  if (route === '/api/auth/login' && m === 'POST') {
    const body = await readJson(req);
    const errors = {};
    if (!body || typeof body !== 'object') return validationProblem(res, { '$': ['The JSON value could not be converted.'] });
    if (!body.email) errors.Email = ['The Email field is required.'];
    else if (!/^[^@\s]+@[^@\s]+$/.test(body.email)) errors.Email = ['The Email field is not a valid e-mail address.'];
    if (!body.password) errors.Password = ['The Password field is required.'];
    if (Object.keys(errors).length) return validationProblem(res, errors);
    const found = db.users.find(u => u.email.toLowerCase() === String(body.email).trim().toLowerCase());
    if (!found || found.password !== body.password) return json(res, 401, { error: 'Hibás e-mail-cím vagy jelszó.' });
    if (!found.emailConfirmed) return json(res, 403, { error: 'Előbb erősítsd meg az e-mail-címedet.' });
    const sid = crypto.randomBytes(32).toString('base64url');
    sessions.set(sid, found.id);
    addCookie(res, `MeetingNotes.Identity=${sid}; Path=/api; HttpOnly; SameSite=Lax`);
    return json(res, 200, { authenticated: true, client: found.fullName, email: found.email });
  }
  if (route === '/api/auth/logout' && m === 'POST') {
    const sid = parseCookies(req)['MeetingNotes.Identity'];
    if (sid) sessions.delete(sid);
    addCookie(res, 'MeetingNotes.Identity=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/api; HttpOnly; SameSite=Lax');
    return json(res, 200, { signedOut: true });
  }
  if (route === '/api/auth/register' && m === 'POST') {
    await readBody(req);
    // Alapértelmezett szerverbeállítás: MeetingNotes:RegistrationEnabled = false.
    return json(res, 403, { error: 'A regisztráció jelenleg szünetel.' });
  }
  if (route === '/api/auth/forgot-password' && m === 'POST') { await readBody(req); return json(res, 200, { message: 'Ha a címhez tartozik fiók, visszaállító e-mail érkezik.' }); }
  if (route === '/api/auth/resend-confirmation' && m === 'POST') { await readBody(req); return json(res, 200, { message: 'Ha a címhez van megerősítendő fiók, üzenetet küldünk.' }); }
  if (route === '/api/auth/verify-email' && m === 'POST') { await readBody(req); return json(res, 400, { error: 'Érvénytelen vagy lejárt megerősítés.' }); }
  if (route === '/api/auth/reset-password' && m === 'POST') { await readBody(req); return json(res, 400, { error: 'Érvénytelen vagy lejárt hivatkozás.' }); }
  if (route === '/api/auth/change-password' && m === 'POST') {
    if (!user) return send(res, 401, '');
    const body = await readJson(req) || {};
    if (body.currentPassword !== user.password) return json(res, 400, { error: 'Jelszócsere sikertelen.', details: ['Incorrect password.'] });
    if (!body.newPassword || body.newPassword.length < 10) return validationProblem(res, { NewPassword: ['The field NewPassword must be a string or array type with a minimum length of \'10\'.'] });
    user.password = body.newPassword;
    return json(res, 200, { message: 'A jelszavad megváltozott.' });
  }
  return send(res, 404, '');
}

async function handleMeetings(req, res, parts, user, url) {
  const m = req.method;
  // /api/meetings
  if (parts.length === 2) {
    if (m === 'GET') {
      const list = [...db.meetings.values()].filter(x => x.owner_id === user.id)
        .sort((a, b) => b.created_at_utc.localeCompare(a.created_at_utc)).slice(0, 200)
        .map(x => ({ id: x.id, title: x.title, time: x.list_time || dotnetNaiveUtc(new Date(x.created_at_utc)) }));
      return json(res, 200, list);
    }
    if (m === 'POST') return upload(req, res, user);
    return send(res, 405, '');
  }
  const id = parts[2];
  const meeting = db.meetings.get(id);
  // ClientKeyMiddleware: a tulajdonjog hiánya (vagy nem létező id) 404.
  if (!meeting || meeting.owner_id !== user.id) return json(res, 404, { error: 'Nincs ilyen saját feldolgozás.' });
  const sub = parts.slice(3).join('/');
  const st = () => enriched(meeting);

  if (sub === '' && m === 'GET') return json(res, 200, st());
  if (sub === '' && m === 'DELETE') {
    if (!TERMINAL.has(st().status)) return upstreamError(res, 409, 'Futó vagy sorban álló feldolgozás nem törölhető. Előbb cancel szükséges.');
    db.meetings.delete(id);
    return json(res, 200, { deleted: true, job_id: id, audio_and_embeddings_deleted: true });
  }
  if (sub === 'events' && m === 'GET') return events(req, res, meeting);
  if (sub === 'transcript' && m === 'GET') {
    st();
    return typeof meeting.transcript === 'string' ? text(res, 200, meeting.transcript) : upstreamError(res, 404, 'Az átirat még nincs kész.');
  }
  if (sub === 'summary' && m === 'GET') {
    st();
    return typeof meeting.summary === 'string' ? text(res, 200, meeting.summary) : upstreamError(res, 404, 'Összesítő még nincs kész.');
  }
  if (sub === 'segments' && m === 'GET') {
    st();
    return Array.isArray(meeting.segments) ? json(res, 200, meeting.segments) : upstreamError(res, 404, 'Beszélőszakasz még nincs kész.');
  }
  if (sub === 'speaker-names' && m === 'GET') return json(res, 200, meeting.speaker_names || {});
  if (sub === 'speaker-names' && m === 'PUT') {
    const body = await readJson(req) || {};
    return renameSpeakers(res, meeting, body.names || {});
  }
  if (sub === 'audio/clip' && m === 'GET') {
    const start = Number(url.searchParams.get('start')), end = Number(url.searchParams.get('end'));
    if (!Array.isArray(meeting.segments)) return json(res, 404, { detail: 'Nincs ellenőrizhető beszélőszakasz.' });
    if (!meeting.segments.some(x => start >= x.start - 0.15 && end <= x.end + 0.15)) return json(res, 403, { detail: 'Csak a saját beszélőszakasz hallgatható meg.' });
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || !(end - start >= 0.25 && end - start <= 25)) return json(res, 400, { detail: 'Érvénytelen hangszakasz-időtartam.' });
    res.setHeader('Cache-Control', 'no-store');
    return send(res, 200, toneWav(end - start), 'audio/wav');
  }
  if (sub === 'cancel' && m === 'POST') {
    const cur = st();
    if (TERMINAL.has(cur.status)) return json(res, 200, { id, status: cur.status, already_finished: true });
    if (cur.status === 'queued') {
      delete meeting.sim;
      Object.assign(meeting.status, { status: 'canceled', stage: 'canceled', message: 'Várakozó munka visszavonva', finished_at_utc: nowIso() });
      return json(res, 200, { id, status: 'canceled' });
    }
    delete meeting.sim;
    Object.assign(meeting.status, { status: 'canceled', stage: 'canceled', message: 'A feldolgozást a felhasználó megszakította.', finished_at_utc: nowIso() });
    return json(res, 200, { id, status: 'cancel_requested' });
  }
  if (sub === 'resume-summary' && m === 'POST') return scheduleSummary(res, meeting, false);
  if (sub === 'regenerate-summary' && m === 'POST') return scheduleSummary(res, meeting, true);
  if (sub === 'identification/suggest' && m === 'POST') {
    const body = await readJson(req) || {};
    if (!TERMINAL.has(st().status) || !Array.isArray(meeting.segments)) return upstreamError(res, 409, 'Előbb kész, diarizált feladat szükséges (diarize=true).');
    const threshold = Number(body.threshold ?? 0.88), margin = Number(body.margin ?? 0.04);
    const people = db.people.filter(p => p.owner_id === user.id && p.samples.length);
    const speakers = {};
    // A mock nem talál ki személyazonosságot: minden jelölt a küszöb alatt marad.
    for (const sp of [...new Set(meeting.segments.map(x => x.speaker_id))].sort()) {
      speakers[sp] = { status: 'no_confident_match', suggested_person: null,
        candidates: people.map((p, i) => ({ person_id: p.id, name: p.name, similarity: 0.41 - i * 0.07, similarity_percent: Math.round((41 - i * 7) * 10) / 10 })) };
    }
    return json(res, 200, { job_id: id, speakers, requires_human_approval: true, threshold, margin });
  }
  if (sub === 'identification/approve' && m === 'POST') {
    const body = await readJson(req) || {};
    if (!TERMINAL.has(st().status) || !Array.isArray(meeting.segments)) return upstreamError(res, 409, 'Befejezett, diarizált feldolgozás szükséges.');
    const approved = body.approved || {};
    const allowed = new Set(meeting.segments.map(x => x.speaker_id));
    if (!Object.keys(approved).length || Object.keys(approved).some(s => !allowed.has(s))) return upstreamError(res, 400, 'Ismeretlen beszélőcímke.');
    const names = {};
    for (const [sp, pid] of Object.entries(approved)) {
      const p = db.people.find(x => x.owner_id === user.id && x.id === pid);
      if (!p) return upstreamError(res, 400, 'Ismeretlen személyazonosító.');
      names[sp] = p.name;
    }
    const save = body.saveSamples ?? body.save_samples;
    const note = body.consentNote ?? body.consent_note;
    if (save && (!note || String(note).trim().length < 10)) return upstreamError(res, 400, 'Hangprofil-mentéshez külön hozzájárulási megjegyzés szükséges.');
    const result = applyNames(meeting, names);
    if (save) meeting.auto_enrollment = { status: 'completed', completed: Object.keys(approved).length, stored: 0, failed: 0, speaker_count: Object.keys(approved).length, errors: [] };
    return json(res, 200, { ...result, auto_enrollment: save ? 'queued' : 'not_requested' });
  }
  if (sub === 'identification/auto-enrollment' && m === 'GET') return json(res, 200, meeting.auto_enrollment || { status: 'not_started' });
  return send(res, 404, '');
}
function applyNames(meeting, names) {
  meeting.speaker_names = { ...(meeting.speaker_names || {}), ...names };
  meeting.transcript = transcriptFrom(meeting.segments, meeting.speaker_names);
  if (typeof meeting.summary === 'string') meeting.summaryBackup = meeting.summary;
  meeting.summary = null;
  Object.assign(meeting.status, { has_summary: false, summary_resume_available: true, message: 'Beszélőnevek rögzítve; az összesítő frissítése kérhető.' });
  return { names: meeting.speaker_names, transcript_updated: true, summary_needs_regeneration: true };
}
function renameSpeakers(res, meeting, names) {
  if (!TERMINAL.has(enriched(meeting).status)) return upstreamError(res, 409, 'Előbb a beszélőszakaszok elkészülte szükséges.');
  if (!Array.isArray(meeting.segments)) return upstreamError(res, 409, 'Nincs beszélőszakasz.');
  const allowed = new Set(meeting.segments.map(x => x.speaker_id));
  if (Object.keys(names).length > 50 || Object.entries(names).some(([k, v]) => !allowed.has(k) || typeof v !== 'string' || v.trim().length < 1 || v.trim().length > 80))
    return upstreamError(res, 400, 'Érvénytelen beszélőcímke vagy név');
  return json(res, 200, applyNames(meeting, names));
}

async function upload(req, res, user) {
  let buffer;
  try { buffer = await readBody(req, (MAX_UPLOAD_MB + 10) * 1024 * 1024); }
  catch { return json(res, 413, { error: 'A fájl túl nagy.' }); }
  const form = parseMultipart(buffer, req.headers['content-type']);
  if (!form) return validationProblem(res, { Audio: ['The Audio field is required.'] });
  const audio = form.Audio, title = String(form.Title || ''), startedAt = String(form.StartedAt || 'Nincs megadva');
  if (!audio || !audio.data?.length) return json(res, 400, { error: 'Adj meg nem üres hangfájlt.' });
  if (audio.data.length > MAX_UPLOAD_MB * 1024 * 1024) return json(res, 413, { error: 'A fájl túl nagy.' });
  if (startedAt.length > 80 || title.length > 150 || !title.trim()) return json(res, 400, { error: 'A cím vagy a dátum túl hosszú/hiányzik.' });
  const suffix = path.extname(audio.filename || '').toLowerCase();
  if (!['.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.flac', '.aac', '.webm', '.3gp'].includes(suffix)) return upstreamError(res, 400, 'Nem támogatott hangkiterjesztés');
  const id = hex32(), createdDate = new Date(), created = pyIso(createdDate);
  // A .NET a sikeres OmegaAI-válasz után menti a CreatedAtUtc-t, ezért kicsit későbbi.
  const listTime = dotnetNaiveUtc(new Date(createdDate.getTime() + 37));
  const segments = [
    { start: 0.5, end: 6.2, speaker_id: 'SPEAKER_00', text: 'Ez a fejlesztői teszt-API által adott minta-átirat, nem valódi hangfelismerés eredménye.' },
    { start: 6.9, end: 11.4, speaker_id: 'SPEAKER_01', text: `A feltöltött fájl neve: ${path.basename(audio.filename || 'ismeretlen')}.` },
    { start: 12.0, end: 16.3, speaker_id: 'SPEAKER_00', text: 'A valódi átirathoz a MeetingNotesAPI és az OmegaAI futtatása szükséges.' },
  ];
  const meeting = {
    id, owner_id: user.id, title: title.trim(), started_at: startedAt, created_at_utc: created, list_time: listTime,
    status: { id, status: 'queued', stage: 'queued', progress: 0, stage_percent: null, stage_detail: 'A feltöltés kész, feldolgozásra vár',
      message: 'Sorban áll', audio_name: 'audio' + suffix, bytes: audio.data.length, title: title.trim(), started_at: startedAt,
      owner_id: ownerHash(user.id), created_at_utc: created, original_filename: path.basename(audio.filename || ''),
      diarization_requested: String(form.Diarize) === 'true', summary_requested: String(form.Summarize) !== 'false',
      job_mode: 'audio', summary_resume_available: false, has_transcript: false, has_summary: false,
      completed_seconds: 0, total_seconds: null, chunks_completed: 0, chunks_total: null,
      stage_units_completed: null, stage_units_total: null, device: null, elapsed_sec: 0 },
    transcript: null, summary: null, segments: null, speaker_names: {},
    sim: { kind: 'audio', t0: Date.now(), segments, transcript: transcriptFrom(segments), summary: mockSummary(title.trim()) },
  };
  db.meetings.set(id, meeting);
  const s = enriched(meeting);
  return json(res, 202, { id, status: s.status, poll_url: `/v1/jobs/${id}`, events_url: `/v1/jobs/${id}/events`,
    queue_position: s.queue_position, jobs_ahead: s.jobs_ahead, queue_position_overall: s.queue_position_overall, queue_message: s.queue_message });
}

function events(req, res, meeting) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' });
  const sse = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  let last = null, sent = 0, closed = false, ticks = 0;
  const tick = () => {
    if (closed) return;
    const cur = enriched(meeting);
    const relevant = Object.fromEntries(Object.entries(cur).filter(([k]) => !['original_filename', 'title', 'started_at', 'created_at_utc'].includes(k)));
    const encoded = JSON.stringify(relevant);
    if (encoded !== last) { sse('progress', relevant); last = encoded; }
    if (typeof meeting.summary === 'string' && meeting.summary.length > sent) { sse('token', { delta: meeting.summary.slice(sent) }); sent = meeting.summary.length; }
    if (TERMINAL.has(cur.status)) { sse('done', { status: cur.status, message: cur.message }); closed = true; clearInterval(timer); return res.end(); }
    if (++ticks % 19 === 0) res.write(': keepalive\n\n');
  };
  const timer = setInterval(tick, 800);
  req.on('close', () => { closed = true; clearInterval(timer); });
  tick();
}

async function handlePeople(req, res, parts, user) {
  const m = req.method;
  const mine = db.people.filter(p => p.owner_id === user.id);
  const view = p => ({ id: p.id, external_person_id: p.external_person_id, name: p.name, organization: p.organization,
    position: p.position, elected_position: p.elected_position, sample_count: p.samples.length, created_at: p.created_at });
  if (parts.length === 2) {
    if (m === 'GET') return json(res, 200, mine.map(view).sort((a, b) => a.name.localeCompare(b.name, 'hu')));
    if (m === 'POST') {
      const body = await readJson(req) || {};
      const name = String(body.name || '').trim();
      if (!name || name.length > 120) return upstreamError(res, 400, 'A név kötelező (legfeljebb 120 karakter).');
      if (mine.length >= 20) return upstreamError(res, 400, 'Legfeljebb 20 személy rögzíthető.');
      const existing = mine.find(p => p.name.toLowerCase() === name.toLowerCase());
      const person = existing || { owner_id: user.id, id: hex32(), external_person_id: null, created_at: nowIso(), samples: [] };
      Object.assign(person, { name, organization: String(body.organization || '').trim() || null, position: String(body.position || '').trim() || null,
        elected_position: String(body.electedPosition ?? body.elected_position ?? '').trim() || null });
      if (!existing) db.people.push(person);
      return json(res, 200, view(person));
    }
    return send(res, 405, '');
  }
  if (parts[2] === 'enrollments' && parts.length === 4 && m === 'GET') {
    const e = enrollments.get(parts[3]);
    if (!e || e.owner_id !== user.id) return upstreamError(res, 404, 'Nincs ilyen hangminta-feldolgozás.');
    const elapsed = Date.now() - e.t0;
    if (elapsed < 1500) return json(res, 200, { id: e.id, status: 'queued', progress: 0, message: 'Sorban áll', jobs_ahead: 0 });
    if (elapsed < 4000) return json(res, 200, { id: e.id, status: 'running', progress: 60, step: 'embedding', message: 'Hangminta elemzése', jobs_ahead: 0 });
    if (!e.stored) {
      e.stored = true;
      const p = db.people.find(x => x.id === e.person_id);
      if (p && p.samples.length < 20) p.samples.push({ sample_id: hex32(), filename: e.filename, duration_seconds: 8.0, created_at: nowIso() });
    }
    return json(res, 200, { id: e.id, status: 'completed', progress: 100, message: 'Hangminta mentve', jobs_ahead: null });
  }
  const person = mine.find(p => p.id === parts[2]);
  if (parts.length === 3 && m === 'DELETE') {
    if (!person) return upstreamError(res, 404, 'Nincs ilyen személy.');
    db.people = db.people.filter(p => p !== person);
    return json(res, 200, { deleted: true, voice_samples_deleted: true });
  }
  if (parts[3] === 'samples') {
    if (!person) return upstreamError(res, 404, 'Személy nem található.');
    if (parts.length === 4 && m === 'GET') return json(res, 200, person.samples.map(s => ({ ...s, person_id: person.id })));
    if (parts.length === 4 && m === 'POST') {
      let buffer;
      try { buffer = await readBody(req, 16 * 1024 * 1024); } catch { return upstreamError(res, 413, 'Legfeljebb 15 MB-os hangminta küldhető.'); }
      const form = parseMultipart(buffer, req.headers['content-type']) || {};
      if (String(form.ConsentConfirmed) !== 'true' || String(form.ConsentNote || '').trim().length < 3) return upstreamError(res, 400, 'A személy igazolt hozzájárulását és rövid leírását rögzíteni kell.');
      if (!form.Audio || !/\.(wav|mp3|flac|m4a|ogg)$/i.test(form.Audio.filename || '')) return upstreamError(res, 400, 'Hangminta: WAV, MP3, FLAC, M4A vagy OGG szükséges.');
      const e = { id: hex32(), owner_id: user.id, person_id: person.id, filename: path.basename(form.Audio.filename), t0: Date.now() };
      enrollments.set(e.id, e);
      return json(res, 202, { id: e.id, enrollment_id: e.id, status: 'queued', jobs_ahead: 0 });
    }
    const sample = person.samples.find(s => s.sample_id === parts[4]);
    if (parts.length === 6 && parts[5] === 'audio' && m === 'GET') {
      if (!sample) return upstreamError(res, 404, 'Nincs ilyen hangminta.');
      res.setHeader('Cache-Control', 'no-store');
      return send(res, 200, toneWav(Math.min(3, sample.duration_seconds), 262), 'audio/wav');
    }
    if (parts.length === 5 && m === 'DELETE') {
      if (!sample) return upstreamError(res, 404, 'Nincs ilyen hangminta.');
      person.samples = person.samples.filter(s => s !== sample);
      return json(res, 200, { deleted: true });
    }
  }
  return send(res, 404, '');
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const lower = pathname.toLowerCase();
  res.setHeader('X-MeetingNotes-Mock', 'fejlesztoi-teszt-api');
  const originAllowed = corsHeaders(req, res);

  // CORS preflight (ASP.NET UseCors: 204; nem engedélyezett eredetnél CORS-fejlécek nélkül).
  if (req.method === 'OPTIONS' && req.headers['access-control-request-method']) {
    if (originAllowed) {
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      if (req.headers['access-control-request-headers']) res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers']);
    }
    return send(res, 204, '');
  }
  if (lower === '/__mock/reset' && req.method === 'POST') { loadSeed(); sessions.clear(); return json(res, 200, { reset: true }); }
  if (lower === '/') { res.setHeader('Location', '/swagger'); return send(res, 302, ''); }
  if (!lower.startsWith('/api/') && lower !== '/api') return send(res, 404, '');

  const user = currentUser(req);
  // Program.cs: módosító /api kérésnél Origin-ellenőrzés, majd antiforgery.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = String(req.headers.origin || '').replace(/\/+$/, '');
    const sameOrigin = `http://${req.headers.host}`;
    if (origin && origin.toLowerCase() !== sameOrigin.toLowerCase() && !ALLOWED_ORIGINS.some(o => o.toLowerCase() === origin.toLowerCase()))
      return json(res, 403, { error: 'Nem engedélyezett weboldal eredet.' });
    if (!validCsrf(req, user?.id)) return json(res, 400, { error: 'Hiányzó/érvénytelen CSRF-token. Frissítsd az oldalt.' });
  }
  if (lower.startsWith('/api/auth/') || lower === '/api/auth') return handleAuth(req, res, lower, user);
  if (lower === '/api/health/live') return json(res, 200, { status: 'running', service: 'MeetingNotesAPI', utc: nowIso() });

  // ClientKeyMiddleware: minden más /api útvonalhoz bejelentkezés kell.
  if (!user || !user.emailConfirmed) return json(res, 401, { error: 'Bejelentkezés szükséges.' });
  res.setHeader('Cache-Control', 'no-store');
  const parts = pathname.split('/').filter(Boolean); // ['api', 'meetings', id, ...]

  if (parts[1] === 'meetings') return handleMeetings(req, res, parts, user, url);
  if (parts[1] === 'people') return handlePeople(req, res, parts, user);
  if (lower === '/api/health/omegaai' && req.method === 'GET') {
    return json(res, 200, { omegaAiOnline: true, omegaAiStatus: 'running',
      modelAvailability: { whisper: true, pyannote: true, qwen: true, ffmpeg: true }, ready: true,
      note: 'Fájl- és API-ellenőrzés, nem valódi hangfeldolgozási próba.' });
  }
  if (lower === '/api/queue' && req.method === 'GET') return json(res, 200, queueSnapshot());
  return send(res, 404, '');
}

const handler = (req, res) => {
  route(req, res).catch(err => {
    console.error('[mock-api] hiba:', err);
    if (err?.code === 'TOO_LARGE') return json(res, 413, { error: 'A kérés túl nagy.' });
    json(res, 500, { error: 'A fejlesztői teszt-API belső hibája.' });
  });
};
const servers = [];
let listening = 0;
for (const host of HOSTS) {
  const server = http.createServer(handler);
  servers.push(server);
  server.on('error', err => {
    // Pl. IPv6 nélküli gépen a ::1 nem érhető el: ez nem végzetes, ha másik cím működik.
    console.error(`[mock-api] nem sikerült figyelni: ${host}:${PORT} (${err.code})`);
    if (err.code === 'EADDRINUSE') process.exit(1);
  });
  server.listen(PORT, host, () => {
    if (++listening === 1) {
      console.log(`[mock-api] MeetingNotes FEJLESZTŐI TESZT-API (mock) fut: http://localhost:${PORT}  (NEM valódi AI-kimenet)`);
      console.log(`[mock-api] Megengedett frontend-eredetek: ${ALLOWED_ORIGINS.join(', ')}`);
    }
  });
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { servers.forEach(s => s.close()); process.exit(0); });
