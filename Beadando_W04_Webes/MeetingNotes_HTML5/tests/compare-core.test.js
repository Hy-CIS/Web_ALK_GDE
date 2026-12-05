/*
 * W04 egységtesztek a tiszta összehasonlító modulhoz (js/compare-core.js).
 * Futtatás a MeetingNotes_HTML5 mappában:  node --test
 * Külső függőség nincs: a modul a helyben tárolt js/vendor/diff.min.js-t tölti be.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/compare-core.js');

// Segédfüggvény: egy oldal összes szakasza egy tömbben.
const segments = lines => lines.flatMap(line => line.segments);
const typesOf = lines => new Set(segments(lines).map(seg => seg.type));

test('1. kötelező teszt: azonos szövegeknél nincs hamis eltérés', () => {
  const text = 'Első sor\nMásodik sor\nHarmadik sor';
  const r = C.compareTexts(text, text);
  assert.equal(r.identical, true);
  assert.deepEqual([r.stats.addedWords, r.stats.removedWords, r.stats.changedLines], [0, 0, 0]);
  assert.ok(!typesOf(r.a).has('removed') && !typesOf(r.b).has('added'));
  assert.equal(r.a.length, 3);
  assert.equal(C.summarizeStats(r), 'A két szöveg azonos, nincs eltérés.');
});

test('CRLF/LF, sorvégi szóközök és záró üres sorok nem okoznak eltérést', () => {
  const a = 'Jó reggelt!\r\nMa a költségvetésről lesz szó.  \r\n\r\n';
  const b = 'Jó reggelt!\nMa a költségvetésről lesz szó.\n';
  assert.equal(C.compareTexts(a, b).identical, true);
});

test('Unicode NFC: felbontott és egybeírt ékezetes betű azonosnak számít', () => {
  const composed = 'Ő és ű';
  const decomposed = 'Ő és ű';
  assert.equal(C.compareTexts(composed, decomposed).identical, true);
});

test('két üres szöveg azonos', () => {
  const r = C.compareTexts('', '\r\n  \n');
  assert.equal(r.identical, true);
  assert.equal(r.a.length, 0);
});

test('2. kötelező teszt: eltérő szövegeknél a változás szakaszokra bontva jelenik meg', () => {
  const a = 'A határidő november 28.\nKözös sor\nTörölt sor itt';
  const b = 'A határidő december 5.\nKözös sor';
  const r = C.compareTexts(a, b);
  assert.equal(r.identical, false);
  assert.ok(r.stats.addedWords > 0 && r.stats.removedWords > 0 && r.stats.changedLines > 0);
  // Az A oldalon csak same/removed, a B oldalon csak same/added típus lehet.
  assert.deepEqual([...typesOf(r.a)].sort(), ['removed', 'same']);
  assert.deepEqual([...typesOf(r.b)].sort(), ['added', 'same']);
  // Szószintű kiemelés: a közös szavak "same", csak a változott szó jelölt.
  const first = r.a[0].segments;
  assert.equal(first[0].type, 'same');
  assert.match(first[0].text, /^A határidő /);
  assert.ok(first.some(seg => seg.type === 'removed' && seg.text.includes('november')));
  assert.ok(r.b[0].segments.some(seg => seg.type === 'added' && seg.text.includes('december')));
  // A közös sor mindkét oldalon változatlan.
  assert.equal(r.a[1].changed, false);
  assert.equal(r.b[1].changed, false);
  // A pár nélküli sor teljes egészében törölt.
  assert.equal(r.a[2].kind, 'removed');
  assert.equal(r.stats.changedLines, 2);
  assert.match(C.summarizeStats(r), /^\d+ új szó, \d+ törölt szó, 2 módosult sor$/);
});

test('a szakaszokból visszaáll az eredeti (normalizált) szöveg mindkét oldalon', () => {
  const a = 'egy kettő három\nnégy\nöt hat';
  const b = 'egy KETTŐ három\nhét\nnégy\nöt';
  const r = C.compareTexts(a, b);
  const rebuild = lines => lines.map(l => l.segments.map(s => s.text).join('')).join('\n');
  assert.equal(rebuild(r.a), C.normalizeText(a));
  assert.equal(rebuild(r.b), C.normalizeText(b));
});

test('teljesen lecserélt sor: egészében jelölt, nem szavanként szétszabdalt', () => {
  const r = C.compareTexts('Jó reggelt mindenkinek, köszönöm a részvételt.', 'Ma a biztonsági mintákat nézzük át együtt.');
  assert.deepEqual(r.a[0].segments, [{text: 'Jó reggelt mindenkinek, köszönöm a részvételt.', type: 'removed'}]);
  assert.deepEqual(r.b[0].segments, [{text: 'Ma a biztonsági mintákat nézzük át együtt.', type: 'added'}]);
  assert.equal(r.stats.removedWords, 6);
  assert.equal(r.stats.addedWords, 7);
});

test('magyar ékezetes szavak (ő, ű) változatlanul megmaradnak', () => {
  const r = C.compareTexts('Kőműves Gyűrű', 'Kőműves Tűzőgép');
  const textA = segments(r.a).map(s => s.text).join('');
  const textB = segments(r.b).map(s => s.text).join('');
  assert.equal(textA, 'Kőműves Gyűrű');
  assert.equal(textB, 'Kőműves Tűzőgép');
  // Az ékezetes szó egy egységként jelölt, nem esik szét betűkre.
  assert.ok(segments(r.a).some(s => s.type === 'removed' && s.text === 'Gyűrű'));
  assert.ok(segments(r.b).some(s => s.type === 'added' && s.text === 'Tűzőgép'));
  assert.equal(r.stats.addedWords, 1);
  assert.equal(r.stats.removedWords, 1);
});

test('3. kötelező teszt: HTML-nek látszó tartalom egyszerű szövegként marad', () => {
  const payload = '<img src=x onerror=alert(1)>';
  const r = C.compareTexts('Biztonságos sor', payload);
  const joined = segments(r.b).map(s => s.text).join('');
  assert.equal(joined, payload);
  // Minden szakasz csak {text, type}: nincs HTML-mező, nincs escape-elés vagy átalakítás.
  for (const seg of segments(r.a).concat(segments(r.b))) {
    assert.deepEqual(Object.keys(seg).sort(), ['text', 'type']);
    assert.equal(typeof seg.text, 'string');
  }
});

test('nagy átirat: soralapú diff után csak a módosult soron belül fut szódiff', () => {
  const lines = Array.from({length: 20000}, (_, i) => `[${i}] SPEAKER_00: ez a(z) ${i}. mondat a jegyzőkönyvben`);
  const a = lines.join('\n');
  const changed = lines.slice();
  changed[10000] = '[10000] SPEAKER_01: módosított mondat';
  const started = Date.now();
  const r = C.compareTexts(a, changed.join('\n'));
  assert.ok(Date.now() - started < 4000, 'túl lassú összehasonlítás');
  assert.equal(r.stats.changedLines, 1);
  assert.equal(r.a.filter(l => l.changed).length, 1);
  assert.equal(r.a.length, 20000);
});

test('classifyAvailability: átirat', () => {
  const cls = job => C.classifyAvailability(job, 'transcript');
  assert.equal(cls({status: 'completed', has_transcript: true}), 'ready');
  assert.equal(cls({status: 'running', has_transcript: false}), 'processing');
  assert.equal(cls({status: 'queued'}), 'processing');
  assert.equal(cls({status: 'running', has_transcript: true}), 'ready');
  assert.equal(cls({status: 'failed', has_transcript: false}), 'failed');
  assert.equal(cls({status: 'failed', has_transcript: true}), 'ready'); // megszakadt, de az átirat megmaradt
  assert.equal(cls({status: 'canceled', has_transcript: false}), 'canceled');
  assert.equal(cls({status: 'completed', has_transcript: false}), 'missing');
  assert.equal(cls(null), 'missing');
});

test('classifyAvailability: összesítő', () => {
  const cls = job => C.classifyAvailability(job, 'summary');
  assert.equal(cls({status: 'completed', has_summary: true, summary_requested: true}), 'ready');
  assert.equal(cls({status: 'completed', has_summary: false, summary_requested: false}), 'not_requested');
  assert.equal(cls({status: 'running', has_transcript: true, has_summary: false, summary_requested: true}), 'processing');
  assert.equal(cls({status: 'failed', has_summary: false, summary_requested: true}), 'failed');
  assert.equal(cls({status: 'canceled', has_summary: false, summary_requested: true}), 'canceled');
  assert.equal(cls({status: 'completed', has_summary: false, summary_requested: true}), 'missing');
});

test('availabilityMessage magyar szöveget ad minden állapotra', () => {
  for (const state of ['ready', 'processing', 'failed', 'canceled', 'not_requested', 'missing']) {
    const msg = C.availabilityMessage(state, 'transcript');
    assert.equal(typeof msg, 'string');
    assert.ok(msg.length > 5);
  }
  assert.match(C.availabilityMessage('processing', 'summary'), /összesítő/i);
});

test('formatDateTime és meetingLabel (időzónától független esetek)', () => {
  assert.equal(C.formatDateTime('nem dátum'), null);
  assert.equal(C.formatDateTime(''), null);
  assert.equal(C.formatDateTime(null), null);
  assert.equal(C.formatDateTime('Nincs megadva', {naive: 'local'}), null);
  // Naiv helyi idő (started_at, datetime-local): változtatás nélkül, bármely időzónában.
  assert.equal(C.formatDateTime('2026-11-03T09:00', {naive: 'local'}), '2026.11.03 09:00');
  assert.equal(C.formatDateTime('2026-11-03T09:05:59', {naive: 'local'}), '2026.11.03 09:05');
  assert.equal(C.formatDateTime('2026-13-03T09:00', {naive: 'local'}), null);
  // Naiv UTC (a lista "time" mezője, 7 tizedesjegyig) és a Z-s alak ugyanazt az időpontot jelenti.
  assert.equal(C.formatDateTime('2026-11-03T09:41:12.1234567', {naive: 'utc'}), C.formatDateTime('2026-11-03T09:41:12Z'));
  assert.equal(C.formatDateTime('2026-11-03T09:41:12.1234567'), C.formatDateTime('2026-11-03T09:41:12Z')); // alapértelmezés: 'utc'
  assert.equal(C.formatDateTime('2026-11-03T09:41:12.084512+00:00'), C.formatDateTime('2026-11-03T09:41:12Z'));
  assert.match(C.meetingLabel({title: 'Heti egyeztetés', time: '2026-11-03T09:41:12.1234567'}), /^Heti egyeztetés · 2026\.11\.03 \d{2}:41$/);
  assert.equal(C.meetingLabel({title: 'Cím', time: 'rossz'}), 'Cím');
  // HTML-nek látszó cím: a felirat nyers szöveg marad (a választóba new Option() teszi).
  assert.equal(C.meetingLabel({title: 'Biztonsági teszt <img src=x onerror=alert(1)>', time: ''}), 'Biztonsági teszt <img src=x onerror=alert(1)>');
});

test('normalizeText', () => {
  assert.equal(C.normalizeText('a  \r\nb\t\r\n\r\n\n'), 'a\nb');
  assert.equal(C.normalizeText('﻿szöveg'), 'szöveg');
  assert.equal(C.normalizeText(null), '');
});

// --- Időbélyegek és beszélőcímkék kihagyása (ignoreMeta opció) ---

test('stripTranscriptMeta: a valódi OmegaAI sorformátumot és a mock formátumot is kezeli', () => {
  const input = [
    '[00:00:12–00:00:18] SPEAKER_00: Jó napot mindenkinek.',
    '[01:05] Kovács Anna: Igen, elkezdhetjük.',
    '[00:00:01.5 - 00:00:03.2] SPEAKER_02:   Rendben.',
    'SPEAKER_01: Címke időbélyeg nélkül.'
  ].join('\n');
  assert.equal(C.stripTranscriptMeta(input),
    'Jó napot mindenkinek.\nIgen, elkezdhetjük.\nRendben.\nCímke időbélyeg nélkül.');
});

test('stripTranscriptMeta: időbélyeg nélküli, kettőspontos mondat érintetlen marad', () => {
  const text = 'Döntés: a felújítás jövő héten indul.\nMegjegyzés: [nem időbélyeg] marad.';
  assert.equal(C.stripTranscriptMeta(text), text);
});

test('ignoreMeta: csak időbélyegben és beszélőben eltérő átirat azonosnak számít', () => {
  const a = '[00:00:01–00:00:04] SPEAKER_00: A játszótér felújítása tavasszal indul.\n[00:00:05–00:00:09] SPEAKER_01: Rendben.';
  const b = '[00:01:10–00:01:14] SPEAKER_03: A játszótér felújítása tavasszal indul.\n[00:01:15–00:01:20] Kovács Anna: Rendben.';
  assert.equal(C.compareTexts(a, b).identical, false, 'opció nélkül van eltérés');
  const r = C.compareTexts(a, b, {ignoreMeta: true});
  assert.equal(r.identical, true);
  assert.deepEqual([r.stats.addedWords, r.stats.removedWords, r.stats.changedLines], [0, 0, 0]);
});

test('ignoreMeta: a valódi tartalmi eltérés továbbra is látszik', () => {
  const a = '[00:00:01–00:00:04] SPEAKER_00: A határidő március vége.';
  const b = '[00:02:00–00:02:04] SPEAKER_01: A határidő április vége.';
  const r = C.compareTexts(a, b, {ignoreMeta: true});
  assert.equal(r.identical, false);
  assert.ok(segments(r.a).some(seg => seg.type === 'removed' && seg.text.includes('március')));
  assert.ok(segments(r.b).some(seg => seg.type === 'added' && seg.text.includes('április')));
  assert.ok(!segments(r.a).some(seg => seg.text.includes('SPEAKER')), 'a címke nem jelenik meg');
});
