'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');

/* ================= storage ================= */

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('nihongo.' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('nihongo.' + k, JSON.stringify(v)); },
};
const settings = Object.assign({ key: '', model: '', voice: '', rate: 0.9, autoplay: true }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
const stats = store.get('stats', {});
const best = store.get('best', {});

function record(key, ok) {
  const s = stats[key] || (stats[key] = { ok: 0, ko: 0 });
  ok ? s.ok++ : s.ko++;
  s.t = Date.now();
  store.set('stats', stats);
}
const isDue = s => s && s.ko * 2 > s.ok;

/* ================= text ================= */

const TOK = /\{([^|{}]+)\|([^{}]+)\}/g;
const KANJI = /[\u3400-\u9fff々]/;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => s.replace(/ +/g, '');
const plain = s => clean(s).replace(TOK, '$1');
const kana = s => clean(s).replace(TOK, '$2');

function parse(s) {
  const segs = [];
  let last = 0;
  for (const m of s.matchAll(TOK)) {
    if (m.index > last) segs.push({ t: s.slice(last, m.index) });
    segs.push({ k: m[1], r: m[2] });
    last = m.index + m[0].length;
  }
  if (last < s.length) segs.push({ t: s.slice(last) });
  return segs;
}
function segsHtml(segs, target = -1, reveal = false) {
  return segs.map((g, i) => {
    if (g.t != null) return esc(g.t);
    if (i === target) return reveal
      ? `<ruby class="target on">${esc(g.k)}<rt>${esc(g.r)}</rt></ruby>`
      : `<span class="target">${esc(g.k)}</span>`;
    return `<ruby>${esc(g.k)}<rt>${esc(g.r)}</rt></ruby>`;
  }).join('');
}
// Japonais (les espaces séparateurs sont retirés)
const rb = s => segsHtml(parse(clean(s)));
// Texte mixte français/japonais, avec <b> et <s> autorisés
const rich = s => s.split(/(<\/?[bs]>)/).map(p => (/^<\/?[bs]>$/.test(p) ? p : segsHtml(parse(p)))).join('');
const stripTags = s => s.replace(/<[^>]+>/g, '');
const attr = s => esc(s);

// Vocabulaire = mots introduits dans les étapes ; les mini-questions alimentent aussi les exercices
for (const u of UNITS) {
  const steps = u.steps || [];
  const seen = new Set();
  u.vocab = [...steps.flatMap(s => s.words || []), ...(u.vocab || [])]
    .filter(([w]) => !seen.has(plain(w)) && seen.add(plain(w)));
  u.fill = [...(u.fill || []), ...steps.filter(s => s.check).map(s => s.check)];
}

/* ================= utils ================= */

const rand = n => Math.floor(Math.random() * n);
const pick = a => a[rand(a.length)];
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const uniq = a => [...new Set(a)];

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.3-2.5 3.9"/><path d="M12 17.2h.01"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>',
};
const playIcons = () => `<span class="i-play">${ICON.play}</span><span class="i-pause">${ICON.pause}</span>`;
const playBtn = () => `<span class="play" aria-hidden="true">${playIcons()}</span>`;

/* ================= speech ================= */

let voices = [];
function loadVoices() {
  if (!window.speechSynthesis) return;
  voices = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
}
if (window.speechSynthesis) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}
function pickVoice() {
  return voices.find(v => v.name === settings.voice)
    || voices.find(v => /premium|enhanced|améliorée|natural/i.test(v.name))
    || voices.find(v => /kyoko|o-ren|google/i.test(v.name))
    || voices[0];
}
// La voix lit les kanji : ils l'aident à découper la phrase, donc l'intonation reste naturelle.
// Exception : les kanji qu'elle risque de mal lire, pour lesquels on envoie la lecture annotée.
// Une erreur entendue ? Ajouter le mot ici.
const SPEAK_KANA = new Set([
  '何',          // なに / なん
  '辛',          // から / つら
  '家',          // いえ / うち
  '辺',          // へん / あたり
  '方',          // かた / ほう
  '今日',        // きょう / こんにち
  '明日',        // あした / あす
  '昨日',        // きのう / さくじつ
  '一日',        // いちにち / ついたち
  '一人', '二人', '大人', '上手', '下手',
]);
const speakAsKana = k => SPEAK_KANA.has(k) || /\d/.test(k);   // 20歳 → はたち

function speechText(s) {
  let out = '';
  let afterKana = false;
  for (const g of parse(clean(stripTags(s)))) {
    if (g.k) {
      afterKana = speakAsKana(g.k);
      out += afterKana ? g.r : g.k;
      continue;
    }
    // Après un mot passé en kana, la voix ne voit plus la particule : on l'écrit comme elle se prononce.
    let t = g.t;
    if (afterKana && /^[はへ]/.test(t)) t = (t[0] === 'は' ? 'わ' : 'え') + t.slice(1);
    out += t;
    afterKana = false;
  }
  return out.replace(/[〜～＿]/g, '');
}

let speakingEl = null;
let speakId = 0;
function setSpeaking(el) {
  if (speakingEl) speakingEl.classList.remove('speaking');
  speakingEl = el || null;
  if (speakingEl) speakingEl.classList.add('speaking');
}
function stopSpeaking() {
  speakId++;
  if (window.speechSynthesis) speechSynthesis.cancel();
  setSpeaking(null);
}

// el : l'élément dont le bouton passe en « pause » pendant la lecture
function speak(s, rate, el) {
  if (!window.speechSynthesis || !s) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(speechText(s));
  u.lang = 'ja-JP';
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = rate || settings.rate;
  const id = ++speakId;
  u.onend = u.onerror = () => { if (id === speakId) setSpeaking(null); };
  setSpeaking(el);
  speechSynthesis.speak(u);
}

/* ================= global events ================= */

let keyHandler = null;
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select, dialog')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  keyHandler && keyHandler(e);
});

const touch = matchMedia('(hover: none)').matches;
document.addEventListener('click', e => {
  if (touch) {
    const r = e.target.closest('ruby');
    if (r && !r.closest('.opt, .tile')) { r.classList.toggle('on'); }
  }
  const say = e.target.closest('[data-say]');
  if (say) {
    if (say.classList.contains('speaking')) stopSpeaking();
    else speak(say.dataset.say, null, say);
  }
  if (e.target.closest('[data-settings]')) openSettings();
});

