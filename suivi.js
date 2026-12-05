'use strict';
/* =========================================================
   MindSprint v7 — suivi du joueur
   Onglets (Aujourd'hui · Jeux · Progrès · Plus), séance du jour, record à battre et fantôme,
   diagramme de la semaine, objectifs, check-up des bilans (voir science.md), rappels.
   Chargé APRÈS app.js : lance le premier écran tout en bas.
   ========================================================= */

/* ---------- Petits calculs ---------- */
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sdev = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const median = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
/* Temps de réaction d'une partie : médiane (plus robuste que la moyenne) et indice de régularité = 100 × (1 − min(1, CV ÷ 0,5)) */
function rtStats(rts) {
  if (!rts || rts.length < 5) return null;
  const m = mean(rts), cv = sdev(rts) / m;
  return { med: Math.round(median(rts)), reg: Math.round(100 * (1 - Math.min(1, cv / 0.5))), n: rts.length };
}

/* ---------- Dates ---------- */
const dayNum = d => Math.round(new Date(d + 'T12:00').getTime() / 864e5);
const addDays = (d, k) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + k); return today(x); };
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WDAY = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const fmtLong = d => { const x = new Date(d + 'T12:00'); return `${x.getDate()} ${MONTHS[x.getMonth()]}`; };
const weekOf = d => weekKey(new Date(d + 'T12:00'));
const weekDays = ws => [0, 1, 2, 3, 4, 5, 6].map(k => addDays(ws, k));

/* ---------- Migration v6 → v7 (une seule fois, sans rien perdre) ---------- */
(function migrate() {
  if (store.get('v7', false)) return;
  const old = store.get('bilans', []);
  const v6 = old.filter(b => b && b.v !== 7);
  if (v6.length) { store.set('bilans6', store.get('bilans6', []).concat(v6).slice(-200)); store.set('bilans', old.filter(b => b && b.v === 7)); }
  const run = store.get('bilanRun', null); if (run && run.v !== 7) { store.set('bilanRun', null); store.set('runLost', true); }
  /* le dernier défi du jour (ancienne version) entre dans l'historique, marqué « ancien » (il ne compte pas dans le diagramme) */
  const d = store.get('daily', null), days = store.get('days', {});
  if (d && d.d && !days[d.d]) { days[d.d] = { ec: { score: d.score, old: true } }; store.set('days', days); }
  /* la lanterne est retirée : ses records restent stockés mais ne s'affichent plus ; rien d'autre à faire */
  store.set('v7', true);
})();

/* ---------- Journal des parties et records ---------- */
const isShort = () => !!(S && S.mode === 'eclair' && !S.full);
const recK = (id, l, short = isShort()) => recKey(id, l) + (short ? ':20s' : '');
const traceKey = (id, l, short = isShort()) => `trace:${id}:${l}${short ? ':20s' : ''}`;
const axisOf = id => (GAMES.find(g => g.id === id) || {}).axis || null;
function logPlay(g, score) {
  const L = store.get('plays', []);
  L.push({ d: today(), id: g.id, l: S.level, s: score, m: S.mode === 'eclair' ? (S.full ? 't' : 'e') : S.mode === 'bilan' ? 'b' : 't' });
  store.set('plays', L.slice(-2500));
}
function playsOf(id, l, short) { return store.get('plays', []).filter(p => p.id === id && p.l === l && ((p.m === 'e') === !!short)); }
function recordInfo(g, l) {
  const rec = store.get(recK(g.id, l), null), ps = playsOf(g.id, l, isShort());
  const l5 = ps.slice(-5).map(p => p.s);
  return { rec, last: ps.length ? ps[ps.length - 1].s : null, avg5: l5.length ? Math.round(mean(l5)) : null, n: ps.length };
}
/* Appelé après logPlay : la partie qu'on vient de jouer est la dernière du journal */
function saveRecord(g, l, score) {
  const k = recK(g.id, l), prev = store.get(k, null), rec = prev == null || score > prev;
  const ps = playsOf(g.id, l, isShort()).slice(0, -1), l5 = ps.slice(-5).map(p => p.s);
  if (rec) {
    store.set(k, score);
    if (prev != null) { const R = store.get('recs', []); R.push({ d: today(), id: g.id }); store.set('recs', R.slice(-600)); if (R.filter(r => weekOf(r.d) === weekKey()).length >= 5) award('record5'); }
    if (S.lastTrace && S.lastTrace.length > 1) {
      let v = S.lastTrace.slice(), kk = 1; const fin = v[v.length - 1];
      while (v.length > 60) { v = v.filter((_, i) => i % 2 === 0); kk *= 2; }
      if (v[v.length - 1] !== fin) v[v.length - 1] = fin;
      store.set(traceKey(g.id, l), { v, k: kk, s: score });
    }
  }
  const r = S.rts && S.rts[g.id];
  if (r) { const key = `rtbest:${g.id}:${l}`, b = store.get(key, null); if (b == null || r.med < b) store.set(key, r.med); }
  return { prev, rec, last: ps.length ? ps[ps.length - 1].s : null, avg5: l5.length ? Math.round(mean(l5)) : null };
}
/* Bandeau « record à battre » avant la partie */
function beatHTML(g, l) {
  if (!S || ['family', 'duel'].includes(S.mode)) return '';
  if (S.mode === 'turbo') { const t = store.get('turbo:' + g.id, null); return t != null ? `<div class="beat"><span class="bt-ic" aria-hidden="true">🚀</span><span>Ton record turbo : <b>${t}</b><br><small>Objectif : ${Math.min(100, t + 1)}</small></span></div>` : ''; }
  const i = recordInfo(g, l), ghost = store.get(traceKey(g.id, l), null);
  if (i.rec == null) return `<div class="beat first"><span class="bt-ic" aria-hidden="true">🏁</span><span><b>Première partie${isShort() ? ' en version courte' : ''} à ce niveau</b><br><small>Ton score deviendra ton record à battre.</small></span></div>`;
  return `<div class="beat"><span class="bt-ic" aria-hidden="true">🏆</span><span>Ton record : <b>${i.rec}</b>${i.last != null ? ` — la dernière fois : <b>${i.last}</b>` : ''}<br><small>${i.rec >= 100 ? 'Score parfait : à toi de le refaire !' : `Objectif : ${i.rec + 1}`}${i.n >= 3 ? ` · moyenne de tes 5 dernières : ${i.avg5}` : ''}${ghost ? ' · 👻 le fantôme de ton record joue avec toi' : ''}</small></span></div>`;
}
function recLine(g, l) { const i = recordInfo(g, l); return i.rec == null ? '<p class="small muted rec-l">🏁 Première partie à ce niveau</p>' : `<p class="small rec-l">🏆 Ton record : <b>${i.rec}</b>${i.last != null ? ` · la dernière fois : ${i.last}` : ''}</p>`; }
/* Message après la partie */
function beatAfterHTML(score, i) {
  if (i.prev == null) return '<p class="after first">🏁 Premier score à ce niveau : c’est ton record à battre !</p>';
  if (score > i.prev) return `<div class="recband">🏆 +${score - i.prev} sur ton record !</div><p class="after small muted">Ancien record : ${i.prev}</p>`;
  if (score === i.prev) return `<p class="after eq">🏆 Record égalé : ${i.prev} !</p>`;
  const d = i.prev - score;
  return `<p class="after miss">🎯 À ${d} point${d > 1 ? 's' : ''} de ton record (${i.prev})${i.avg5 != null ? `<br><small>Moyenne de tes 5 dernières parties : ${i.avg5}</small>` : ''}</p>`;
}

/* ---------- Vibrations natives (application des stores) ---------- */
const CAP = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.Plugins) || null;
(function nativeHaptics() {
  const P = CAP(); if (!P || !P.Haptics) return;
  window.haptic = p => { if (!settings.haptic) return; try { P.Haptics.impact({ style: Array.isArray(p) ? 'HEAVY' : 'LIGHT' }); } catch (e) { } };
})();

