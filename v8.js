/* MindSprint v8 — scène d'accueil animée, carte du parcours, choix du format, combos */

const HERO_SCENE = `<div class="h8-scene" aria-hidden="true"><svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMax slice">
  <defs>
    <linearGradient id="h8sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--h8-s1)"/><stop offset=".75" style="stop-color:var(--h8-s2)"/><stop offset="1" style="stop-color:var(--h8-s3)"/></linearGradient>
    <radialGradient id="h8sun" cx=".5" cy=".5" r=".5"><stop offset="0" style="stop-color:var(--h8-sun)"/><stop offset=".55" style="stop-color:var(--h8-sun);stop-opacity:.55"/><stop offset="1" style="stop-color:var(--h8-sun);stop-opacity:0"/></radialGradient>
    <linearGradient id="h8sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--h8-w1)"/><stop offset="1" style="stop-color:var(--h8-w3)"/></linearGradient>
  </defs>
  <rect width="400" height="270" fill="url(#h8sky)"/>
  <g class="h8-stars">${Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${(i * 37) % 120 + 6}" r="${i % 3 ? 1 : 1.6}" style="animation-delay:${(i % 7) * .45}s"/>`).join('')}</g>
  <g class="h8-sun"><circle cx="300" cy="64" r="58" fill="url(#h8sun)"/><circle class="h8-core" cx="300" cy="64" r="22"/></g>
  <g class="h8-cloud c1"><ellipse cx="60" cy="58" rx="34" ry="12"/><ellipse cx="80" cy="50" rx="22" ry="14"/><ellipse cx="46" cy="52" rx="16" ry="10"/></g>
  <g class="h8-cloud c2"><ellipse cx="200" cy="34" rx="26" ry="9"/><ellipse cx="215" cy="28" rx="16" ry="10"/></g>
  <g class="h8-birds"><path d="M120 70 q6 -6 12 0 q6 -6 12 0"/><path d="M150 84 q4 -4 8 0 q4 -4 8 0"/></g>
  <path class="h8-isl far" d="M-10 190 Q40 150 90 168 Q120 140 170 176 L170 200 L-10 200Z"/>
  <path class="h8-isl far2" d="M250 192 Q290 160 330 178 Q360 164 410 186 L410 200 L250 200Z"/>
  <g class="h8-light" transform="translate(-40 18)"><path class="h8-isl" d="M286 196 Q300 172 330 176 Q352 178 362 196Z"/><rect x="318" y="134" width="10" height="44" rx="2" class="h8-tower"/><rect x="318" y="146" width="10" height="6" class="h8-band"/><rect x="318" y="160" width="10" height="6" class="h8-band"/><path d="M315 134 h16 l-3 -9 h-10z" class="h8-roof"/><path class="h8-beam" d="M323 128 L400 108 L400 148Z"/></g>
  <g class="h8-boat-w" transform="translate(70 0)"><g class="h8-boat"><path d="M84 200 h44 l-7 10 h-30z" class="h8-hull"/><path d="M104 198 V160 L128 196Z" class="h8-sail"/><path d="M102 198 V168 L86 196Z" class="h8-sail2"/></g></g>
  <g class="h8-waves">
    <path class="w1" d="M0 204 Q25 196 50 204 T100 204 T150 204 T200 204 T250 204 T300 204 T350 204 T400 204 T450 204 T500 204 T550 204 T600 204 T650 204 T700 204 T750 204 T800 204 V270 H0Z"/>
    <path class="w2" d="M0 222 Q30 212 60 222 T120 222 T180 222 T240 222 T300 222 T360 222 T420 222 T480 222 T540 222 T600 222 T660 222 T720 222 T780 222 T840 222 V270 H0Z"/>
    <path class="w3" d="M0 244 Q35 234 70 244 T140 244 T210 244 T280 244 T350 244 T420 244 T490 244 T560 244 T630 244 T700 244 T770 244 T840 244 V270 H0Z"/>
  </g>
</svg></div>`;

/* Carte du parcours : une île par jeu, reliées par une route en pointillés */
function voyageCTA(G, nx, best, PF) {
  const cols = G.length <= 5 ? G.length : Math.ceil(G.length / 2);
  const nodes = G.map((g, i) => `<span class="v8-n${!nx ? ' ok' : ''}${(i + 1) % cols === 0 ? ' eol' : ''}" style="--c:${g.color};--i:${i}"><span class="v8-dot">${g.icon}</span><small>${esc(g.short || g.name)}</small></span>`).join('');
  const sub = nx ? (best != null ? `${PF.n} jeux complets · record à battre : <b>${best}</b>` : `${PF.n} jeux complets · ${PF.min}${settings.chrono ? '' : ' · sans chrono'}`)
    : 'Parcours fait ✓ · rejoue pour t’entraîner (ta série ne change pas)';
  return `<button class="cta v8-cta" id="cta" aria-label="${nx ? 'Lancer le parcours du jour' : 'Rejouer le parcours'} : ${G.map(g => g.name).join(', ')}">
    <span class="v8-top"><span class="cta-pl" aria-hidden="true">▶</span><span class="v8-t"><b>${nx ? 'Parcours du jour' : 'Rejouer le parcours'}</b><small>${sub}</small></span></span>
    <span class="v8-map" style="--cols:${cols}" aria-hidden="true">${nodes}</span></button>`;
}

/* Choix de la longueur du parcours */
function fmtPicker(done) {
  const f = parcFmt();
  return `<div class="fmt8" role="radiogroup" aria-label="Longueur du parcours">${Object.entries(PARCOURS).map(([k, v]) =>
    `<button role="radio" aria-checked="${k === f}" class="${k === f ? 'on' : ''}" data-f="${k}"><b>${v.name}</b><small>${v.n} jeux · ${v.min.replace('≈ ', '')}</small></button>`).join('')}</div>
`;
}

/* Combos : 3 bonnes réponses d'affilée ou plus → badge qui grossit (purement visuel, le score ne change pas) */
function comboFx(n, el) {
  const hud = document.querySelector('.hud'); if (!hud) return;
  let b = document.getElementById('combo8');
  if (!b) { b = document.createElement('span'); b.id = 'combo8'; b.className = 'combo8'; b.setAttribute('aria-hidden', 'true'); hud.appendChild(b); }
  if (n < 3) { if (n === 0 && b.classList.contains('on')) { b.classList.add('lost'); setTimeout(() => b.classList.remove('on', 'lost'), 450); } return; }
  b.innerHTML = `🔥<b>×${n}</b>`;
  b.classList.remove('pop', 'mega'); void b.offsetWidth;
  b.classList.add('on', 'pop'); if (n % 5 === 0) b.classList.add('mega');
  if (n % 5 === 0 && el && el.getBoundingClientRect) {
    const r = el.getBoundingClientRect(), w = document.createElement('div');
    w.className = 'combo8-word'; w.textContent = n >= 10 ? 'Inarrêtable !' : 'En feu !';
    w.style.left = (r.left + r.width / 2) + 'px'; w.style.top = (r.top - 10) + 'px';
    document.body.appendChild(w); setTimeout(() => w.remove(), 1100);
    if (typeof SFX === 'function') SFX('record');
  }
}
