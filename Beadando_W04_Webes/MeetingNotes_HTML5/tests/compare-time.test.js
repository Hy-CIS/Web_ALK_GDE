/*
 * W04 időzóna-tesztek a formatDateTime() függvényhez, Europe/Budapest időzónában.
 *
 * A process.env.TZ-t a Date első használata ELŐTT állítjuk be, ezért a sima `node --test`
 * futtatás (a MeetingNotes_HTML5 mappában) is budapesti időzónában ellenőriz, külön
 * környezeti változó nélkül. Egy további teszt gyermekfolyamatban (America/New_York) azt
 * ellenőrzi, hogy a started_at helyi időpont más időzónában sem tolódik el.
 *
 * Adatszerződés (lásd README_W04.md, 9. fejezet):
 *  - GET /api/meetings "time": a .NET CreatedAtUtc, időzóna-jelölés nélkül, de UTC
 *    (pl. "2026-11-03T09:41:12.1234567") -> helyi időre váltjuk;
 *  - státusz "created_at_utc": Python isoformat, "+00:00" eltolással -> helyi időre váltjuk;
 *  - státusz "started_at": a kliens datetime-local mezője, helyi falióra (pl. "2026-11-03T09:00")
 *    -> változtatás nélkül jelenik meg.
 */
'use strict';
process.env.TZ = 'Europe/Budapest';

const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const C = require('../js/compare-core.js');

test('a tesztfolyamat valóban Europe/Budapest időzónában fut', () => {
  assert.equal(new Date('2026-11-03T12:00:00Z').getHours(), 13);  // téli idő: UTC+1
  assert.equal(new Date('2026-07-03T12:00:00Z').getHours(), 14);  // nyári idő: UTC+2
});

test('lista "time" (naiv UTC, 7 tizedesjegy): helyi időre vált (télen +1 óra)', () => {
  assert.equal(C.formatDateTime('2026-11-03T09:41:12.1234567', {naive: 'utc'}), '2026.11.03 10:41');
  assert.equal(C.meetingLabel({title: 'Projektindító megbeszélés', time: '2026-11-03T09:41:12.1234567'}),
    'Projektindító megbeszélés · 2026.11.03 10:41');
  // Nyári időszámítás: +2 óra; napváltás éjfél körül.
  assert.equal(C.formatDateTime('2026-07-01T22:30:00.0000000', {naive: 'utc'}), '2026.07.02 00:30');
});

test('started_at (naiv helyi idő, datetime-local): változatlanul, eltolás nélkül', () => {
  assert.equal(C.formatDateTime('2026-11-03T09:00', {naive: 'local'}), '2026.11.03 09:00');
  assert.equal(C.formatDateTime('2026-07-01T23:30', {naive: 'local'}), '2026.07.01 23:30');
  // Ugyanez az érték UTC-ként értelmezve eltolódna: pontosan ezt a hibát kerüljük el.
  assert.notEqual(C.formatDateTime('2026-11-03T09:00', {naive: 'utc'}), '2026.11.03 09:00');
});

test('created_at_utc (+00:00) és Z-s érték: helyi időre vált', () => {
  assert.equal(C.formatDateTime('2026-11-03T09:41:12.084512+00:00'), '2026.11.03 10:41');
  assert.equal(C.formatDateTime('2026-11-03T09:41:12Z', {naive: 'local'}), '2026.11.03 10:41'); // a naive opció itt nem számít
});

test('szabad szöveges started_at ("Nincs megadva") és érvénytelen érték: null', () => {
  assert.equal(C.formatDateTime('Nincs megadva', {naive: 'local'}), null);
  assert.equal(C.formatDateTime('holnap 9-kor', {naive: 'local'}), null);
  assert.equal(C.formatDateTime('2026-11-03', {naive: 'utc'}), null);
});

test('más időzónában (America/New_York) a started_at akkor sem tolódik el', () => {
  const core = path.join(__dirname, '..', 'js', 'compare-core.js');
  const script = `const C = require(${JSON.stringify(core)});
    process.stdout.write(JSON.stringify([
      C.formatDateTime('2026-11-03T09:00', {naive: 'local'}),
      C.formatDateTime('2026-11-03T14:41:12.1234567', {naive: 'utc'})
    ]));`;
  const run = spawnSync(process.execPath, ['-e', script], {env: {...process.env, TZ: 'America/New_York'}, encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  // New York télen UTC-5: a started_at marad 09:00, a lista UTC 14:41 értéke 09:41 lesz.
  assert.deepEqual(JSON.parse(run.stdout), ['2026.11.03 09:00', '2026.11.03 09:41']);
});