/* =========================================================
   SÉANCE DU JOUR : énigme (comptée) · parcours du jour (3, 6 ou 10 jeux) · Le savais-tu ? (non comptée)
   ========================================================= */
function dayRec(d = today()) { return store.get('days', {})[d] || {}; }
function setDay(patch, d = today()) {
  const D = store.get('days', {}); D[d] = Object.assign(D[d] || {}, patch);
  const ks = Object.keys(D).sort(); while (ks.length > 420) delete D[ks.shift()];
  store.set('days', D); return D[d];
}
const ecScore = r => (r && r.ec && !r.ec.old && r.ec.score != null ? r.ec.score : null);
function seanceState(d = today()) { const r = dayRec(d); return { en: !!(r.en && r.en.done), ec: ecScore(r) != null, sv: !!(r.sv && r.sv.done) }; }
/* Banques : énigmes (questions.js + logique2.js) et culture (culture.js) */
const findQ = (kind, id) => (kind === 'en' ? ENIG_BANK() : CULTURE_BANK()).find(q => q.id === id);
/* Choix du jour : un ordre fixe par niveau (le même pour tout le monde), qui avance d'un cran par jour ;
   on saute les questions déjà vues, et on ne recommence un cycle que quand tout a été vu. */
function pickDaily(kind) {
  const r = dayRec(); if (r[kind] && r[kind].id) { const q = findQ(kind, r[kind].id); if (q) return q; }
  /* Sérénité : questions de culture au moins de niveau adulte (pas de questions pour enfants) ; ordre propre au profil */
  let lv = kind === 'en' ? catLevel('logic') : catLevel('culture');
  if (settings.profile === 'zen' && kind !== 'en' && lv === 'F') lv = 'N';
  const bank = (kind === 'en' ? ENIG_BANK() : CULTURE_BANK()).filter(q => q.lv === lv);
  const order = makeRng(hashStr('ordre:' + kind + ':' + lv + (settings.profile === 'zen' ? ':zen' : ''))).shuffle(bank.slice());
  const seenK = 'jour:' + kind + ':vus', seen = store.get(seenK, []), other = store.get(kind === 'en' ? 'enigmes:vus' : 'culture:vus', {})[lv] || [];
  const start = ((dayNum(today()) % order.length) + order.length) % order.length;
  let q = null;
  for (const strict of [true, false]) {
    for (let k = 0; k < order.length && !q; k++) { const c = order[(start + k) % order.length]; if (!seen.includes(c.id) && (!strict || !other.includes(c.id))) q = c; }
    if (q) break;
  }
  if (!q) { store.set(seenK, []); q = order[start]; }
  setDay({ [kind]: { id: q.id, lv } });
  return q;
}
/* Parcours du jour (v8) : des jeux complets, pris dans 6 familles différentes, qui changent chaque jour.
   Court 3 jeux · Normal 6 jeux · Grand large 10 jeux. Les mêmes pour tout le monde ce jour-là (à format égal). */
