/*
 * A tests/compare.test.html böngészős ellenőrzései.
 * Ugyanazokat az alapeseteket futtatja, mint a Node-os teszt, és ellenőrzi,
 * hogy a renderLines() HTML-nek látszó szöveget is csak szövegként jelenít meg.
 */
(() => {
  'use strict';
  // Ha bármelyik tartalom kódként futna, ez a csapda rögzítené (és nem jelenne meg ablak).
  const alerts = [];
  window.alert = message => { alerts.push(String(message)); };

  const results = [];
  function check(name, fn) {
    try {
      const detail = fn();
      results.push({name, ok: true, detail: detail || ''});
    } catch (err) {
      results.push({name, ok: false, detail: err && err.message ? err.message : String(err)});
    }
  }
  function assert(condition, message) { if (!condition) throw new Error(message || 'Feltétel nem teljesült'); }
  const C = window.OmegaCompare;
  const segs = lines => lines.flatMap(line => line.segments);

  check('A modulok betöltődtek (window.Diff, window.OmegaCompare)', () => {
    assert(window.Diff && typeof window.Diff.diffLines === 'function', 'hiányzik a jsdiff');
    assert(C && Object.isFrozen(C), 'hiányzik az OmegaCompare');
  });

  check('1. Azonos szövegeknél nincs hamis eltérés', () => {
    const r = C.compareTexts('Első sor\nMásodik sor', 'Első sor\nMásodik sor');
    assert(r.identical === true, 'identical != true');
    assert(!segs(r.a).some(s => s.type !== 'same') && !segs(r.b).some(s => s.type !== 'same'), 'van jelölt szakasz');
  });

  check('CRLF/LF és sorvégi szóközök: azonos', () => {
    assert(C.compareTexts('a  \r\nb\r\n\r\n', 'a\nb').identical === true);
  });

  check('2. Eltérő szövegeknél a változás kiemelt', () => {
    const r = C.compareTexts('A határidő november 28.\nKözös', 'A határidő december 5.\nKözös');
    assert(!r.identical, 'azonosnak jelölte');
    assert(r.stats.addedWords > 0 && r.stats.removedWords > 0 && r.stats.changedLines === 1, JSON.stringify(r.stats));
    assert(segs(r.a).some(s => s.type === 'removed' && s.text.includes('november')), 'nincs törölt szakasz');
    assert(segs(r.b).some(s => s.type === 'added' && s.text.includes('december')), 'nincs új szakasz');
    return C.summarizeStats(r);
  });

  check('Magyar ékezetek (ő, ű) megmaradnak', () => {
    const r = C.compareTexts('Kőműves Gyűrű', 'Kőműves Tűzőgép');
    assert(segs(r.a).map(s => s.text).join('') === 'Kőműves Gyűrű');
    assert(segs(r.b).some(s => s.type === 'added' && s.text === 'Tűzőgép'));
  });

  check('classifyAvailability esetek', () => {
    const t = j => C.classifyAvailability(j, 'transcript');
    const s = j => C.classifyAvailability(j, 'summary');
    assert(t({status: 'completed', has_transcript: true}) === 'ready', 'completed');
    assert(t({status: 'running', has_transcript: false}) === 'processing', 'running');
    assert(t({status: 'running', has_transcript: true}) === 'ready', 'running + átirat');
    assert(t({status: 'failed'}) === 'failed', 'failed');
    assert(t({status: 'canceled'}) === 'canceled', 'canceled');
    assert(s({status: 'completed', has_summary: false, summary_requested: false}) === 'not_requested', 'not_requested');
  });

  check('3. HTML-nek látszó tartalom: csak szövegcsomópontok és span/del/ins elemek', () => {
    const payloadA = '<script>alert(1)</script>';
    const payloadB = '<img src=x onerror=alert(1)>';
    const r = C.compareTexts(payloadA, payloadB);
    const sandbox = document.getElementById('sandbox');
    const listA = C.renderLines(document, r.a);
    const listB = C.renderLines(document, r.b);
    sandbox.append(listA, listB);
    for (const list of [listA, listB]) {
      for (const el of list.querySelectorAll('*')) {
        assert(['LI', 'SPAN', 'DEL', 'INS'].includes(el.tagName), 'nem várt elem: ' + el.tagName);
      }
      // A szakaszelemek gyermekei kizárólag szövegcsomópontok.
      for (const seg of list.querySelectorAll('.cmp-seg')) {
        for (const child of seg.childNodes) assert(child.nodeType === Node.TEXT_NODE, 'nem szövegcsomópont');
      }
    }
    assert(!sandbox.querySelector('script, img'), 'script vagy img elem jött létre');
    assert(listA.querySelector('.cmp-text').textContent === payloadA, 'A oldal szövege módosult');
    assert(listB.querySelector('.cmp-text').textContent === payloadB, 'B oldal szövege módosult');
    return 'A szöveg betű szerint megjelent, elemként nem értelmeződött.';
  });

  check('Akadálymentes jelölés: törölt szakasz <del>, új szakasz <ins> elemben', () => {
    const r = C.compareTexts('A határidő november 28.', 'A határidő december 5.');
    const listA = C.renderLines(document, r.a), listB = C.renderLines(document, r.b);
    assert(listA.querySelector('del.cmp-removed') && !listA.querySelector('.cmp-removed:not(del)'), 'a törölt szakasz nem <del>');
    assert(listB.querySelector('ins.cmp-added') && !listB.querySelector('.cmp-added:not(ins)'), 'az új szakasz nem <ins>');
    return '<del>: ' + listA.querySelector('del').textContent.trim() + ', <ins>: ' + listB.querySelector('ins').textContent.trim();
  });

  check('Időpont: a started_at helyi idő eltolás nélkül, a lista ideje UTC-ből helyi időre', () => {
    assert(C.formatDateTime('2026-11-03T09:00', {naive: 'local'}) === '2026.11.03 09:00', 'started_at eltolódott');
    const utc = C.formatDateTime('2026-11-03T09:41:12.1234567', {naive: 'utc'});
    const expected = C.formatDateTime('2026-11-03T09:41:12Z');
    assert(utc === expected, utc + ' != ' + expected);
    assert(C.formatDateTime('Nincs megadva', {naive: 'local'}) === null, 'szabad szöveg');
    return 'lista: 2026-11-03T09:41:12.1234567 (UTC) -> ' + utc + ' (a böngésző időzónájában)';
  });

  check('renderLines "Csak eltérések" módban elrejti az azonos sorokat', () => {
    const r = C.compareTexts('a\nb\nc\nd', 'a\nb\nX\nd');
    const list = C.renderLines(document, r.a, {onlyChanged: true});
    assert(list.querySelectorAll('.cmp-line').length === 1, 'nem egy sor maradt');
    assert(list.querySelectorAll('.cmp-gap').length === 2, 'hiányzó kihagyásjelző');
  });

  // Az img onerror eseménye aszinkron: kis várakozás után ellenőrizzük, hogy nem futott kód.
  setTimeout(() => {
    check('Nem futott alert() (nincs kódvégrehajtás)', () => {
      assert(alerts.length === 0, 'alert hívás történt: ' + alerts.join(', '));
    });
    const list = document.getElementById('results');
    for (const result of results) {
      const item = document.createElement('li');
      item.className = result.ok ? 'pass' : 'fail';
      item.textContent = (result.ok ? 'OK  ' : 'HIBA  ') + result.name;
      if (result.detail) {
        const detail = document.createElement('span');
        detail.className = 'detail';
        detail.textContent = result.detail;
        item.append(detail);
      }
      list.append(item);
    }
    const failed = results.filter(r => !r.ok).length;
    const summary = document.getElementById('summary');
    summary.className = failed ? 'bad' : 'ok';
    summary.textContent = failed
      ? `${failed} / ${results.length} teszt sikertelen.`
      : `Mind a ${results.length} teszt sikeres.`;
    document.title = (failed ? 'HIBA' : 'OK') + ' · W04 böngészős teszt';
  }, 400);
})();