/* ================= routing ================= */

const unitById = id => UNITS.find(u => u.id === id);

function route() {
  keyHandler = null;
  app.classList.remove("wide");
  stopSpeaking();
  const [, view, id, tab] = location.hash.split('/');
  if (view === 'u' && unitById(id)) unitView(unitById(id), tab || 'lecon');
  else if (view === 'revision') reviewView();
  else homeView();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

const topBar = (left, title = '') => `
  <header class="top">
    ${left}
    <div class="grow">${title}</div>
    <button class="icon" data-settings aria-label="Réglages">${ICON.gear}</button>
  </header>`;
const backBtn = `<a class="icon" href="#/" aria-label="Retour">${ICON.back}</a>`;

/* ================= home ================= */

function homeView() {
  const row = u => {
    const b = best[u.id];
    const score = b ? `<span class="u-score ${b[0] === b[1] ? 'full' : ''}">${b[0]}/${b[1]}</span>` : '';
    return `<li><a href="#/u/${u.id}"><span class="u-jp">${rb(u.jp)}</span><span class="u-fr">${esc(u.title)}</span>${score}</a></li>`;
  };
  const due = Object.entries(stats).filter(([k, s]) => k.startsWith('t:') && isDue(s)).length;
  app.innerHTML = `
    ${topBar('<a class="brand" href="#/">日本語</a>')}
    <main class="home">
      <a class="review" href="#/revision">
        <span class="jp">${rb('{漢字|かんじ}の{読|よ}み')}</span>
        <span class="count">${due ? `<b>${due}</b> à revoir` : 'Révision'}</span>
      </a>
      <section>
        <h2>Leçons</h2>
        <ul class="units">${UNITS.filter(u => u.kind === 'lesson').map(row).join('')}</ul>
      </section>
      <section>
        <h2>Grammaire</h2>
        <ul class="units">${UNITS.filter(u => u.kind === 'grammar').map(row).join('')}</ul>
      </section>
    </main>`;
}

/* ================= unit ================= */

const TABS = [['lecon', 'Leçon'], ['exercices', 'Exercices'], ['conversation', 'Conversation']];

function unitView(u, tab) {
  app.classList.toggle('wide', tab === 'lecon');
  app.innerHTML = `
    ${topBar(backBtn, `<span class="crumb">${esc(u.title)}</span>`)}
    <nav class="tabs">${TABS.map(([k, l]) => `<a href="#/u/${u.id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}<span class="counter" id="counter"></span></nav>
    <main class="pane" id="pane"></main>`;
  const pane = $('#pane');
  if (tab === 'exercices') runExercises(pane, buildLessonRun(u), u);
  else if (tab === 'conversation') talkView(pane, u);
  else lessonView(pane, u);
}

/* ---------- blocs de contenu */

const JP_CHAR = /[\u3040-\u30ff\u3400-\u9fff]/;
const sayable = c => JP_CHAR.test(c) && !/[a-zA-Zàâçéèêîôû]/.test(stripTags(c));

const vocabGrid = words => `<div class="vocab">${words.map(([w, fr]) =>
  `<button class="v" data-say="${attr(w)}"><span class="jp">${rb(w)}</span><span class="fr">${esc(fr)}</span></button>`).join('')}</div>`;

const phraseRow = ([jp, fr]) =>
  `<div class="ph" data-say="${attr(jp)}">${playBtn()}<div><p class="jp">${rb(jp)}</p><p class="fr">${esc(fr)}</p></div></div>`;

const tableHtml = t => `<div class="table-wrap"><table class="table jp">
  ${t.head ? `<tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>` : ''}
  ${t.rows.map(r => `<tr>${r.map(c => `<td ${sayable(c) ? `data-say="${attr(c)}"` : 'class="plain"'}>${rich(c)}</td>`).join('')}</tr>`).join('')}
</table></div>`;

const scaleHtml = sc => `<div class="scale">${sc.map(([w, fr, p]) =>
  `<span class="jp" data-say="${attr(w)}">${rb(w)}</span><span class="bar"><span style="width:${p}%"></span></span><span class="fr">${esc(fr)}</span>`).join('')}</div>`;

const checkHtml = ([jp, opts]) => `
  <div class="check">
    <p class="sentence jp">${jp.split('＿').map(rb).join('<span class="blank">　</span>')}</p>
    <div class="pills">${shuffle(opts).map(o => `<button class="pill jp" data-o="${attr(o)}">${rb(o)}</button>`).join('')}</div>
  </div>`;

const block = (label, inner, cls = '') =>
  `<section class="block ${cls}">${label ? `<h3 class="block-label">${label}</h3>` : ''}${inner}</section>`;

function stepHtml(s) {
  const out = [];
  const patterns = [].concat(s.pattern || []);
  if (patterns.length) out.push(block('Structure', patterns.map(p => `<p class="pattern jp">${rich(p)}</p>`).join(''), 'b-pattern'));
  if (s.table) out.push(block('', tableHtml(s.table), 'b-table'));
  if (s.scale) out.push(block('', scaleHtml(s.scale)));
  if (s.note) out.push(`<aside class="callout">${rich(s.note)}</aside>`);
  if (s.examples) out.push(block('Exemples', `<div class="phrases">${s.examples.map(phraseRow).join('')}</div>`, 'b-list'));
  if (s.words) out.push(block('Vocabulaire', vocabGrid(s.words)));
  if (s.check) out.push(block('À toi', checkHtml(s.check), 'b-check'));
  return out.join('');
}

const recapHtml = u =>
  block('Vocabulaire', vocabGrid(u.vocab)) +
  block('Phrases', `<div class="phrases">${u.phrases.map(phraseRow).join('')}</div>`, 'b-list');

function mountCheck(el, check) {
  if (!el || !check) return null;
  const [jp, opts, fr] = check;
  const answer = opts[0];
  let done = false;
  const pills = $$('.pill', el);
  const choose = b => {
    if (done) return;
    done = true;
    const ok = b.dataset.o === answer;
    pills.forEach(p => {
      p.disabled = true;
      if (p.dataset.o === answer) p.classList.add('ok');
      else if (p === b) p.classList.add('ko');
      else p.classList.add('dim');
    });
    const parts = jp.split('＿');
    $('.sentence', el).innerHTML = parts.map(rb).join(`<b class="target">${rb(answer)}</b>`);
    el.insertAdjacentHTML('beforeend', `<p class="cue">${esc(fr)}</p>`);
    (el.closest('.block') || el).classList.add(ok ? 'is-ok' : 'is-ko');
    if (settings.autoplay) speak(parts.join(answer));
  };
  pills.forEach(p => (p.onclick = () => choose(p)));
  return n => { if (pills[n]) choose(pills[n]); };
}

/* ---------- leçon par étapes */

const stepPos = store.get('steps', {});

function lessonView(pane, u) {
  const steps = [...(u.steps || []), { title: 'Récapitulatif', recap: true }];
  let i = Math.min(stepPos[u.id] || 0, steps.length - 1);

  const go = k => {
    if (k < 0 || k >= steps.length) return;
    i = k;
    render();
    window.scrollTo(0, 0);
  };

  const render = () => {
    stepPos[u.id] = i;
    store.set('steps', stepPos);
    const s = steps[i];
    const last = i === steps.length - 1;
    const state = k => (k === i ? 'on' : k < i ? 'seen' : '');
    pane.innerHTML = `
      <div class="lesson">
        <aside class="toc">
          <div class="toc-head"><p class="jp">${rb(u.jp)}</p></div>
          <ol>${steps.map((x, k) => `<li><button class="${state(k)}" data-k="${k}"><span class="n">${x.recap ? '≡' : k + 1}</span><span class="t">${rich(x.title)}</span></button></li>`).join('')}</ol>
        </aside>
        <div class="lesson-main">
          <nav class="stepper">${steps.map((x, k) => `<button class="${state(k)}" data-k="${k}" title="${attr(stripTags(x.title))}"></button>`).join('')}</nav>
          <header class="step-head">
            <h2 class="step-title">${rich(s.title)}</h2>
            ${s.text ? `<p class="step-text">${rich(s.text)}</p>` : ''}
          </header>
          ${s.recap ? recapHtml(u) : stepHtml(s)}
          <div class="step-nav">
            ${i > 0 ? '<button class="btn ghost prev">Précédent</button>' : '<span></span>'}
            ${last ? `<a class="btn primary" href="#/u/${u.id}/exercices">Exercices</a>` : `<button class="btn primary next">${i + 1 === steps.length - 1 ? 'Récapitulatif' : 'Suivant'}</button>`}
          </div>
        </div>
      </div>`;
    $$('.stepper button, .toc button', pane).forEach(b => (b.onclick = () => go(+b.dataset.k)));
    const prev = $('.prev', pane), next = $('.next', pane);
    if (prev) prev.onclick = () => go(i - 1);
    if (next) next.onclick = () => go(i + 1);
    const pickCheck = mountCheck($('.check', pane), s.check);
    keyHandler = e => {
      if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (pickCheck && +e.key >= 1) pickCheck(+e.key - 1);
    };
  };
  render();
}

/* ================= distractors ================= */

function combos(k) {
  const chars = [...k];
  if (!chars.every(c => ALT[c])) return [];
  let res = [''];
  for (const c of chars) {
    const next = [];
    for (const p of res) for (const a of ALT[c]) next.push(p + a);
    res = next.slice(0, 300);
  }
  return res;
}

function altReadings(markup) {
  const segs = parse(clean(markup));
  const correct = kana(markup);
  const cand = segs.map(s => (s.k ? combos(s.k) : null));
  const out = new Set();
  if (cand.some(c => c && c.length > 1)) {
    for (let i = 0; i < 60 && out.size < 6; i++) {
      let changed = false;
      const r = segs.map((s, j) => {
        if (s.t != null) return s.t;
        const c = cand[j];
        if (c && c.length && Math.random() < 0.7) { const x = pick(c); if (x !== s.r) changed = true; return x; }
        return s.r;
      }).join('');
      if (changed && r !== correct) out.add(r);
    }
  }
  return [...out];
}

const VOICED = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
const UNVOICED = Object.fromEntries(Object.entries(VOICED).map(([a, b]) => [b, a]));

function mutate(r) {
  const out = new Set();
  if (r.includes('っ')) out.add(r.replace('っ', ''));
  else if (r.length > 2) { const i = 1 + rand(r.length - 2); if (!/[ゃゅょんー]/.test(r[i])) out.add(r.slice(0, i) + 'っ' + r.slice(i)); }
  const lo = r.match(/([こそとのほもよろごぞどぼぽょ])う/);
  if (lo) out.add(r.replace(lo[0], lo[1]));
  else { const o = r.match(/[こそとのほもよろごぞどぼょ](?!う)/); if (o) out.add(r.replace(o[0], o[0] + 'う')); }
  const f = r[0];
  if (VOICED[f]) out.add(VOICED[f] + r.slice(1));
  else if (UNVOICED[f]) out.add(UNVOICED[f] + r.slice(1));
  const y = r.match(/[ゅょ]/);
  if (y) out.add(r.replace(y[0], y[0] === 'ゅ' ? 'ょ' : 'ゅ'));
  out.delete(r);
  return [...out];
}

let readingPool = null;
function pool() {
  if (readingPool) return readingPool;
  const all = [];
  for (const u of UNITS) {
    (u.vocab || []).forEach(([w]) => { if (KANJI.test(w)) all.push(kana(w)); });
    (u.phrases || []).forEach(([p]) => parse(clean(p)).forEach(s => s.k && all.push(s.r)));
  }
  return (readingPool = uniq(all));
}

// Variantes (っ, voyelle longue, voisement) appliquées aux kanji seulement, pas aux okurigana
function mutateMarkup(markup) {
  const segs = parse(clean(markup));
  const out = [];
  segs.forEach((s, i) => {
    if (!s.k) return;
    for (const m of mutate(s.r)) out.push(segs.map((g, j) => (g.t != null ? g.t : j === i ? m : g.r)).join(''));
  });
  return out;
}

function readingOptions(answer, markup) {
  const alts = shuffle(altReadings(markup));
  const muts = shuffle(mutateMarkup(markup));
  let d = [];
  if (alts.length >= 2 && muts.length) d = [alts[0], alts[1], muts[0]];
  else d = [...alts, ...muts];
  if (d.length < 3) {
    const near = shuffle(pool().filter(r => r !== answer && Math.abs(r.length - answer.length) <= 1));
    d.push(...near);
  }
  d = uniq(d.filter(x => x && x !== answer)).slice(0, 3);
  return shuffle([answer, ...d]);
}

/* ================= question builders ================= */

// Toutes les phrases d'une unité : phrases d'exercice + exemples des étapes
function sentences(u) {
  const seen = new Set();
  return [...(u.phrases || []), ...(u.steps || []).flatMap(s => s.examples || [])]
    .filter(([jp]) => KANJI.test(jp) || jp.length > 6)
    .filter(([jp]) => !seen.has(clean(jp)) && seen.add(clean(jp)));
}

function tokenCandidates(jp) {
  const segs = parse(clean(jp));
  return segs.map((s, i) => (s.k && KANJI.test(s.k) && !NO_QUIZ.has(s.k) ? i : -1)).filter(i => i >= 0).map(i => ({ segs, i }));
}

function qReadToken(jp, fr, segs, i) {
  const s = segs[i];
  return {
    type: 'read', showFr: true, key: 't:' + s.k + '|' + s.r, answer: s.r,
    opts: readingOptions(s.r, `{${s.k}|${s.r}}`),
    prompt: `<p class="sentence jp">${segsHtml(segs, i)}</p>`,
    after: { html: segsHtml(segs, i, true), say: jp, fr },
  };
}

const listenPrompt = jp =>
  `<div class="listen"><button class="big-play" data-say="${attr(jp)}" aria-label="Écouter">${playIcons()}</button><button class="slow">ゆっくり</button></div>`;

// Écouter → choisir le sens
function qListen(jp, fr, pool) {
  const others = shuffle(uniq(pool.map(p => p[1]).filter(x => x !== fr))).slice(0, 3);
  return {
    type: 'listen', answer: fr, opts: shuffle([fr, ...others]), fr: true, say: jp,
    prompt: listenPrompt(jp),
    after: { html: rb(jp), say: jp, fr },
  };
}

// Écouter → reconnaître la phrase entendue parmi des phrases proches
function qListenJp(jp, fr, pool) {
  const target = clean(jp);
  const len = plain(jp).length;
  const close = pool
    .map(([p]) => clean(p))
    .filter(p => p !== target)
    .sort((a, b) => Math.abs(plain(a).length - len) - Math.abs(plain(b).length - len))
    .slice(0, 7);
  return {
    type: 'listen', showFr: true, answer: target, opts: shuffle([target, ...shuffle(close).slice(0, 3)]), markup: true, say: jp,
    prompt: listenPrompt(jp),
    after: { html: rb(jp), say: jp, fr, hideJp: true },
  };
}

function qFill([jp, opts, fr]) {
  const parts = jp.split('＿');
  return {
    type: 'fill', answer: opts[0], opts: shuffle(opts), markup: true,
    prompt: `<p class="sentence jp">${parts.map(rb).join('<span class="blank">　</span>')}</p><p class="cue">${esc(fr)}</p>`,
    after: { html: parts.map(rb).join(`<b class="target">${rb(opts[0])}</b>`), say: parts.join(opts[0]), fr },
  };
}

// traps : blocs en trop (mauvaise particule, mauvaise forme…) qu'il ne faut pas placer
function qTiles(jp, fr, traps = []) {
  const chunks = jp.split(/ +/).filter(Boolean);
  return { type: 'tiles', chunks, traps: traps.filter(t => !chunks.includes(t)), fr, after: { html: rb(jp), say: jp, fr } };
}

function buildLessonRun(u) {
  // Uniquement des exercices en contexte (pas de mot isolé) ; l'écoute est le type le plus fréquent.
  const pool = sentences(u);
  const tokens = shuffle(pool.flatMap(([jp, fr]) => tokenCandidates(jp).map(t => ({ ...t, jp, fr }))));
  const tilable = (u.phrases || []).filter(([jp]) => jp.split(/ +/).length >= 3);

  const reading = tokens
    .filter((t, i, a) => a.findIndex(x => x.segs[x.i].k === t.segs[t.i].k) === i)
    .slice(0, 3)
    .map(t => qReadToken(t.jp, t.fr, t.segs, t.i));
  const heard = shuffle(pool).slice(0, 4);
  const listen = pool.length >= 4
    ? heard.map(([jp, fr], k) => (k % 2 ? qListenJp(jp, fr, pool) : qListen(jp, fr, pool)))
    : [];
  // Une phrase à remettre dans l'ordre telle quelle, puis une avec des blocs pièges si elle en a
  const [simple, tricky] = shuffle(tilable).sort((a, b) => !!b[2] - !!a[2]).slice(0, 2).reverse();
  const tiles = [simple && qTiles(simple[0], simple[1]), tricky && qTiles(...tricky)].filter(Boolean);
  const fill = shuffle(u.fill || []).slice(0, 3).map(qFill);

  // Alterner les types pour éviter les séries
  // (pop prend le dernier : les tuiles sont inversées pour garder la simple avant celle à pièges)
  const groups = [...[listen, reading, fill].map(shuffle), tiles.reverse()].filter(g => g.length);
  const out = [];
  while (groups.some(g => g.length)) {
    for (const g of shuffle(groups)) if (g.length) out.push(g.pop());
  }
  return out.slice(0, 12);
}

function buildReviewRun() {
  const items = [];
  for (const u of UNITS) {
    sentences(u).forEach(([jp, fr]) => tokenCandidates(jp).forEach(({ segs, i }) =>
      items.push({ key: 't:' + segs[i].k + '|' + segs[i].r, make: () => qReadToken(jp, fr, segs, i) })));
  }
  const weight = key => {
    const s = stats[key];
    if (!s) return 1.5;
    return Math.max(0.2, Math.min(10, 1 + s.ko * 3 - s.ok));
  };
  const chosen = [];
  const seen = new Set();
  let bag = items.map(it => ({ ...it, w: weight(it.key) }));
  while (chosen.length < 12 && bag.length) {
    const total = bag.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * total;
    const idx = bag.findIndex(p => (r -= p.w) <= 0);
    const it = bag.splice(idx < 0 ? 0 : idx, 1)[0];
    if (seen.has(it.key)) continue;
    seen.add(it.key);
    chosen.push(it.make());
  }
  return chosen;
}

/* ================= exercise runner ================= */

function runExercises(pane, qs, unit) {
  let i = 0, score = 0;
  const mistakes = [];

  const counter = $('#counter');
  const show = () => {
    if (counter) counter.textContent = i < qs.length ? `${i + 1} / ${qs.length}` : '';
    if (i >= qs.length) return end();
    const q = qs[i];
    pane.innerHTML = `
      <div class="q-gap"></div>
      <div class="q">${q.type === 'tiles' ? '' : q.prompt}</div>
      <div class="ans"></div>
      <div class="fb"></div>`;
    const ans = $('.ans', pane);
    const done = ok => finish(q, ok);

    if (q.type === 'tiles') mountTiles(q, $('.q', pane), done);
    else mountOptions(q, ans, done);

    if (q.type === 'listen') {
      const replay = () => speak(q.say, null, $('.big-play', pane));
      setTimeout(replay, 250);
      $('.slow', pane).onclick = () => speak(q.say, 0.6, $('.big-play', pane));
      const prev = keyHandler;
      keyHandler = e => {
        if (e.key === ' ') { e.preventDefault(); replay(); return; }
        prev && prev(e);
      };
    }
  };

  const finish = (q, ok) => {
    if (ok) score++;
    else mistakes.push(q.after);
    if (q.key) record(q.key, ok);
    const a = q.after;
    const fb = $('.fb', pane);
    fb.innerHTML = `
      <div class="after" data-say="${attr(a.say)}">${playBtn()}<div class="body">${a.hideJp ? '' : `<p class="jp">${a.html}</p>`}${a.fr && q.showFr ? `<p class="fr">${esc(a.fr)}</p>` : ''}</div></div>
      <div class="after-actions"><button class="btn primary next">${i + 1 < qs.length ? 'Continuer' : 'Terminer'}</button></div>`;
    if (settings.autoplay && q.type !== 'listen') speak(a.say, null, $('.after', fb));
    const next = () => { i++; show(); };
    $('.next', fb).onclick = next;
    $('.next', fb).focus({ preventScroll: true });
    keyHandler = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
    };
  };

  const end = () => {
    keyHandler = null;
    if (unit) {
      const prev = best[unit.id];
      if (!prev || score / qs.length >= prev[0] / prev[1]) { best[unit.id] = [score, qs.length]; store.set('best', best); }
    }
    pane.innerHTML = `
      <div class="end">
        <p class="score">${score}<small> / ${qs.length}</small></p>
        <div class="actions">
          <button class="btn again">Recommencer</button>
          ${unit ? `<a class="btn primary" href="#/u/${unit.id}/conversation">Conversation</a>` : `<a class="btn primary" href="#/">Accueil</a>`}
        </div>
        ${mistakes.length ? `<div class="phrases mistakes">${mistakes.map(a => `<div class="ph" data-say="${attr(a.say)}">${playBtn()}<div><p class="jp">${a.html}</p><p class="fr">${esc(a.fr || '')}</p></div></div>`).join('')}</div>` : ''}
      </div>`;
    $('.again', pane).onclick = () => runExercises(pane, unit ? buildLessonRun(unit) : buildReviewRun(), unit);
  };

  show();
}

function mountOptions(q, el, done) {
  el.innerHTML = `<div class="opts">${q.opts.map((o, j) => `
    <button class="opt ${q.fr ? 'fr' : 'jp'}" data-j="${j}"><span class="k">${j + 1}</span>${q.fr ? esc(o) : q.markup ? rb(o) : esc(o)}</button>`).join('')}</div>`;
  let answered = false;
  const choose = j => {
    if (answered) return;
    answered = true;
    const ok = q.opts[j] === q.answer;
    $$('.opt', el).forEach((b, k) => {
      b.disabled = true;
      if (q.opts[k] === q.answer) b.classList.add('ok');
      else if (k === j) b.classList.add('ko');
      else b.classList.add('dim');
    });
    done(ok);
  };
  $$('.opt', el).forEach(b => (b.onclick = () => choose(+b.dataset.j)));
  keyHandler = e => {
    const n = +e.key;
    if (n >= 1 && n <= q.opts.length) choose(n - 1);
  };
}

/* ---------- ordres de mots acceptés
   La phrase est découpée en groupes : un groupe se termine par une particule (は, が, を…),
   les mots de temps/fréquence forment un groupe à eux seuls, et la fin (le verbe) reste fixe.
   Sont acceptés : verbe en dernier, thème en は avant les autres groupes à particule,
   mots de temps/fréquence n'importe où avant le verbe, autres groupes dans n'importe quel ordre.
   の et と (« et ») ne coupent pas un groupe : {私|わたし}の{家|いえ}は reste un bloc. */

const GROUP_END = new Set(['は', 'が', 'を', 'に', 'で', 'から', 'へ', 'まで', 'も']);
const FREE_WORDS = new Set(['いつも', 'よく', 'ときどき', '毎朝', '毎日', '毎晩', '今日', '昨日', '明日']);

function tileGroups(chunks) {
  // Plusieurs phrases ou propositions (。、 avant la fin) : on garde l'ordre exact.
  if (chunks.slice(0, -1).some(c => /[。、]/.test(c))) return null;
  const groups = [];
  let buf = [];
  chunks.forEach((c, i) => {
    const p = plain(c);
    const nextIsParticle = GROUP_END.has(plain(chunks[i + 1] || ''));
    if (!buf.length && FREE_WORDS.has(p) && !nextIsParticle) { groups.push({ type: 'free', chunks: [c] }); return; }
    buf.push(c);
    if (GROUP_END.has(p)) { groups.push({ type: p === 'は' ? 'topic' : 'arg', chunks: buf }); buf = []; }
  });
  if (!buf.length) return null;
  groups.push({ type: 'pred', chunks: buf });
  return groups;
}

function permutations(a) {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
}

function validOrders(chunks) {
  const groups = tileGroups(chunks);
  if (!groups || groups.length > 7) return [chunks];
  const pred = groups[groups.length - 1];
  const orders = permutations(groups.slice(0, -1))
    .filter(p => {
      const lastTopic = p.map(g => g.type).lastIndexOf('topic');
      const firstArg = p.findIndex(g => g.type === 'arg');
      return lastTopic < 0 || firstArg < 0 || lastTopic < firstArg;
    })
    .map(p => [...p, pred].flatMap(g => g.chunks));
  const seen = new Set();
  return orders.filter(o => !seen.has(o.join('\u0000')) && seen.add(o.join('\u0000')));
}

function mountTiles(q, el, done) {
  const traps = q.traps || [];
  const all = [...q.chunks, ...traps]; // indices >= q.chunks.length : blocs pièges
  let order = shuffle(all.map((c, j) => j));
  for (let t = 0; t < 6 && order.every((v, k) => all[v] === all[k]); t++) order = shuffle(order);
  el.innerHTML = `
    <p class="cue">${esc(q.fr)}</p>
    <div class="tile-line"></div>
    <div class="tile-bank">${order.map(j => `<button class="tile jp" data-j="${j}">${rb(all[j])}</button>`).join('')}</div>
    ${traps.length ? `<p class="tile-hint">${traps.length > 1 ? `${traps.length} blocs ne servent pas` : 'Un bloc ne sert pas'}</p>
    <div class="tile-actions"><button class="btn primary check-tiles" disabled>Vérifier</button></div>` : ''}`;
  const line = $('.tile-line', el);
  const checkBtn = $('.check-tiles', el);
  const placed = [];
  let finished = false;
  const check = () => {
    finished = true;
    const answer = placed.map(j => all[j]);
    const ok = placed.length === q.chunks.length &&
      validOrders(q.chunks).some(o => o.every((c, k) => c === answer[k]));
    // Ordre différent mais valide : on montre et on lit la phrase de l'utilisateur
    if (ok) q.after = { ...q.after, html: rb(answer.join(' ')), say: answer.join(' ') };
    line.classList.add(ok ? 'ok' : 'ko');
    // Montrer les pièges tombés dedans, et ceux évités
    $$('.tile', line).forEach((t, k) => placed[k] >= q.chunks.length && t.classList.add('trap'));
    $$('.tile-bank .tile', el).forEach(b => { if (+b.dataset.j < q.chunks.length || b.classList.contains('used')) b.remove(); else b.classList.add('trap', 'avoided'); b.disabled = true; });
    $('.tile-bank', el).hidden = !traps.length;
    $('.tile-hint', el)?.remove();
    $('.tile-actions', el)?.remove();
    done(ok);
  };
  const changed = () => {
    if (checkBtn) checkBtn.disabled = !placed.length;
    // Sans piège : on valide dès que tous les blocs sont placés
    else if (placed.length === q.chunks.length) check();
  };
  if (checkBtn) checkBtn.onclick = () => !finished && placed.length && check();
  $$('.tile-bank .tile', el).forEach(b => (b.onclick = () => {
    if (finished || b.classList.contains('used')) return;
    b.classList.add('used');
    const j = +b.dataset.j;
    placed.push(j);
    const t = document.createElement('button');
    t.className = 'tile jp';
    t.innerHTML = b.innerHTML;
    t.onclick = () => {
      if (finished) return;
      placed.splice(placed.indexOf(j), 1);
      t.remove();
      b.classList.remove('used');
      changed();
    };
    line.appendChild(t);
    changed();
  }));
  keyHandler = e => {
    if (finished) return;
    if (e.key === 'Enter' && checkBtn && placed.length) { e.preventDefault(); check(); return; }
    if (e.key === 'Backspace' && placed.length) line.lastElementChild.click();
    const n = +e.key;
    if (n >= 1) { const b = $$('.tile-bank .tile:not(.used)', el)[n - 1]; if (b) b.click(); }
  };
}

/* ================= review ================= */

function reviewView() {
  app.innerHTML = `
    ${topBar(backBtn, `<span class="crumb">${rb('{漢字|かんじ}の{読|よ}み')}</span><span class="counter" id="counter"></span>`)}
    <main class="pane" id="pane"></main>`;
  runExercises($('#pane'), buildReviewRun(), null);
}

/* ================= gemini ================= */

const API = 'https://generativelanguage.googleapis.com/v1beta';
const chats = {};

async function listModels() {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': settings.key } });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || r.status);
  return (d.models || [])
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(n => /^gemini/.test(n) && !/(tts|image|embed|live|audio|vision|robotics|computer|native)/.test(n));
}

function defaultModel(list) {
  const ver = n => parseFloat((n.match(/gemini-([\d.]+)/) || [])[1] || 0);
  const stable = list.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => ver(b) - ver(a));
  return stable[0] || list.find(n => n === 'gemini-flash-latest') || list.find(n => /flash/.test(n) && !/lite/.test(n)) || list[0];
}

async function ensureModel() {
  if (settings.model) return settings.model;
  try {
    settings.model = defaultModel(await listModels()) || 'gemini-2.5-flash';
  } catch {
    settings.model = 'gemini-2.5-flash';
  }
  saveSettings();
  return settings.model;
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    fr: { type: 'STRING' },
    correction: { type: 'STRING' },
    explication: { type: 'STRING' },
    erreurs: { type: 'ARRAY', items: { type: 'STRING' } },
    covered: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply', 'fr', 'correction', 'explication', 'erreurs', 'covered'],
};

function systemPrompt(u) {
  const t = u.talk;
  return `Tu joues le rôle de : ${t.persona}. Tu discutes avec un apprenant francophone débutant en japonais (niveau JLPT N5, un peu de N4). Il lit les kana mais a du mal à lire les kanji.

Situation : ${t.scenario}
Thème de la leçon : ${t.focus}
Objectifs de l'apprenant (id : description) :
${t.goals.map(([id, l]) => `- ${id} : ${l}`).join('\n')}

Règles pour "reply" :
- Japonais simple uniquement, forme polie です/ます, 1 ou 2 phrases courtes.
- Reste naturel et chaleureux, dans ton rôle. Termine le plus souvent par une question simple qui amène l'apprenant vers un objectif pas encore atteint.
- Vocabulaire et grammaire N5/N4, centrés sur le thème de la leçon.
- Écris en kanji les mots qui s'écrivent normalement en kanji, et annote CHAQUE groupe de kanji avec sa lecture au format {漢字|よみ}. Exemples : {私|わたし}は{学生|がくせい}です。 {食|た}べますか。 {日本語|にほんご}が{上手|じょうず}ですね。 Seuls les kanji vont entre accolades, jamais les okurigana ni les kana.
- Jamais de romaji.
- Si l'apprenant écrit en français ou semble bloqué, réponds quand même en japonais très simple, éventuellement en proposant un exemple de réponse.

Autres champs :
- "fr" : traduction française naturelle de ta réplique.
- "correction" : si le dernier message de l'apprenant contient une erreur (particule, conjugaison, vocabulaire, tournure peu naturelle), la phrase corrigée en japonais, au même format {漢字|よみ}. Sinon chaîne vide. Ignore la ponctuation, les espaces et l'absence de kanji (écrire en kana est correct).
- "explication" : si correction, une explication très courte en français (une phrase). Sinon chaîne vide.
- "erreurs" : si correction, la liste des fragments fautifs du dernier message de l'apprenant, recopiés EXACTEMENT tels qu'il les a écrits (même caractères, sans les corriger), les plus courts possibles (ex. la particule erronée, le verbe mal conjugué). Si un mot manque, donne le mot juste avant l'endroit où il manque. Sinon liste vide.
- "covered" : liste cumulative des ids d'objectifs que l'apprenant a accomplis en japonais depuis le début de la conversation (même avec de petites fautes).
- Quand tous les objectifs sont couverts, conclus la conversation chaleureusement en une phrase.`;
}

async function gemini(u, contents) {
  const model = await ensureModel();
  const r = await fetch(`${API}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt(u) }] },
      contents,
      generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.8 },
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Erreur ${r.status}`);
  const text = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  return JSON.parse(text);
}

const HINT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    fr: { type: 'STRING' },
    tip: { type: 'STRING' },
  },
  required: ['answer', 'fr', 'tip'],
};

// Propose à l'apprenant bloqué ce qu'il aurait pu répondre. N'entre pas dans l'historique de la conversation.
async function geminiHint(u, msgs, covered) {
  const t = u.talk;
  const model = await ensureModel();
  const transcript = msgs
    .filter(m => m.role === 'ai' || m.role === 'me')
    .map(m => (m.role === 'ai' ? `${t.persona} : ${m.reply}` : `Apprenant : ${m.text}`))
    .join('\n');
  const todo = t.goals.filter(([id]) => !covered.has(id));
  const sys = `Tu aides un apprenant francophone débutant en japonais (niveau JLPT N5, un peu de N4) bloqué dans une conversation. Il ne sait pas quoi répondre au dernier message de son interlocuteur.