const PARCOURS = {
  court: { n: 3, name: 'Court', min: '≈ 4 min', ic: '🚤' },
  normal: { n: 6, name: 'Normal', min: '≈ 8 min', ic: '⛵' },
  long: { n: 10, name: 'Grand large', min: '≈ 15 min', ic: '🚢' }
};
const PARC_POOL = {
  speed: ['crabes', 'vent', 'constellation', 'bateaux'],
  calc: ['gue', 'bulles', 'boutique', 'suites'],
  observe: ['lucioles', 'recif', 'mystere'],
  memory: ['phares', 'pont', 'filet'],
  reason: ['collier', 'vitraux', 'courants'],
  logic: ['cabines', 'mouettes', 'maree']
};
const parcFmt = () => PARCOURS[settings.parcours] ? settings.parcours : 'normal';
function eclairGames(d = today(), fmt = parcFmt()) {
  const n = PARCOURS[fmt].n, r = makeRng(hashStr('parcours:' + d + ':' + fmt));
  /* on évite les jeux du parcours d'hier pour varier d'un jour à l'autre */
  const y = (dayRec(addDays(d, -1)).ec || {}).ids || [];
  const axes = r.shuffle(Object.keys(PARC_POOL)), out = [];
  for (let k = 0; out.length < n && k < 60; k++) {
    const a = axes[k % axes.length];
    const pool = r.shuffle(PARC_POOL[a].filter(id => !out.includes(id) && GAMES.some(g => g.id === id)));
    const fresh = pool.filter(id => !y.includes(id));
    const id = (fresh.length ? fresh : pool)[0];
    if (id) out.push(id);
  }
  return out.map(id => GAMES.find(g => g.id === id));
}
function startEclair() {
  const replay = seanceState().ec;
  S = { mode: 'eclair', full: true, fmt: parcFmt(), level: settings.level, baseLevel: clampLevel(settings.level), levels: curLevels(), seed: hashStr('jour:' + today() + ':' + parcFmt()), games: eclairGames(), idx: 0, scores: {}, details: {}, replay, rts: {}, meta: {} };
  intro();
}
const nextPart = () => { const s = seanceState(); return !s.ec ? 'ec' : !s.en ? 'en' : !s.sv ? 'sv' : null; };
function goPart(k) { if (k === 'ec') startEclair(); else if (k === 'en' || k === 'sv') questionScreen(k); else home(); }
/* 3/3 : la série avance (avec le joker de la semaine si un seul jour a été manqué) */
function afterSeancePart() {
  const s = seanceState(), r = dayRec();
  if (!(s.en && s.ec && s.sv) || r.done) return null;
  const st = markDaily(ecScore(r));
  setDay({ done: true });
  if (st.joker) setDay({ saved: true }, addDays(today(), -1));
  return st;
}
function partsDone() { const s = seanceState(); return [s.en, s.ec, s.sv].filter(Boolean).length; }
/* Écran d'une question du jour (énigme ou « Le savais-tu ? ») */
function questionScreen(kind) {
  Clock.reset(); window.scrollTo(0, 0);
  const Q = pickDaily(kind), en = kind === 'en';
  let st = dayRec()[kind] || {};
  const opts = makeRng(hashStr(today() + ':' + Q.id)).shuffle(Q.choices.map((t, i) => ({ t, ok: i === Q.a })));
  const long = opts.some(o => o.t.length > 9);
  const label = en ? (ENIG_TYPES[Q.type] || 'Énigme') : (CULT_THEMES[Q.theme] || 'Culture');
  app.innerHTML = `<div class="screen play q1">${scene(en ? 'enigmes' : 'vigie2')}
    <div class="topbar"><button class="iconbtn" id="back" aria-label="Retour">←</button><span class="plaque small" style="margin-left:auto">Séance du jour · ${partsDone()}/3</span></div>
    <div class="card panel q1-card"><p class="q1-k">${en ? '🧠 L’énigme du jour' : '💡 Le savais-tu ?'}</p>
      <p class="small muted q1-sub">${en ? 'Elle compte pour ta séance. Lis bien : la réponse est sous tes yeux.' : 'Pour le plaisir d’apprendre : elle ne compte dans aucun score.'}</p>
      <span class="enig-type">${label}</span><p class="enig-q">${esc(Q.q)}</p></div>
    <div class="answers ${long ? 'c1' : 'c2'}" id="ch">${opts.map((o, i) => `<button class="ans enig${long ? ' long' : ''}" data-i="${i}">${esc(o.t)}</button>`).join('')}</div>
    <div class="enig-why" id="ew" aria-live="polite"></div>
    <div class="spacer"></div><div id="acts" style="margin-top:14px"></div></div>`;
  on('#back', 'click', home);
  const btns = $$('#ch .ans');
  const show = (pick, fresh) => {
    btns.forEach((b, i) => { b.disabled = true; if (opts[i].ok) b.classList.add(pick === i ? 'mark-ok' : 'reveal'); else if (pick === i) b.classList.add('mark-ko'); });
    const right = opts[pick] && opts[pick].ok, ew = $('#ew');
    ew.innerHTML = `<b>${right ? '✓ Bien vu !' : '✗ Pas cette fois.'}</b> ${esc(Q.why)}`; ew.className = 'enig-why ' + (right ? 'ok' : 'ko');
    const done = afterSeancePart(), nx = nextPart();
    if (fresh) { right ? (SFX('ok'), haptic(15)) : (SFX('ko'), haptic([30, 40, 30])); }
    if (done) { SFX('record'); confetti(40); toast('🔥', `Séance complète ! Série : ${done.n} jour${done.n > 1 ? 's' : ''}`, done.joker ? 'Ton joker 🛟 a sauvé le jour manqué.' : 'Reviens demain pour la suite.', 3600); }
    const pl = $('.q1 .plaque'); if (pl) pl.textContent = `Séance du jour · ${partsDone()}/3`;
    $('#acts').innerHTML = nx ? `<button class="btn go" id="nx">${nx === 'ec' ? '🧭 Parcours du jour' : nx === 'en' ? '🧠 Énigme du jour' : '💡 Le savais-tu ?'}</button><button class="btn secondary" id="hm">Accueil</button>`
      : `<button class="btn go" id="hm">Voir ma journée</button>`;
    on('#nx', 'click', () => goPart(nx)); on('#hm', 'click', home);
  };
  if (st.done) { const i = opts.findIndex(o => o.t === st.pick); show(i < 0 ? -1 : i, false); return; }
  btns.forEach((b, i) => b.addEventListener('click', () => {
    if (st.done) return;
    const right = opts[i].ok;
    st = setDay({ [kind]: { id: Q.id, lv: st.lv || Q.lv, done: true, ok: right, pick: opts[i].t } })[kind];
    const seenK = 'jour:' + kind + ':vus'; store.set(seenK, [...new Set([...store.get(seenK, []), Q.id])]);
    show(i, true);
  }));
}
/* Fin du parcours : indice du jour = moyenne des jeux */
function eclairFinal() {
  Clock.reset(); window.scrollTo(0, 0);
  const total = Math.round(mean(S.games.map(g => S.scores[g.id] || 0)));
  const prevBest = store.get('best:parcours', null), yest = ecScore(dayRec(addDays(today(), -1)));
  let rec = false, done = null;
  if (!S.replay) {
    rec = prevBest == null || total > prevBest;
    if (rec) store.set('best:parcours', total);
    setDay({ ec: { score: total, games: { ...S.scores }, ids: S.games.map(g => g.id), fmt: S.fmt, v: 8 } });
    if (total >= 80) award('score80');
    done = afterSeancePart();
  }
  const md = medalOf(total), nx = nextPart();
  const vsRec = S.replay ? `<p class="after">Défi rejoué pour t’entraîner : ton score du jour reste ${ecScore(dayRec())}.</p>`
    : prevBest == null ? '<p class="after first">🏁 Premier parcours : c’est ton record à battre !</p>'
    : rec ? `<div class="recband">🏆 +${total - prevBest} sur ton record !</div><p class="after small muted">Ancien record du parcours : ${prevBest}</p>` : total === prevBest ? '<p class="after eq">🏆 Record égalé !</p>' : `<p class="after miss">🎯 À ${prevBest - total} point${prevBest - total > 1 ? 's' : ''} de ton record (${prevBest})</p>`;
  app.innerHTML = `<div class="screen play result">${scene('constellation')}
    <div class="card">${md ? medalSVG(md) : MECHE}<p class="muted" style="margin:0">🧭 Parcours ${PARCOURS[S.fmt || 'normal'].name.toLowerCase()} · ${fmtLong(today())}${S.replay ? ' · rejoué' : ''}</p>
    <div class="bigscore" id="tot">0<small> / 100</small></div>
    ${vsRec}
    ${yest != null && !S.replay ? `<p class="small muted">Hier : ${yest} ${delta(total, yest)}</p>` : ''}
    ${done ? `<p class="streakline">🔥 Séance complète : ${done.n} jour${done.n > 1 ? 's' : ''} d’affilée${done.joker ? ' (joker 🛟 utilisé)' : ''}</p>` : ''}
    <div class="isles">${S.games.map(g => { const s = S.scores[g.id] || 0; return `<span class="isle-w"><span class="isle" aria-hidden="true">${g.icon}<em>${s}</em></span><small>${g.short || g.name}</small><span class="sr">${g.name} : ${s} sur 100</span></span>`; }).join('')}</div></div>
    ${nx ? `<button class="btn go" id="nx" style="margin-top:16px">${nx === 'en' ? 'Suite : 🧠 l’énigme du jour' : 'Suite : 💡 Le savais-tu ?'}</button>` : `<button class="btn go" id="wk" style="margin-top:16px">Voir ma semaine</button>`}
    <button class="btn accent share-btn" id="share" style="margin-top:10px">📤 Partager</button>
    <button class="btn secondary" id="home">Accueil</button></div>`;
  countUp($('#tot'), total, '<small> / 100</small>');
  if (rec && prevBest != null) { SFX('record'); confetti(50); } else SFX('end');
  on('#nx', 'click', () => goPart(nx)); on('#wk', 'click', () => goTab('progress')); on('#home', 'click', home);
  on('#share', 'click', () => shareScore(shareText(total, S.games, S.scores, streakNow().n)));
}

/* =========================================================
   LA SEMAINE : diagramme, catégories, objectifs
   ========================================================= */
