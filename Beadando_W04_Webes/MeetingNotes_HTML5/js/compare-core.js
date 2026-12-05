/*
 * W04: Két megbeszélés összehasonlítása, tiszta (DOM- és hálózatmentes) logika.
 *
 * - Nem nyúl a globális DOM-hoz és nem indít HTTP-kérést: ugyanez a kód fut
 *   a böngészőben (window.OmegaCompare) és a Node-os tesztekben (module.exports).
 * - A szövegkülönbséget a helyben tárolt jsdiff könyvtár számolja (js/vendor/diff.min.js,
 *   BSD-3 licenc), CDN nélkül. A könyvtárat paraméterként kapjuk (függőséginjektálás).
 * - A megjelenítő (renderLines) a hívótól kapott document objektummal dolgozik, és
 *   kizárólag createElement + textContent hívásokat használ: a felhasználói szöveg
 *   soha nem kerül HTML-ként értelmezésre (XSS-védelem).
 */
(function (root, factory) {
  'use strict';
  // Böngészőben a jsdiff a window.Diff objektumon érhető el; Node alatt require-rel töltjük be.
  const diffLib = (root && root.Diff) ||
    (typeof require === 'function' ? require('./vendor/diff.min.js') : null);
  const api = factory(diffLib);
  if (root) root.OmegaCompare = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null, function (Diff) {
  'use strict';

  // Biztonsági korlátok nagy átiratokhoz.
  const LINE_DIFF_TIMEOUT_MS = 4000;   // a soralapú diff legfeljebb ennyi ideig futhat
  const MAX_WORD_DIFF_CHARS = 20000;   // ennél hosszabb sorpárnál nincs szószintű bontás
  // Ha két sornak ennél kisebb hányada közös, a szavankénti "szétszabdalt" jelölés helyett
  // a teljes sort jelöljük (olvashatóbb, ha a sor gyakorlatilag lecserélődött).
  const MIN_WORD_DIFF_SIMILARITY = 0.35;

  /* ---------- Szöveg előkészítése ---------- */

  /**
   * Egységes alakra hozza a szöveget, hogy a technikai eltérések (sorvég, szóköz,
   * Unicode-ábrázolás) ne jelenjenek meg hamis különbségként.
   * - BOM eltávolítása, \r\n és \r -> \n
   * - Unicode NFC (pl. "o + kettős ékezet" és "ő" azonos lesz)
   * - sorvégi szóközök/tabulátorok levágása
   * - a szöveg végi üres sorok elhagyása
   */
  function normalizeText(text) {
    let value = String(text ?? '');
    if (value.charCodeAt(0) === 0xFEFF) value = value.slice(1);
    value = value.replace(/\r\n?/g, '\n');
    if (typeof value.normalize === 'function') value = value.normalize('NFC');
    value = value.split('\n').map(line => line.replace(/[ \t ]+$/, '')).join('\n');
    return value.replace(/\n+$/, '');
  }

  /*
   * Időbélyegek és beszélőcímkék eltávolítása a sorok elejéről (opcionális).
   * A valódi OmegaAI átirat sorformátuma: "[00:00:12–00:00:18] SPEAKER_00: szöveg",
   * ahol a címke átnevezés után személynév is lehet ("Kovács Anna: szöveg").
   * Elfogadott időbélyegek: [mm:ss], [hh:mm:ss], tizedes másodperccel és tartománnyal is.
   * A címkét csak időbélyeg után vágjuk le (legfeljebb 60 karakter a ":"-ig), így egy
   * időbélyeg nélküli, kettősponttal kezdődő mondat ("Döntés: ...") érintetlen marad.
   * Időbélyeg nélkül csak a gépi "SPEAKER_00:" alakú címke kerül le.
   */
  const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?`;
  const META_WITH_TIME_RE = new RegExp(String.raw`^[ \t]*\[` + TIME + String.raw`(?:\s*[-–—]\s*` + TIME + String.raw`)?\][ \t]*(?:[^:\n\[\]]{1,60}?:[ \t]+)?`, 'gm');
  const SPEAKER_ONLY_RE = /^[ \t]*SPEAKER_\d+[ \t]*:[ \t]*/gm;

  function stripTranscriptMeta(text) {
    return String(text ?? '').replace(META_WITH_TIME_RE, '').replace(SPEAKER_ONLY_RE, '');
  }

  /** Megszámolja a "valódi" szavakat (legalább egy betűt vagy számjegyet tartalmazó darabokat). */
  function countWords(text) {
    return String(text ?? '').split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
  }

  /** A jsdiff sorblokkját (pl. "a\nb\n") sorok tömbjére bontja. */
  function splitBlock(value) {
    const body = value.endsWith('\n') ? value.slice(0, -1) : value;
    return body.split('\n');
  }

  /* ---------- Összehasonlítás ---------- */

  function sameLine(text, no) {
    return {no, kind: 'same', changed: false, segments: text ? [{text, type: 'same'}] : []};
  }

  /**
   * Egy módosult sorpárt szószinten hasonlít össze (csak ezen a két soron belül,
   * így a költség a sor hosszától függ, nem a teljes átirattól).
   */
  function compareLinePair(oldLine, newLine, noA, noB, stats) {
    // A sor egészének jelölése (törölt az A, új a B oldalon).
    const wholeLines = () => {
      stats.removedWords += countWords(oldLine);
      stats.addedWords += countWords(newLine);
      return [
        {no: noA, kind: 'modified', changed: true, segments: oldLine ? [{text: oldLine, type: 'removed'}] : []},
        {no: noB, kind: 'modified', changed: true, segments: newLine ? [{text: newLine, type: 'added'}] : []}
      ];
    };
    // Extrém hosszú sor: biztonsági okból nem bontjuk szavakra.
    if (oldLine.length + newLine.length > MAX_WORD_DIFF_CHARS) return wholeLines();

    const parts = Diff.diffWordsWithSpace(oldLine, newLine);
    // Hasonlóság: a közös (nem szóköz) karakterek aránya a hosszabb sorhoz képest.
    const visible = text => text.replace(/\s+/g, '').length;
    const common = parts.filter(p => !p.added && !p.removed).reduce((sum, p) => sum + visible(p.value), 0);
    const longest = Math.max(visible(oldLine), visible(newLine));
    if (longest > 0 && common / longest < MIN_WORD_DIFF_SIMILARITY) return wholeLines();

    const left = [], right = [];
    for (const part of parts) {
      if (part.added) {
        right.push({text: part.value, type: 'added'});
        stats.addedWords += countWords(part.value);
      } else if (part.removed) {
        left.push({text: part.value, type: 'removed'});
        stats.removedWords += countWords(part.value);
      } else {
        left.push({text: part.value, type: 'same'});
        right.push({text: part.value, type: 'same'});
      }
    }
    return [
      {no: noA, kind: 'modified', changed: true, segments: mergeSegments(left)},
      {no: noB, kind: 'modified', changed: true, segments: mergeSegments(right)}
    ];
  }

  /** Az egymás után következő, azonos típusú szakaszokat összevonja (kevesebb DOM-elem). */
  function mergeSegments(segments) {
    const out = [];
    for (const seg of segments) {
      if (!seg.text) continue;
      const last = out[out.length - 1];
      if (last && last.type === seg.type) last.text += seg.text;
      else out.push({text: seg.text, type: seg.type});
    }
    return out;
  }

  /**
   * Két szöveg összehasonlítása.
   * 1. lépés: soralapú diff a teljes szövegen (gyors, nagy átiratnál is).
   * 2. lépés: csak a módosult sorpárokon belül szószintű diff.
   *
   * Visszatérési érték (egyszerű adatszerkezet, nincs benne HTML):
   * {
   *   identical: boolean,
   *   degraded: boolean,           // true, ha időtúllépés miatt csak durva összevetés készült
   *   stats: {addedWords, removedWords, changedLines},   // azonos szövegnél mind 0
   *   a: [{no, kind, changed, segments:[{text, type:'same'|'removed'}]}],
   *   b: [{no, kind, changed, segments:[{text, type:'same'|'added'}]}]
   * }
   * options.ignoreMeta: true esetén az időbélyegek és beszélőcímkék nem számítanak eltérésnek
   * (lásd stripTranscriptMeta). Alapértelmezésben ki van kapcsolva.
   */
  function compareTexts(textA, textB, options = {}) {
    if (!Diff || typeof Diff.diffLines !== 'function') {
      throw new Error('A diff könyvtár (jsdiff) nem töltődött be.');
    }
    const prepare = text => normalizeText(options.ignoreMeta ? stripTranscriptMeta(text) : text);
    const normA = prepare(textA);
    const normB = prepare(textB);
    const stats = {addedWords: 0, removedWords: 0, changedLines: 0};
    const result = {identical: false, degraded: false, stats, a: [], b: []};

    // Azonos szöveg: nincs diff-futtatás, garantáltan nincs hamis eltérés.
    if (normA === normB) {
      result.identical = true;
      if (normA) {
        result.a = normA.split('\n').map((line, i) => sameLine(line, i + 1));
        result.b = normB.split('\n').map((line, i) => sameLine(line, i + 1));
      }
      return result;
    }

    // A záró \n miatt az utolsó sor is "teljes sor" lesz, így nem okoz hamis eltérést.
    const withEol = value => (value ? value + '\n' : '');
    let parts = Diff.diffLines(withEol(normA), withEol(normB), {timeout: LINE_DIFF_TIMEOUT_MS});
    if (!parts) {
      // Időtúllépés: a teljes szöveget egy módosult blokként kezeljük.
      result.degraded = true;
      parts = [{removed: true, value: withEol(normA)}, {added: true, value: withEol(normB)}]
        .filter(part => part.value);
    }

    let noA = 0, noB = 0;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part.added && !part.removed) {
        for (const line of splitBlock(part.value)) {
          result.a.push(sameLine(line, ++noA));
          result.b.push(sameLine(line, ++noB));
        }
        continue;
      }
      // Egy módosult blokk: törölt sorok, majd (ha közvetlenül követi) hozzáadott sorok.
      let removedLines = [], addedLines = [];
      if (part.removed) {
        removedLines = splitBlock(part.value);
        if (parts[i + 1]?.added) addedLines = splitBlock(parts[++i].value);
      } else {
        addedLines = splitBlock(part.value);
      }
      const pairs = Math.min(removedLines.length, addedLines.length);
      stats.changedLines += Math.max(removedLines.length, addedLines.length);
      for (let k = 0; k < pairs; k++) {
        const [left, right] = compareLinePair(removedLines[k], addedLines[k], ++noA, ++noB, stats);
        result.a.push(left);
        result.b.push(right);
      }
      // Pár nélküli sorok: teljes egészében törölt vagy új sor.
      for (const line of removedLines.slice(pairs)) {
        stats.removedWords += countWords(line);
        result.a.push({no: ++noA, kind: 'removed', changed: true, segments: line ? [{text: line, type: 'removed'}] : []});
      }
      for (const line of addedLines.slice(pairs)) {
        stats.addedWords += countWords(line);
        result.b.push({no: ++noB, kind: 'added', changed: true, segments: line ? [{text: line, type: 'added'}] : []});
      }
    }
    return result;
  }

  /* ---------- Elérhetőség (státusz alapján) ---------- */

  /**
   * A GET /api/meetings/{id} státusz-JSON alapján eldönti, hogy az átirat vagy az
   * összesítő lekérhető-e. Így a /transcript és /summary 404-es válaszát nem kell
   * találgatni (a 404 jelentheti azt is, hogy "még nincs kész").
   * @param {object} job  státusz-JSON (status, has_transcript, has_summary, summary_requested)
   * @param {'transcript'|'summary'} kind
   * @returns {'ready'|'processing'|'failed'|'canceled'|'not_requested'|'missing'}
   */
  function classifyAvailability(job, kind) {
    if (!job || typeof job !== 'object') return 'missing';
    const isSummary = kind === 'summary';
    // Ha az eredmény létezik, akkor megjeleníthető (megszakadt munkánál is megmaradhat az átirat).
    if (isSummary ? job.has_summary === true : job.has_transcript === true) return 'ready';
    if (isSummary && job.summary_requested === false) return 'not_requested';
    switch (job.status) {
      case 'queued':
      case 'running': return 'processing';
      case 'failed': return 'failed';
      case 'canceled': return 'canceled';
      default: return 'missing';     // pl. "completed", de nincs eredmény
    }
  }

  /** Felhasználóbarát magyar üzenet az elérhetőségi állapothoz. */
  function availabilityMessage(availability, kind) {
    const what = kind === 'summary' ? 'Az összesítő' : 'Az átirat';
    switch (availability) {
      case 'ready': return `${what} elérhető.`;
      case 'processing': return `${what} még feldolgozás alatt áll. Próbáld újra néhány perc múlva.`;
      case 'failed': return `A feldolgozás hibával leállt, ezért ${what.toLowerCase()} nem érhető el.`;
      case 'canceled': return `A feldolgozást megszakították, ezért ${what.toLowerCase()} nem érhető el.`;
      case 'not_requested': return 'Ehhez a megbeszéléshez nem kértek összesítőt a feltöltéskor.';
      default: return `${what} nem található ehhez a megbeszéléshez.`;
    }
  }

  /* ---------- Formázás ---------- */

  // Időzóna-jelölés nélküli ISO dátum-idő: "2026-11-03T09:00", "2026-11-03T09:41:12.1234567".
  const NAIVE_ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
  const pad2 = n => String(n).padStart(2, '0');

  /**
   * Dátum formázása "ÉÉÉÉ.HH.NN ÓÓ:PP" alakra. Érvénytelen vagy szabad szöveges érték esetén null.
   *
   * Az időzóna nélküli ("naiv") értéket a forrása szerint kell értelmezni, ezt adja meg az
   * options.naive:
   *  - 'utc'   (alapértelmezés): a GET /api/meetings lista "time" mezője. A MeetingNotesAPI
   *            DateTime.UtcNow értéket ment (CreatedAtUtc), az EF Core SQLite szövegként tárolja,
   *            visszaolvasva Kind=Unspecified, így a JSON-ban eltolás nélkül érkezik. Az érték
   *            UTC, ezért 'Z'-t fűzünk hozzá, és a böngésző helyi idejére váltjuk.
   *  - 'local': a státusz "started_at" mezője. Ezt a kliens datetime-local mezője adja (a
   *            felhasználó helyi faliórája szerinti idő), ezért változtatás nélkül, eltolás nélkül
   *            jelenítjük meg (nem hozunk létre belőle Date objektumot).
   * Az időzónát tartalmazó érték ("Z" vagy "+00:00", pl. created_at_utc) mindig helyi időre vált.
   */
  function formatDateTime(value, options = {}) {
    if (value === null || value === undefined || value === '') return null;
    const text = String(value).trim();
    const naive = NAIVE_ISO.exec(text);
    if (naive && options.naive === 'local') {
      const [, y, mo, d, h, mi] = naive.map(Number);
      // Csak a formai ellenőrzés: a faliórát nem számoljuk át.
      if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
      return `${y}.${pad2(mo)}.${pad2(d)} ${pad2(h)}:${pad2(mi)}`;
    }
    // Csak teljes ISO dátum-idő fogadható el (a Date más, szabad formátumokat is "megértene").
    if (!naive && !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return null;
    const d = new Date(naive ? `${text.replace(' ', 'T')}Z` : text);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  /** Megbeszélés felirata a választólistához: "Cím · 2026.11.03 10:41". */
  function meetingLabel(meeting) {
    const title = String(meeting?.title || meeting?.id || 'Névtelen megbeszélés').trim().slice(0, 150);
    const date = formatDateTime(meeting?.time, {naive: 'utc'}); // a lista ideje UTC (CreatedAtUtc)
    return date ? `${title} · ${date}` : title;
  }

  /** Összesítő mondat a compareTexts() eredményéből. */
  function summarizeStats(result) {
    if (!result || result.identical) return 'A két szöveg azonos, nincs eltérés.';
    const {addedWords, removedWords, changedLines} = result.stats;
    return `${addedWords} új szó, ${removedWords} törölt szó, ${changedLines} módosult sor`;
  }

  /* ---------- Biztonságos megjelenítés ---------- */

  // Szakasztípus -> HTML-elem: szemantikus jelölés a törölt és az új szövegre.
  const SEGMENT_TAGS = Object.freeze({same: 'span', removed: 'del', added: 'ins'});

  /**
   * Egy oldal (A vagy B) sorait DOM-elemekké alakítja.
   * Csak createElement és textContent: a szöveg sosem lesz HTML (nincs innerHTML).
   * A törölt szakasz <del>, az új <ins> elembe kerül, így a képernyőolvasó és a vágólapra
   * másolt szöveg szerkezete is jelzi a változást, nem csak a szín (a stílus a site.css-ben).
   * @param {Document} doc       a hívó document objektuma (tesztben is megadható)
   * @param {Array} lines        compareTexts(...).a vagy .b
   * @param {{onlyChanged?: boolean}} options
   * @returns {HTMLOListElement}
   */
  function renderLines(doc, lines, options = {}) {
    const list = doc.createElement('ol');
    list.className = 'cmp-lines';
    let skipped = 0;
    const flushSkipped = () => {
      if (!skipped) return;
      const gap = doc.createElement('li');
      gap.className = 'cmp-gap';
      gap.textContent = `… ${skipped} azonos sor elrejtve`;
      list.append(gap);
      skipped = 0;
    };
    for (const line of lines) {
      if (options.onlyChanged && !line.changed) { skipped++; continue; }
      flushSkipped();
      const item = doc.createElement('li');
      item.className = `cmp-line is-${line.kind}`;
      const number = doc.createElement('span');
      number.className = 'cmp-ln';
      number.textContent = String(line.no);
      number.setAttribute('aria-hidden', 'true');
      const text = doc.createElement('span');
      text.className = 'cmp-text';
      for (const seg of line.segments) {
        const tag = SEGMENT_TAGS[seg.type] || 'span';
        const el = doc.createElement(tag);
        el.className = `cmp-seg cmp-${seg.type}`;
        el.textContent = seg.text;
        text.append(el);
      }
      item.append(number, text);
      list.append(item);
    }
    flushSkipped();
    return list;
  }

  return Object.freeze({
    normalizeText, stripTranscriptMeta, countWords, compareTexts, classifyAvailability, availabilityMessage,
    formatDateTime, meetingLabel, summarizeStats, renderLines
  });
});