Situation : ${t.scenario}
Interlocuteur : ${t.persona}
Thème de la leçon : ${t.focus}
Objectifs pas encore atteints : ${todo.length ? todo.map(([, l]) => l).join(' ; ') : 'tous atteints'}

Donne la réponse que l'apprenant aurait pu faire :
- "answer" : une réponse naturelle, courte (1 ou 2 phrases), en japonais simple forme です/ます, qui répond au dernier message et, si possible, fait avancer un objectif pas encore atteint. Vocabulaire et grammaire N5/N4 liés au thème. Kanji annotés au format {漢字|よみ} (ex. {私|わたし}は{学生|がくせい}です。), seuls les kanji entre accolades. Jamais de romaji.
- "fr" : traduction française de cette réponse.
- "tip" : une phrase courte en français qui explique la structure clé utilisée (particule, conjugaison, tournure).`;
  const r = await fetch(`${API}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: 'user', parts: [{ text: `Conversation jusqu'ici :\n${transcript}\n\nQue pourrais-je répondre ?` }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: HINT_SCHEMA, temperature: 0.7 },
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Erreur ${r.status}`);
  const text = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  return JSON.parse(text);
}

// {漢字|よみ} → 漢字 : texte brut à placer dans le champ de saisie.
const plainJa = s => String(s).replace(/\{([^|}]*)\|[^}]*\}/g, '$1');

/* ================= conversation ================= */

// Souligne dans le message de l'apprenant les fragments signalés comme fautifs.
function markErrors(text, frags = []) {
  const ranges = [];
  for (const f of frags) {
    const frag = (f || '').trim();
    if (!frag) continue;
    let i = text.indexOf(frag);
    while (i !== -1 && ranges.some(([a, b]) => i < b && i + frag.length > a)) i = text.indexOf(frag, i + 1);
    if (i !== -1) ranges.push([i, i + frag.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let out = '', pos = 0;
  for (const [a, b] of ranges) {
    out += esc(text.slice(pos, a)) + `<span class="bad">${esc(text.slice(a, b))}</span>`;
    pos = b;
  }
  return out + esc(text.slice(pos));
}

function talkView(pane, u) {
  if (!settings.key) return keyForm(pane, u);

  const chat = chats[u.id] || (chats[u.id] = { contents: [], msgs: [], covered: new Set(), busy: false, error: null });
  const t = u.talk;

  pane.innerHTML = `
    <div class="scenario"><span>${esc(t.scenario)}</span><button class="icon reset" aria-label="Nouvelle conversation">${ICON.reset}</button></div>
    <div class="goals">${t.goals.map(([id, l]) => `<span class="goal" data-g="${id}">${rich(l)}</span>`).join('')}</div>
    <div class="msgs"></div>
    <form class="composer">
      <input name="m" autocomplete="off" placeholder="日本語で…" lang="ja">
      <button type="button" class="icon help" aria-label="Je ne sais pas" title="Je ne sais pas quoi répondre">${ICON.help}</button>
      ${('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) ? `<button type="button" class="icon mic" aria-label="Dicter">${ICON.mic}</button>` : ''}
      <button class="icon send" aria-label="Envoyer">${ICON.send}</button>
    </form>`;

  const msgsEl = $('.msgs', pane);
  const form = $('.composer', pane);
  const input = form.m;
  const helpBtn = $('.help', form);
  helpBtn.onclick = hint;

  const render = () => {
    $$('.goal', pane).forEach(g => g.classList.toggle('done', chat.covered.has(g.dataset.g)));
    msgsEl.innerHTML = chat.msgs.map((m, i) => m.role === 'hint'
      ? `<div class="msg hint"><p class="label">Tu aurais pu répondre :</p><div class="row"><button class="play" data-say="${attr(plainJa(m.answer))}" aria-label="Écouter">${playIcons()}</button><div class="bubble jp">${rb(m.answer)}</div></div><p class="hfr">${esc(m.fr)}</p>${m.tip ? `<p class="why">${esc(m.tip)}</p>` : ''}${i === chat.msgs.length - 1 ? `<button class="use" data-use="${attr(plainJa(m.answer))}">Reprendre cette réponse</button>` : ''}</div>`
      : m.role === 'ai'
      ? `<div class="msg ai"><div class="row"><div class="bubble jp">${rb(m.reply)}</div><button class="play" data-say="${attr(m.reply)}" aria-label="Écouter">${playIcons()}</button></div><p class="tr">${esc(m.fr)}</p></div>`
      : `<div class="msg me${m.checked ? (m.correction ? ' bad' : ' good') : ''}"><div class="bubble">${m.correction ? markErrors(m.text, m.erreurs) : esc(m.text)}</div>${m.correction ? `<div class="fix"><p class="jp">${rb(m.correction)}</p><p class="why">${esc(m.explication || '')}</p></div>` : ''}</div>`
    ).join('')
      + (chat.busy ? '<div class="msg ai"><div class="bubble typing"><span>・</span><span>・</span><span>・</span></div></div>' : '')
      + (chat.error ? `<p class="err">${esc(chat.error)}<button class="retry">Réessayer</button></p>` : '');
    $$('.tr', msgsEl).forEach(el => (el.onclick = () => el.classList.toggle('on')));
    const retry = $('.retry', msgsEl);
    if (retry) retry.onclick = chat.retry || call;
    $$('.use', msgsEl).forEach(b => (b.onclick = () => { input.value = b.dataset.use; input.focus(); }));
    helpBtn.disabled = chat.busy || !chat.msgs.length || chat.msgs[chat.msgs.length - 1].role !== 'ai';
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  async function hint() {
    if (helpBtn.disabled) return;
    chat.busy = true;
    chat.error = null;
    chat.retry = hint;
    render();
    try {
      const res = await geminiHint(u, chat.msgs, chat.covered);
      chat.msgs.push({ role: 'hint', answer: res.answer, fr: res.fr, tip: res.tip?.trim() || '' });
    } catch (e) {
      chat.error = e.message;
    }
    chat.busy = false;
    if (pane.isConnected) render();
  }

  async function call() {
    chat.busy = true;
    chat.error = null;
    chat.retry = call;
    render();
    try {
      const res = await gemini(u, chat.contents);
      const last = [...chat.msgs].reverse().find(m => m.role === 'me');
      if (last && !last.checked) {
        last.checked = true;
        last.correction = res.correction?.trim() || '';
        last.explication = res.explication?.trim() || '';
        last.erreurs = last.correction && Array.isArray(res.erreurs) ? res.erreurs : [];
      }
      chat.msgs.push({ role: 'ai', reply: res.reply, fr: res.fr });
      chat.contents.push({ role: 'model', parts: [{ text: JSON.stringify(res) }] });
      (res.covered || []).forEach(id => chat.covered.add(id));
      chat.speakNext = res.reply;
    } catch (e) {
      chat.error = e.message;
    }
    chat.busy = false;
    if (pane.isConnected) render();
    if (chat.speakNext && settings.autoplay && pane.isConnected) speak(chat.speakNext, null, [...$$('.msg.ai .play', pane)].pop());
    chat.speakNext = null;
  }

  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || chat.busy) return;
    input.value = '';
    chat.msgs.push({ role: 'me', text });
    chat.contents.push({ role: 'user', parts: [{ text }] });
    call();
  };

  $('.reset', pane).onclick = () => {
    delete chats[u.id];
    talkView(pane, u);
  };

  const mic = $('.mic', pane);
  if (mic) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null;
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR();
      rec.lang = 'ja-JP';
      rec.interimResults = true;
      const base = input.value;
      rec.onresult = e => { input.value = base + [...e.results].map(r => r[0].transcript).join(''); };
      rec.onerror = e => { if (e.error === 'network' || e.error === 'not-allowed' || e.error === 'service-not-allowed') mic.remove(); };
      rec.onend = () => { rec = null; mic.classList.remove('rec'); input.focus(); };
      mic.classList.add('rec');
      rec.start();
    };
  }

  if (!chat.contents.length) {
    chat.contents.push({ role: 'user', parts: [{ text: '（会話を始めてください。）' }] });
    chat.msgs = [];
    call();
  } else render();
  input.focus({ preventScroll: true });
}

function keyForm(pane, u) {
  pane.innerHTML = `
    <form class="keyform">
      <input name="key" type="password" placeholder="Clé API Gemini" autocomplete="off" spellcheck="false">
      <a class="hint" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Obtenir une clé gratuite</a>
      <button class="btn primary">Commencer</button>
    </form>`;
  const f = $('.keyform', pane);
  f.onsubmit = e => {
    e.preventDefault();
    const k = f.key.value.trim();
    if (!k) return;
    settings.key = k;
    settings.model = '';
    saveSettings();
    talkView(pane, u);
  };
  f.key.focus();
}

/* ================= settings ================= */

const dlg = $('#settings');
const sf = $('form', dlg);

async function openSettings() {
  sf.key.value = settings.key;
  sf.rate.value = settings.rate;
  sf.rateOut.value = settings.rate + '×';
  sf.autoplay.checked = settings.autoplay;

  loadVoices();
  sf.voice.innerHTML = voices.length
    ? voices.map(v => `<option value="${attr(v.name)}">${esc(v.name)}</option>`).join('')
    : '<option value="">Aucune voix japonaise</option>';
  const cur = pickVoice();
  if (cur) sf.voice.value = cur.name;

  fillModels();
  dlg.showModal();
}

async function fillModels() {
  const sel = sf.model;
  const current = settings.model || 'gemini-2.5-flash';
  sel.innerHTML = `<option>${esc(current)}</option>`;
  if (!settings.key) return;
  try {
    const list = await listModels();
    if (!list.includes(current)) list.unshift(current);
    sel.innerHTML = list.map(n => `<option>${esc(n)}</option>`).join('');
    sel.value = current;
  } catch { /* clé invalide ou hors ligne : on garde la valeur courante */ }
}

sf.rate.oninput = () => (sf.rateOut.value = sf.rate.value + '×');
sf.voice.onchange = () => { settings.voice = sf.voice.value; speak('こんにちは。{日本語|にほんご}の{勉強|べんきょう}を{始|はじ}めましょう。'); };
sf.key.onchange = () => { settings.key = sf.key.value.trim(); settings.model = ''; saveSettings(); fillModels(); };

dlg.addEventListener('close', () => {
  const keyChanged = settings.key !== sf.key.value.trim();
  settings.key = sf.key.value.trim();
  if (keyChanged) settings.model = '';
  else if (sf.model.value) settings.model = sf.model.value;
  settings.voice = sf.voice.value;
  settings.rate = +sf.rate.value;
  settings.autoplay = sf.autoplay.checked;
  saveSettings();
  if (location.hash.endsWith('/conversation')) route();
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

route();