function weekData(ws) {
  const ds = weekDays(ws), pv = weekDays(addDays(ws, -7));
  const N = ds.map(d => ecScore(dayRec(d))), P = pv.map(d => ecScore(dayRec(d)));
  const n = N.filter(v => v != null), p = P.filter(v => v != null);
  const recs = store.get('recs', []).filter(r => weekOf(r.d) === ws).length;
  const played = ds.filter(d => { const r = dayRec(d); return r.done || ecScore(r) != null; }).length;
  const enOk = ds.filter(d => (dayRec(d).en || {}).ok).length;
  return { ds, N, P, avg: n.length ? Math.round(mean(n)) : null, pavg: p.length ? Math.round(mean(p)) : null, recs, played, enOk, saved: ds.map(d => !!dayRec(d).saved) };
}
function weekChart(ws, compact) {
  const w = weekData(ws), best = store.get('best:parcours', null), td = today();
  const W = 340, H = compact ? 150 : 196, L = 30, R = 10, T = compact ? 18 : 22, B = 26;
  const x = i => L + (i + 0.5) * (W - L - R) / 7, y = v => T + (100 - v) * (H - T - B) / 100, bw = compact ? 22 : 26;
  const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--chart-grid)" stroke-dasharray="2 5"/>${compact && v % 50 ? '' : `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--chart-txt)">${v}</text>`}`).join('');
  const bars = w.N.map((v, i) => v == null ? (w.saved[i] ? `<text x="${x(i)}" y="${y(0) - 6}" text-anchor="middle" font-size="14">🛟</text>` : '')
    : `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw}" height="${(y(0) - y(v)).toFixed(1)}" rx="7" fill="var(--wk-bar)"/><text x="${x(i)}" y="${(y(v) - 5).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--txt)">${v}</text>`).join('');
  /* semaine d'avant : pointillés reliant les jours joués */
  let pl = '', seg = [];
  const flush = () => { if (seg.length > 1) pl += `<polyline points="${seg.join(' ')}" fill="none" stroke="var(--wk-prev)" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/>`; seg = []; };
  w.P.forEach((v, i) => { if (v == null) flush(); else seg.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`); }); flush();
  const pdots = w.P.map((v, i) => v == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.6" fill="var(--wk-prev)"/>`).join('');
  const recL = best != null ? `<line x1="${L}" x2="${W - R}" y1="${y(best)}" y2="${y(best)}" stroke="var(--wk-rec)" stroke-width="2.5"/><text x="${W - R}" y="${y(best) - 5}" text-anchor="end" font-size="11" font-weight="800" fill="var(--wk-rec)">🏆 record ${best}</text>` : '';
  const days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((t, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="${w.ds[i] === td ? 'var(--wk-today)' : 'var(--chart-txt)'}">${t}</text>`).join('');
  const lab = `Score du parcours du jour, jour par jour, semaine du ${fmtLong(ws)} : ${w.N.map((v, i) => `${WDAY[(i + 1) % 7]} ${v == null ? 'pas joué' : v}`).join(', ')}.${w.pavg != null ? ` Moyenne de la semaine d’avant : ${w.pavg}.` : ''}${best != null ? ` Record : ${best}.` : ''}`;
  const empty = !w.N.some(v => v != null) && !w.P.some(v => v != null) ? `<text x="${(L + W - R) / 2}" y="${y(55)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--chart-txt)">Joue ton parcours du jour :</text><text x="${(L + W - R) / 2}" y="${y(55) + 17}" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--chart-txt)">ta première barre apparaîtra ici.</text>` : '';
  return `<svg class="wkchart${compact ? ' compact' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${lab}">${grid}${recL}${bars}${pl}${pdots}${days}${empty}</svg>`;
}
const wkLegend = () => '<p class="wk-leg"><span class="lg-b"></span>cette semaine <span class="lg-p"></span>semaine d’avant <span class="lg-r"></span>record</p>';
function catWeek(ws) {
  const P = store.get('plays', []), cur = {}, prv = {}, pws = addDays(ws, -7);
  P.forEach(p => { const a = axisOf(p.id); if (!a) return; const w = weekOf(p.d); if (w === ws) (cur[a] = cur[a] || []).push(p.s); else if (w === pws) (prv[a] = prv[a] || []).push(p.s); });
  return AX_ORDER.map(a => ({ a, v: cur[a] ? Math.round(mean(cur[a])) : null, p: prv[a] ? Math.round(mean(prv[a])) : null, n: (cur[a] || []).length }));
}
function catWeekHTML(ws) {
  const rows = catWeek(ws);
  if (!rows.some(r => r.v != null || r.p != null)) return '<p class="small muted">Joue quelques parties cette semaine : chaque catégorie apparaîtra ici, comparée à la semaine d’avant.</p>';
  return `<div class="catw">${rows.map(r => `<div class="cw-row"><span class="cw-n">${AXES[r.a].icon} ${AXES[r.a].short}</span>
    <span class="cw-t" aria-hidden="true"><i style="width:${r.v || 0}%"></i>${r.p != null ? `<em style="left:${r.p}%"></em>` : ''}</span>
    <span class="cw-v">${r.v == null ? '<span class="muted">—</span>' : r.p == null ? `<b>${r.v}</b>` : `<b class="${r.v - r.p > 0 ? 'up' : r.v - r.p < 0 ? 'down' : ''}">${r.v - r.p > 0 ? '+' : ''}${r.v - r.p}</b>`}</span>
    <span class="sr">${AXES[r.a].name} : ${r.v == null ? 'pas jouée cette semaine' : `moyenne ${r.v}`}${r.p != null ? `, semaine d’avant ${r.p}` : ''}</span></div>`).join('')}</div>
    <p class="small muted">Barre : ta moyenne de la semaine (tous les jeux de la catégorie). Trait : la semaine d’avant.</p>`;
}
/* Objectifs de la semaine (3) : les remplir ouvre le coffre */
function weekGoals(ws = weekKey()) {
  const ds = weekDays(ws), played = ds.filter(d => dayRec(d).done).length;
  const bil = myBilans().filter(b => weekOf(b.d) === ws).length;
  const lastB = myBilans().filter(b => !b.incomplete).pop();
  const weak = lastB ? AX_ORDER.filter(a => lastB.axes[a] != null).sort((x, y) => lastB.axes[x] - lastB.axes[y])[0] : 'memory';
  const nWeak = store.get('plays', []).filter(p => weekOf(p.d) === ws && axisOf(p.id) === weak).length;
  return [
    { ic: '🔥', t: 'Fais ta séance du jour 5 jours', v: Math.min(played, 5), max: 5 },
    { ic: '📊', t: 'Fais ton bilan de la semaine', v: Math.min(bil, 1), max: 1 },
    { ic: AXES[weak].icon, t: `Joue 3 parties en ${AXES[weak].name.toLowerCase()}${lastB ? ' (ta catégorie la plus basse au dernier bilan)' : ''}`, v: Math.min(nWeak, 3), max: 3, ax: weak }
  ];
}
function goalsHTML(ws = weekKey()) {
  const G = weekGoals(ws), all = G.every(g => g.v >= g.max), cur = ws === weekKey();
  if (all && cur) { const ch = store.get('chests', []); if (!ch.includes(ws)) { store.set('chests', [...ch, ws].slice(-60)); award('coffre'); } }
  return `<div class="goals">${G.map(g => `<div class="goal ${g.v >= g.max ? 'ok' : ''}"><span class="gl-ic" aria-hidden="true">${g.v >= g.max ? '✅' : g.ic}</span><span class="gl-t">${g.t}<span class="gl-bar" aria-hidden="true"><i style="width:${Math.round(100 * g.v / g.max)}%"></i></span></span><span class="gl-v">${g.v}/${g.max}</span></div>`).join('')}</div>
    <p class="small ${all ? 'chest-ok' : 'muted'}">${all ? '🎁 Coffre de la semaine ouvert : bravo !' : `🎁 Remplis les 3 objectifs pour ouvrir le coffre${cur ? ' (nouveaux objectifs lundi)' : ''}.`}</p>`;
}

/* =========================================================
   CHECK-UP DES BILANS (règles : science.md §2 et §4)
   ========================================================= */
const DISCOVERY = 3;
const AX_ART = { speed: 'la rapidité', observe: 'l’observation', memory: 'la mémoire', calc: 'le calcul', reason: 'le raisonnement', logic: 'la logique et la souplesse', culture: 'la culture générale' };
const comparable = (b, x) => x.v === 7 && x.fmt === b.fmt && x.chrono === b.chrono && !x.incomplete && sameLevels(x, b);
function checkup(b, before) {
  const n = before.length + 1, disc = n <= DISCOVERY;
  /* on ne compare qu'à des bilans de même format, même chrono et mêmes niveaux, hors période de découverte */
  const pool = before.slice(DISCOVERY).filter(x => comparable(b, x));
  let forme = null, above = false, net = false, m5 = null;
  if (!disc && !b.incomplete && pool.length >= 3) {
    const l5 = pool.slice(-5).map(x => x.global), s = Math.max(sdev(l5), 5);
    m5 = mean(l5); const z = (b.global - m5) / s;
    forme = z >= 1 ? 'up' : z <= -1 ? 'down' : 'mid';
    above = b.global > m5 + 2 * s;
    net = above && !!pool[pool.length - 1].above;
  }
  const ok = AX_ORDER.filter(a => b.axes[a] != null && !(b.inc || {})[a]);
  const best = ok.slice().sort((x, y) => b.axes[y] - b.axes[x])[0] || null;
  return { n, disc, forme, above, net, m5: m5 == null ? null : Math.round(m5), best, pool: pool.length };
}
function checkupHTML(b, ck) {
  const N = BILAN_FMT[b.fmt].ids.length, items = [];
  if (ck.best) items.push(['💪', `Ton point fort du jour : ${AX_ART[ck.best]}.`]);
  if (ck.forme) items.push(['📈', ck.forme === 'up' ? 'Forme du jour : au-dessus de ton habitude.' : ck.forme === 'down' ? 'Forme du jour : en dessous de ton habitude. La fatigue et les distractions changent les scores : c’est normal.' : 'Ce résultat est dans ta moyenne habituelle.']);
  else if (!ck.disc) items.push(['📈', `Forme du jour : elle apparaîtra après 3 bilans ${BILAN_FMT[b.fmt].short} comparables (même chrono, mêmes niveaux).`]);
  if (ck.net) items.push(['🎯', 'Progrès net : au-dessus de ta zone habituelle 2 fois de suite. Tu progresses à ces jeux.']);
  else if (ck.forme) items.push(['🎯', ck.above ? 'Au-dessus de ta zone habituelle cette fois : si ça se confirme au prochain bilan, c’est un progrès net.' : 'Variation normale.']);
  Object.entries(b.rts || {}).forEach(([id, r]) => {
    const g = GAMES.find(x => x.id === id); if (!g || !r) return;
    const rb = store.get(`rtbest:${id}:${b.levels[g.axis] || 'N'}`, null);
    items.push(['⏱', `${g.short} : ton temps de réaction médian : ${r.med} ms${rb != null ? ` (ton record : ${Math.min(rb, r.med)} ms)` : ''} · régularité ${r.reg}/100.`]);
  });
  if (b.cult && b.cult.n) items.push(['📚', `Ta culture générale : ${b.cult.ok} bonne${b.cult.ok > 1 ? 's' : ''} réponse${b.cult.ok > 1 ? 's' : ''} sur ${b.cult.n}.`]);
  const p = settings.profile;
  const profMsg = p === 'junior' ? 'Ton cerveau grandit encore : tes scores vont bouger, c’est normal.' : p === 'zen' ? 'La culture est souvent un point fort avec l’âge ; en rapidité, compare-toi à toi-même.' : '';
  return `<div class="card panel ckup">
    <h3>Ton check-up</h3>
    <p class="ck-intro">Ton bilan montre comment tu as joué aujourd’hui à ces ${N} jeux.</p>
    ${ck.disc ? `<div class="ck-disc"><b>Période de découverte · bilan ${ck.n}/${DISCOVERY}</b><br>Les 3 premiers bilans servent à découvrir les jeux. Tu apprends les jeux : normal de monter vite au début.</div>` : ''}
    <ul class="ck-list">${items.map(([i, t]) => `<li><span aria-hidden="true">${i}</span><span>${t}</span></li>`).join('')}</ul>
    ${profMsg ? `<p class="ck-prof">${p === 'junior' ? '🧒' : '🌿'} ${profMsg}</p>` : ''}
    <p class="small muted ck-foot">La fatigue et les distractions changent les scores : c’est normal. Pour le plaisir et la curiosité, pas un test médical.</p>
    <button class="btn secondary" id="calc">Comment c’est calculé ?</button>
  </div>`;
}
function howCalcSheet() {
  sheet(`<h2>Comment c’est calculé ?</h2>
    <div class="howcalc">
      <p><b>Score d’un jeu (0 à 100)</b> : tes bonnes réponses, tes erreurs et ta vitesse, au niveau où tu joues. Taper au hasard ne rapporte presque rien.</p>
      <p><b>Score d’une catégorie</b> : la moyenne de ses jeux (1 en express, 3 en complet). Un jeu passé ne compte pas 0 : la catégorie est marquée « incomplète ».</p>
      <p><b>Temps de réaction</b> : on garde la <em>médiane</em> (le temps du milieu), moins sensible à un raté. La <b>régularité</b> = 100 × (1 − écart-type ÷ moyenne ÷ 0,5) : 100 = des temps très réguliers.</p>
      <p><b>Période de découverte</b> : refaire un test fait gagner des points, surtout les 2 ou 3 premières fois, sans que l’aptitude change vraiment. Les 3 premiers bilans ne servent donc pas de référence.</p>
      <p><b>Forme du jour</b> : ton score comparé à la moyenne de tes 5 derniers bilans comparables (même format, même chrono, mêmes niveaux). Écart d’au moins 1 « écart habituel » (5 points minimum) = au-dessus ou en dessous de ton habitude.</p>
      <p><b>Progrès net</b> : au-dessus de ta moyenne + 2 écarts habituels, <em>deux bilans de suite</em>. Une seule fois peut être du hasard.</p>
      <p><b>Ce qu’on ne fait pas</b> : pas de QI, pas de comparaison avec d’autres personnes (il faudrait un vrai échantillon de référence), pas de promesse pour la santé ou l’école. Tu te compares à toi-même.</p>
    </div>
    <h3 style="margin-top:14px">Pour en savoir plus</h3>
    <ul class="refs">
      <li>Scharfen, Peters et Holling (2018), <i>Intelligence</i> : l’effet d’apprentissage quand on refait un test.</li>
      <li>Jacobson et Truax (1991), expliqué par Blampied (2022) : l’« indice de changement fiable », qui inspire le progrès net.</li>
      <li>Hartshorne et Germine (2015), <i>Psychological Science</i> : chaque aptitude a son âge, la vitesse tôt, le vocabulaire tard.</li>
      <li>Simons et al. (2016), <i>Psychological Science in the Public Interest</i> : ce que les jeux d’entraînement cérébral peuvent, et ne peuvent pas, montrer.</li>
    </ul>
    <button class="btn" id="ok">Fermer</button>`, (root, close) => { on('#ok', 'click', close, root); root.addEventListener('click', e => { if (e.target === root) close(); }); });
}

/* =========================================================
   ONGLETS
   ========================================================= */
let TAB = 'today', WEEK_OFF = 0;
const TABS = [['today', '☀️', 'Aujourd’hui'], ['games', '🎮', 'Jeux'], ['progress', '📈', 'Progrès'], ['more', '☰', 'Plus']];
function goTab(t) {
  Clock.reset(); S = null; CUR = null; TAB = t;
  if (t !== 'progress') WEEK_OFF = 0;
  ({ today: todayTab, games: gamesTab, progress: progressTab, more: moreTab })[t]();
  window.scrollTo(0, 0);
}
function refreshTab() { const y = window.scrollY; goTab(TAB); window.scrollTo(0, y); }
function tabScreen(cls, html) {
  app.innerHTML = `<div class="screen tabscreen ${cls}">${html}</div>
    <nav class="tabbar" aria-label="Navigation principale">${TABS.map(([k, ic, l]) => `<button class="tb ${k === TAB ? 'on' : ''}" data-tab="${k}" ${k === TAB ? 'aria-current="page"' : ''}><span class="tb-ic" aria-hidden="true">${ic}</span><span class="tb-l">${l}</span></button>`).join('')}</nav>`;
  $$('.tabbar .tb').forEach(b => b.addEventListener('click', () => { if (b.dataset.tab !== TAB) { SFX('tap'); goTab(b.dataset.tab); } else window.scrollTo({ top: 0, behavior: 'smooth' }); }));
}
const streakChip = st => `<span class="st-chip" aria-label="Série de ${st.n} jour${st.n > 1 ? 's' : ''}${jokerFree() ? ', 1 joker disponible' : ''}">🔥 ${st.n}${jokerFree() ? ' · 🛟' : ''}</span>`;
function suggestFmt() { const lc = lastOfFmt('complet'); return !lc || dayDiff(lc.d, today()) >= 28 ? (myBilans().length >= 1 ? 'complet' : 'express') : 'express'; }

/* ---------- Aujourd'hui ---------- */
function todayTab() {
  if (!settings.profile) {
    if (store.get('seen', false)) { settings.profile = 'classic'; saveSettings(); }
    else { tabScreen('t-today', `<header class="td-h"><div class="wordmark">Mind<b>Sprint</b></div></header><div class="td-hello">${MECHE}</div>`); setTimeout(() => profileSheet(true), 200); return; }
  }
  settings.level = clampLevel(settings.level); initLevels(); store.set('settings', settings);
  const first = !store.get('seen', false); store.set('seen', true);
  const st = streakNow(), ss = seanceState(), nDone = partsDone(), best = store.get('best:parcours', null), PF = PARCOURS[parcFmt()];
  const yest = ecScore(dayRec(addDays(today(), -1))), ecG = eclairGames(), run = bilanRun();
  const wd = WDAY[new Date().getDay()];
  const bubble = first ? 'Salut, moi c’est Mèche ! Chaque jour : un parcours de jeux qui change, une énigme et une question pour le plaisir.'
    : st.saved && !ss.ec ? `Tu as manqué hier… Ton joker 🛟 garde ta série de ${st.n} jour${st.n > 1 ? 's' : ''} si tu finis ta séance aujourd’hui !`
    : nDone === 3 ? `Séance faite ! Série de ${st.n} jour${st.n > 1 ? 's' : ''} 🔥. Demain : nouvelle énigme, nouveaux jeux.`
    : best != null ? `${wd} ! Ton record au parcours : <b>${best}</b>.${yest != null ? ` Hier tu as fait ${yest}… on le bat ?` : ' On le bat aujourd’hui ?'}`
    : `${wd} ! Ton premier parcours t’attend.`;
  const tile = (k, ic, t, sub, done) => `<button class="sd-t ${done ? 'done' : ''} ${nextPart() === k ? 'next' : ''}" data-part="${k}" aria-label="${t}${done ? ', fait' : ''}">${done ? '<span class="sd-ok" aria-hidden="true">✓</span>' : ''}<span class="sd-ic" aria-hidden="true">${ic}</span><b>${t}</b><small>${sub}</small></button>`;
  const nx = nextPart();
  const cta = run ? `<button class="cta" id="cta"><span class="cta-pl" aria-hidden="true">⏯</span><span><b>Reprendre mon ${BILAN_FMT[run.fmt].name.toLowerCase()}</b><small>${run.idx}/${bilanGames(run.fmt).length} jeux faits · gardé 7 jours</small></span></button>`
    : nx === 'ec' || !nx ? voyageCTA(ecG, nx, best, PF)
    : `<button class="cta" id="cta"><span class="cta-pl" aria-hidden="true">▶</span><span><b>${nx === 'en' ? 'L’énigme du jour' : 'Le savais‑tu ?'}</b><small>${nx === 'en' ? '1 question de logique · elle compte pour ta séance' : '1 question de culture, juste pour le plaisir'}</small></span></button>`;
  /* ligne d'info : bilan à faire, sinon la semaine */
  const ws = weekKey(), wdt = weekData(ws), bilWeek = myBilans().some(b => weekOf(b.d) === ws);
  const info = !run && !bilWeek ? `<button class="td-info" id="bil"><span class="ti-big" aria-hidden="true">📊</span><span><b>Ton bilan ${suggestFmt() === 'complet' ? 'complet du mois' : 'express de la semaine'}</b><br>${suggestFmt() === 'complet' ? '21 jeux · ≈ 25 min · ton check-up complet' : '7 jeux · ≈ 8 min · ton check-up en 7 catégories'}</span><span class="ti-go" aria-hidden="true">›</span></button>`
    : `<button class="td-info" id="wk2"><span class="ti-big ${wdt.avg != null && wdt.pavg != null ? (wdt.avg >= wdt.pavg ? 'up' : 'down') : ''}">${wdt.avg != null && wdt.pavg != null ? (wdt.avg - wdt.pavg >= 0 ? '+' : '') + (wdt.avg - wdt.pavg) : '🎁'}</span><span>${wdt.avg != null && wdt.pavg != null ? 'pts de moyenne vs semaine passée. ' : ''}${(() => { const G = weekGoals(ws), left = G.filter(g => g.v < g.max).length; return left ? `Encore ${left} objectif${left > 1 ? 's' : ''} pour le coffre de la semaine 🎁` : 'Coffre de la semaine ouvert 🎁'; })()}</span><span class="ti-go" aria-hidden="true">›</span></button>`;
  tabScreen('t-today', `
    <section class="hero8">${HERO_SCENE}
      <header class="td-h"><div class="wordmark">Mind<b>Sprint</b></div><div class="td-hr">${streakChip(st)}</div></header>
      <div class="td-hello"><p class="td-bubble">${bubble}</p>${MECHE}</div>
    </section>
    ${cta}
    ${fmtPicker(ss.ec)}
    <div class="sec-h2"><h2>Ma séance du jour</h2><span class="small">${nDone}/3 faits</span></div>
    <div class="sd-tiles">${tile('en', '🧠', 'Énigme', '1 question', ss.en)}${tile('sv', '💡', 'Le savais‑tu ?', '1 question', ss.sv)}${tile('ec', '🧭', 'Parcours', `${PF.n} jeux · ${PF.min.replace('≈ ', '')}`, ss.ec)}</div>
    ${info}
    <div class="sec-h2"><h2>Cette semaine</h2><button class="lnk" id="wk">voir tout ›</button></div>
    <button class="wk-card" id="wk3" aria-label="Voir ma semaine en détail">${weekChart(ws, true)}</button>
    <p class="small foot">Gratuit · sans pub · sans compte · tes données restent dans ton appareil</p>`);
  $$('.sd-t').forEach(b => b.addEventListener('click', () => goPart(b.dataset.part)));
  $$('.fmt8 button').forEach(b => b.addEventListener('click', () => { if (settings.parcours === b.dataset.f) return; SFX('tap'); settings.parcours = b.dataset.f; saveSettings(); refreshTab(); }));
  on('#cta', 'click', () => { SFX('tap'); if (run) resumeBilan(); else goPart(nx || 'ec'); });
  on('#bil', 'click', () => bilanSheet());
  ['#wk', '#wk2', '#wk3'].forEach(s => on(s, 'click', () => goTab('progress')));
  if (store.get('runLost', false)) { store.set('runLost', false); setTimeout(() => toast('ℹ️', 'Le bilan a changé', 'Ton bilan en cours (ancienne version, 18 jeux) n’a pas pu être repris. Les nouveaux bilans ont 7 catégories.', 5000), 500); }
  if (first) setTimeout(() => { if ($('.t-today')) helpSheet(); }, 400);
}

/* ---------- Jeux ---------- */
function gamesTab() {
  const lvl = settings.level;
  tabScreen('t-games', `
    <header class="tab-h"><h1>Les jeux</h1><span class="small muted">${GAMES.length} jeux</span></header>
    <button class="bil-card" id="bil"><span class="bc-big" aria-hidden="true">📊</span><span><b>Faire un bilan</b><small>Express (7 jeux, ≈ 8 min) ou complet (21 jeux, ≈ 25 min)</small></span><span class="ti-go" aria-hidden="true">›</span></button>
    <div class="lvl-pick" role="group" aria-label="Niveau">${Object.entries(LEVELS).map(([k, v]) => `<button class="${k === lvl ? 'on' : ''}" data-l="${k}" aria-pressed="${k === lvl}" ${clampLevel(k) !== k ? 'disabled title="Pas dans ce profil"' : ''}>${v.name}</button>`).join('')}</div>
    <div class="lvl-note"><p class="small">Niveau pour jouer librement. Les bilans et la séance du jour utilisent le niveau de chaque catégorie.</p>${chronoSwitch('chr')}</div>
    ${GROUPS.map(([k, t, f]) => `<h3 class="grp">${t}</h3><div class="glist">${GAMES.filter(f).map(g => gameRow(g, lvl)).join('')}</div>`).join('')}`);
  $$('.grow').forEach(b => b.addEventListener('click', () => { const g = GAMES.find(x => x.id === b.dataset.id); S = { mode: 'train', level: settings.level, seed: newSeed(), games: [g], idx: 0, scores: {}, details: {} }; intro(); }));
  $$('.lvl-pick button').forEach(b => b.addEventListener('click', () => { settings.level = b.dataset.l; saveSettings(); refreshTab(); }));
  on('#chr', 'click', () => { settings.chrono = !settings.chrono; saveSettings(); refreshTab(); });
  on('#bil', 'click', () => bilanSheet());
}

/* ---------- Progrès ---------- */
function progressTab() {
  const ws = addDays(weekKey(), 7 * WEEK_OFF), w = weekData(ws), we = addDays(ws, 6), cur = WEEK_OFF === 0;
  const mine = myBilans(), last = mine[mine.length - 1], run = bilanRun(), st = streakNow();
  const gh = store.get('gh', {}), badges = store.get('badges', {}), old = store.get('bilans6', []).filter(b => b && b.profile === myProfile());
  const dv = w.avg != null && w.pavg != null ? w.avg - w.pavg : null;
  const prevSame = last ? mine.filter(b => b.fmt === last.fmt && b !== last).pop() || null : null;
  const W = mine.slice(-20);
  tabScreen('t-prog', `
    <header class="tab-h"><h1>Ma semaine</h1><div class="wk-nav"><button class="iconbtn sm" id="wprev" aria-label="Semaine précédente">‹</button><span>${fmtLong(ws)} – ${fmtLong(we)}</span><button class="iconbtn sm" id="wnext" aria-label="Semaine suivante" ${cur ? 'disabled' : ''}>›</button></div></header>
    <div class="wk-stats"><div><b>${w.played}/7</b><span>jours joués</span></div><div><b class="${dv > 0 ? 'up' : dv < 0 ? 'down' : ''}">${dv == null ? '—' : (dv > 0 ? '+' : '') + dv}</b><span>moyenne vs S-1</span></div><div><b>${w.recs}</b><span>record${w.recs > 1 ? 's' : ''} battu${w.recs > 1 ? 's' : ''}</span></div></div>
    <div class="card panel">${weekChart(ws, false)}${wkLegend()}
      <p class="small muted">Chaque barre : ton score du parcours ce jour-là (moyenne des jeux). 🛟 : jour sauvé par le joker.${w.enOk ? ` Énigmes du jour réussies : ${w.enOk}.` : ''}</p></div>
    <div class="sec-h2"><h2>Par catégorie</h2><span class="small">semaine vs S-1</span></div>
    <div class="card panel">${catWeekHTML(ws)}</div>
    <div class="sec-h2"><h2>Objectifs de la semaine</h2></div>
    <div class="card panel">${goalsHTML(ws)}</div>
    <div class="sec-h2"><h2>Mes bilans</h2><span class="small">${mine.length} fait${mine.length > 1 ? 's' : ''}</span></div>
    <div class="card panel dash">
      ${last ? `<p class="small muted" style="margin:0">Dernier : ${BILAN_FMT[last.fmt].name.toLowerCase()} du ${fmtD(last.d)}${last.incomplete ? ' · incomplet' : ''}</p>
        <div class="dash-top"><div class="bigscore">${last.global}<small> / 100</small></div><div>${prevSame ? delta(last.global, prevSame.global) + `<br><span class="small muted">vs ${fmtD(prevSame.d)}</span>` : '<span class="small muted">Premier de ce format</span>'}</div></div>
        ${radarSVG(last, prevSame)}
        <button class="btn secondary" id="ck">Revoir mon check-up</button>`
        : `<div class="empty-prog">${MECHE.replace('data-mood="neutral"', 'data-mood="happy"')}<p>Fais ton premier bilan express (7 jeux, ≈ 8 min) : tu verras un score pour chacune des 7 catégories, et ton check-up.</p></div>`}
      ${run ? `<button class="btn go" id="gob" style="margin-top:10px">Reprendre mon bilan (${run.idx}/${bilanGames(run.fmt).length})</button>` : `<button class="btn go" id="gob" style="margin-top:10px">Faire un bilan</button>`}
      ${W.length >= 2 ? `<h3 style="margin-top:16px">Évolution</h3><div class="chart">${chart(W.map(b => b.global), { labels: W.map(b => fmtD(b.d)), flags: W.map(b => b.fmt === 'complet') }).replace('○ bilan avec pastille', '○ bilan complet')}</div>` : ''}
      ${mine.length ? `<div class="rlist">${mine.slice(-8).reverse().map(b => `<button class="ritem bl-it" data-t="${b.t}"><span>${fmtD(b.d)} · ${BILAN_FMT[b.fmt].icon} ${BILAN_FMT[b.fmt].short}<br><span class="small muted">${AX_ORDER.map(a => AXES[a].icon + (b.axes[a] == null ? '—' : b.axes[a])).join(' ')}</span>${b.incomplete || !b.chrono || b.n <= DISCOVERY ? '<br>' + pastilles([...(b.n <= DISCOVERY ? [['', 'découverte']] : []), ...(b.incomplete ? [['warn', 'incomplet']] : []), ...(!b.chrono ? [['', 'sans chrono']] : [])]) : ''}</span><span class="v">${b.global}</span></button>`).join('')}</div>` : ''}
      ${old.length ? `<p class="small muted">Tes ${old.length} bilan${old.length > 1 ? 's' : ''} de l’ancienne version (18 jeux, 6 catégories) sont gardés à part : ils ne se comparent pas aux nouveaux.</p>` : ''}
    </div>
    <div class="card panel"><h3>Série 🔥</h3><p>${st.n} jour${st.n > 1 ? 's' : ''} d’affilée · record : ${st.best || 0}${jokerFree() ? ' · 🛟 joker disponible cette semaine' : ''}</p></div>
    <details class="card panel rev"><summary><b>Tes records par jeu</b></summary><div class="rlist">${GAMES.map(g => { const a = gh[g.id] || [], b = bestOf(g.id); return `<div class="ritem"><span class="mini" style="--c:${g.color};background:${g.color}">${g.icon}</span><span>${g.name}<br><span class="small muted">${a.length ? `${a.length} partie${a.length > 1 ? 's' : ''} · moyenne récente ${Math.round(mean(a.slice(-5)))}` : 'pas encore jouée'}</span></span><span class="v">${b >= 0 ? b : ''}</span></div>`; }).join('')}</div></details>
    <div class="card panel"><h3>Badges</h3><div class="badges">${BADGES.map(b => `<div class="badge ${badges[b[0]] ? 'got' : ''}"><span>${b[1]}</span><b>${b[2]}</b><small>${badges[b[0]] ? 'Obtenu' : b[3]}</small></div>`).join('')}</div></div>
    <p class="small muted foot">Pour le plaisir et la curiosité, pas un test médical. <button class="lnk" id="calc">Comment c’est calculé ?</button></p>`);
  on('#wprev', 'click', () => { WEEK_OFF--; progressTab(); });
  on('#wnext', 'click', () => { if (WEEK_OFF < 0) { WEEK_OFF++; progressTab(); } });
  on('#gob', 'click', () => { if (bilanRun()) resumeBilan(); else bilanSheet(); });
  on('#ck', 'click', () => bilanBoard(last, prevSame, [], 1, checkup(last, mine.slice(0, -1))));
  $$('.bl-it').forEach(el => el.addEventListener('click', () => { const i = mine.findIndex(b => String(b.t) === el.dataset.t); if (i < 0) return; const b = mine[i]; bilanBoard(b, mine.slice(0, i).filter(x => x.fmt === b.fmt).pop() || null, [], 1, checkup(b, mine.slice(0, i))); }));
  on('#calc', 'click', howCalcSheet);
}

/* ---------- Plus ---------- */
function moreTab() {
  const row = (id, ic, t, sub) => `<button class="mode" id="${id}"><span class="md-ic" aria-hidden="true">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  tabScreen('t-more', `
    <header class="tab-h"><h1>Plus</h1><button class="prof-chip" id="pchip" aria-label="Profil : ${prof().name}. Changer">${prof().icon} ${prof().name} <span class="pc-ch">· changer</span></button></header>
    <div class="sec-h2"><h2>Autres façons de jouer</h2></div>
    <div class="modes">
      ${row('duel', '🤖', 'Duel contre Mèche', 'Toi contre l’ordinateur sur un jeu de vitesse.')}
      ${row('fam', '👨‍👩‍👧‍👦', 'En famille', '2 à 4 joueurs sur le même appareil, podium à la fin.')}
      ${row('turbo', '🚀', 'Mode turbo', 'Un jeu qui accélère sans arrêt : tiens le plus longtemps possible.')}
      ${row('theme', '🎯', 'Parcours thématique', 'Mémoire, logique, calcul ou réflexes : 5 jeux d’affilée.')}
    </div>
    <div class="sec-h2"><h2>Réglages et aide</h2></div>
    <div class="modes">
      ${row('rem', '🔔', 'Rappel quotidien', remindHint())}
      ${row('set', '⚙', 'Réglages', 'Sons, vibrations, thème, chrono, sauvegarde.')}
      ${row('help', '❓', 'Comment jouer ?', 'La séance du jour, les bilans, les niveaux.')}
      ${row('calc', '🔬', 'Comment c’est calculé ?', 'Le check-up, la forme du jour, le progrès net, et les sources.')}
      ${row('priv', '🔒', 'Confidentialité', 'Aucune donnée collectée : tout reste dans ton appareil.')}
      ${deferredInstall ? row('inst', '📲', 'Installer l’app', 'Sur l’écran d’accueil, même sans connexion.') : ''}
    </div>
    <p class="small muted foot">MindSprint version ${APP_VERSION} · gratuit, sans pub, sans compte.<br>Pour le plaisir et la curiosité, pas un test médical.</p>`);
  on('#duel', 'click', duelSetup); on('#fam', 'click', () => familySetup()); on('#turbo', 'click', turboPick); on('#theme', 'click', themeSheet);
  on('#rem', 'click', reminderSheet); on('#set', 'click', settingsSheet); on('#help', 'click', helpSheet); on('#calc', 'click', howCalcSheet);
  on('#priv', 'click', () => { window.open('privacy.html', '_blank', 'noopener'); });
  on('#pchip', 'click', () => profileSheet(false));
  on('#inst', 'click', async () => { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) { } deferredInstall = null; refreshTab(); });
}

/* =========================================================
   RAPPEL QUOTIDIEN : notification locale (application des stores) ou fichier .ics (agenda, version web)
   ========================================================= */
function remindHint() { const r = store.get('remind', null); return r ? `Rappel prévu chaque jour à ${r.h} h${r.native ? ' (notification)' : ' (dans ton agenda)'}.` : 'Un rappel chaque jour, à l’heure de ton choix.'; }
function icsText(h) {
  const d = new Date(); d.setDate(d.getDate() + 1);
  const ymd = today(d).replace(/-/g, ''), hh = String(h).padStart(2, '0'), now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MindSprint//Rappel quotidien//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:mindsprint-rappel-${hh}h@mindsprint.app`, `DTSTAMP:${now}`, `DTSTART:${ymd}T${hh}0000`, `DTEND:${ymd}T${hh}1000`, 'RRULE:FREQ=DAILY',
    'SUMMARY:MindSprint : ta séance du jour', 'DESCRIPTION:Énigme du jour\\, parcours du jour et « Le savais-tu ? » : 5 minutes pour garder ta série.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:MindSprint : ta séance du jour', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
async function nativeRemind(h) {
  const P = CAP(), LN = P && P.LocalNotifications; if (!LN) return false;
  try {
    const p = await LN.requestPermissions(); if (p.display !== 'granted') return false;
    await LN.cancel({ notifications: [{ id: 1 }] }).catch(() => { });
    const st = streakNow();
    await LN.schedule({ notifications: [{ id: 1, title: 'MindSprint', body: st.n ? `Ta série de ${st.n} jour${st.n > 1 ? 's' : ''} 🔥 t’attend : énigme, parcours du jour, et ton record à battre.` : 'Ta séance du jour t’attend : 5 minutes, et ton record à battre.', schedule: { on: { hour: h, minute: 0 }, allowWhileIdle: true } }] });
    return true;
  } catch (e) { return false; }
}
function reminderSheet() {
  const r = store.get('remind', null); let h = r ? r.h : 18; const native = !!(CAP() && CAP().LocalNotifications);
  const render = () => `<h2>🔔 Rappel quotidien</h2>
    <p class="small muted" style="margin:-4px 0 10px">${native ? 'Une notification chaque jour sur ce téléphone, à l’heure choisie.' : 'Un rendez-vous qui se répète chaque jour dans l’agenda de ton téléphone (fichier .ics). Rien n’est envoyé sur Internet.'}</p>
    <div class="chips" id="hrs">${[8, 12, 16, 17, 18, 19, 20, 21].map(x => `<button class="chip ${x === h ? 'on' : ''}" data-h="${x}" aria-pressed="${x === h}">${x} h</button>`).join('')}</div>
    <button class="btn go" id="addr" style="margin-top:16px">${native ? `Activer le rappel à ${h} h` : `Ajouter à mon agenda (${h} h)`}</button>
    ${!native ? '<p class="small muted" style="margin-top:8px">Ouvre le fichier téléchargé : ton agenda propose d’ajouter l’événement. Pour l’arrêter, supprime l’événement « MindSprint » de ton agenda.</p>' : ''}
    ${r ? '<button class="btn secondary" id="offr">Arrêter le rappel</button>' : ''}
    <button class="btn ghost" id="cancel">Fermer</button>`;
  sheet(render(), (root, close) => {
    const bind = () => {
      $$('#hrs .chip', root).forEach(b => b.addEventListener('click', () => { h = +b.dataset.h; root.querySelector('.sheet').innerHTML = render(); bind(); }));
      on('#addr', 'click', async () => {
        if (native && await nativeRemind(h)) { store.set('remind', { h, native: true }); toast('🔔', `Rappel activé à ${h} h`, 'Tu peux le changer ici quand tu veux.'); close(); refreshTab(); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icsText(h)], { type: 'text/calendar;charset=utf-8' })); a.download = `mindsprint-rappel-${h}h.ics`;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
        store.set('remind', { h, native: false }); toast('📅', 'Fichier de rappel prêt', 'Ouvre-le pour l’ajouter à ton agenda.'); close(); refreshTab();
      }, root);
      on('#offr', 'click', async () => { const P = CAP(); if (P && P.LocalNotifications) { try { await P.LocalNotifications.cancel({ notifications: [{ id: 1 }] }); } catch (e) { } } store.set('remind', null); toast('🔕', 'Rappel arrêté', native ? '' : 'Supprime aussi l’événement de ton agenda.'); close(); refreshTab(); }, root);
      on('#cancel', 'click', close, root);
    };
    bind(); root.addEventListener('click', e => { if (e.target === root) close(); });
  });
}

/* ---------- Démarrage (raccourcis de l'icône : ?go=eclair | bilan | progress) ---------- */
home();
(function shortcut() {
  let go = null; try { go = new URLSearchParams(location.search).get('go'); history.replaceState(history.state, '', location.pathname); } catch (e) { }
  if (!go || !settings.profile) return;
  if (go === 'eclair') startEclair(); else if (go === 'bilan') { if (bilanRun()) resumeBilan(); else bilanSheet(); } else if (go === 'progress') goTab('progress');
})();
