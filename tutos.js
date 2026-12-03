'use strict';
/* =========================================================
   MindSprint — consignes, exemples illustrés et essais guidés
   (textes : rédacteur-pédagogue du groupe d'étude)
   ========================================================= */

const exTile = (inner, label, ok) =>
  `<div class="ex-tile ${ok === true ? 'good' : ok === false ? 'bad' : ''}">${inner}<span class="ex-lab">${ok === true ? '✓ ' : ok === false ? '✗ ' : ''}${label}</span></div>`;
const lamp = cls => `<div class="ex-lamp ${cls}"></div>`;
const stoneEx = (v, ok) => `<span class="ex-stone ${ok ? 'good' : ''}">${v}</span>`;
const dots = (n, r, W = 90, H = 80, seed = 3) => {
  const rng = makeRng(seed + n); const pts = scatter(rng, n, W, H, r + 3, r * 2.3);
  return `<svg viewBox="0 0 ${W} ${H}" class="ex-dots">${pts.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="#E8FF7A" stroke="#B7E000" stroke-width="1.5"/>`).join('')}</svg>`;
};
const miniShape = (s, k, extra = '') => `<span class="ex-shape ${extra}">${shapeSVG(s, COLORS[k].h)}</span>`;
const L_SHAPE = [[0, 0], [0, 1], [0, 2], [1, 2]];

const TUTOS = {
  bateaux: {
    but: 'Bateaux oui, requins non !',
    rules: {
      base: ['Touche l’eau dès qu’un bateau ⛵ apparaît.', 'Ne touche rien quand c’est un requin 🦈.', 'Touche n’importe où dans l’eau, pas besoin de viser.'],
      E: ['Garde l’œil partout : les images changent de place.']
    },
    ex: () => exTile('<span class="ex-emo">⛵</span>', 'Touche l’eau', true) + exTile('<span class="ex-emo">🦈</span>', 'Laisse passer', false),
    legend: () => 'Un bateau → touche l’eau, même à côté. Un requin → ne touche rien, même si tu es lancé.',
    oops: 'C’était un requin : laisse-le passer sans toucher.',
    goal: 4
  },
  vent: {
    but: 'Suis la pointe de la flèche',
    rules: {
      base: ['Regarde vers où pointe la flèche.', 'Touche ce côté-là de l’écran.', 'Oublie l’endroit où la flèche est posée.'],
      E: ['Vois-tu la lune 🌙 ? Touche alors le côté où est la flèche.']
    },
    ex: l => `<div class="ex-halves"><div class="ex-half">${arrowSVG(1, '#00A6C8')}${l === 'E' ? '' : ''}</div><div class="ex-half good"><span class="ex-lab">✓ Touche ici</span></div></div>`
      + (l === 'E' ? `<div class="ex-halves"><div class="ex-half good">${arrowSVG(1, '#00A6C8')}<span class="ex-moon">🌙</span><span class="ex-lab">✓ Avec la lune : ici</span></div><div class="ex-half"></div></div>` : ''),
    legend: l => 'La flèche est à gauche mais elle pointe à droite → touche à DROITE.' + (l === 'E' ? ' Avec la lune, on touche le côté où se trouve la flèche.' : ''),
    oops: 'Suis la pointe de la flèche, pas sa place.',
    goal: 4
  },
  constellation: {
    but: 'Trouve l’étoile du modèle',
    rules: {
      base: ['Regarde le modèle sur la carte du haut.', 'Cherche la même forme ET la même couleur.', 'Touche-la vite, sans tapoter au hasard.'],
      N: ['Méfie-toi des sosies : bonne forme ou bonne couleur, pas les deux.'],
      E: ['Méfie-toi des sosies : bonne forme ou bonne couleur, pas les deux.', 'Une étoile penchée reste la même.']
    },
    ex: () => `<div class="ex-target">Trouve : ${miniShape(2, 1)} triangle orange</div><div class="ex-sky">${miniShape(2, 0, 'x')}${miniShape(2, 1, 'good')}${miniShape(3, 1, 'x')}${miniShape(0, 2)}</div>`,
    legend: () => 'Il faut les deux à la fois : triangle ET orange. Les autres n’ont au mieux qu’un seul point commun.',
    oops: 'Il faut la même forme ET la même couleur que le modèle.',
    goal: 3
  },
  gue: {
    but: 'Touche la pierre du bon résultat',
    rules: {
      base: ['Calcule l’opération écrite au-dessus de la rivière.', 'Touche la pierre qui porte le résultat.', 'Ne devine pas : une erreur casse ta série.'],
      N: ['Vois-tu un ? Trouve le nombre caché, pas le total.'],
      E: ['Fais × et ÷ avant + : 3 + 4 × 2 = 11.']
    },
    ex: l => l === 'E' ? `<div class="ex-op">3 + 4 × 2 = ?</div><div class="ex-stones">${stoneEx(11, 1)}${stoneEx(14)}${stoneEx(12)}</div>`
      : l === 'N' ? `<div class="ex-op">8 + ? = 13</div><div class="ex-stones">${stoneEx(5, 1)}${stoneEx(12)}${stoneEx(6)}</div>`
        : `<div class="ex-op">7 + 5 = ?</div><div class="ex-stones">${stoneEx(2)}${stoneEx(12, 1)}${stoneEx(13)}</div>`,
    legend: l => l === 'E' ? 'D’abord 4 × 2 = 8, puis 3 + 8 = 11. Le 14 est un piège.' : l === 'N' ? 'Le ? cache un nombre : 8 + 5 = 13, donc on touche 5.' : '7 + 5 = 12 → touche la pierre 12. Cinq bonnes réponses d’affilée donnent un bonus.',
    oops: 'Pas tout à fait : refais le calcul calmement.',
    goal: 3
  },
  lucioles: {
    but: 'Où y en avait-il le plus ?',
    rules: { base: ['Regarde bien : les lucioles se cachent très vite.', 'Touche le côté où il y en avait le plus.', 'Juge le nombre, pas la taille : les grosses trompent.'] },
    ex: () => `<div class="ex-banks"><div class="ex-bank">${dots(8, 7)}</div><div class="ex-bank good">${dots(12, 4)}<span class="ex-lab">✓ Plus nombreuses</span></div></div>`,
    legend: () => 'À gauche elles sont plus grosses, mais à droite il y en a plus → touche à DROITE. Pas le temps de compter : fais confiance à ton coup d’œil.',
    oops: 'Il y en avait plus de l’autre côté. Regarde le nombre, pas la taille.',
    goal: 3
  },
  phares: {
    but: 'Rallume les phares dans l’ordre',
    rules: {
      base: ['Regarde les phares s’allumer l’un après l’autre.', 'Attends « À toi ! », puis touche-les dans le même ordre.', 'Ne touche pas pendant la démonstration.'],
      E: ['Ignore les éclats rouges : ce sont de faux signaux.']
    },
    ex: l => `<div class="ex-map"><span class="ex-bc" style="left:14%;top:30%">1</span><span class="ex-bc" style="left:62%;top:18%">2</span><span class="ex-bc" style="left:44%;top:66%">3</span><span class="ex-bc off" style="left:82%;top:62%"></span><span class="ex-bc off" style="left:20%;top:74%"></span>${l === 'E' ? '<span class="ex-bc red" style="left:84%;top:22%">✗</span>' : ''}</div>`,
    legend: l => 'Ils se sont allumés dans l’ordre 1, 2, 3 → touche-les dans le même ordre. La série s’allonge à chaque réussite.' + (l === 'E' ? ' Le rouge est un faux signal.' : ''),
    oops: 'Raté : regarde bien l’ordre, la série recommence.',
    goal: 1
  },
  collier: {
    but: 'Trouve le coquillage qui suit',
    rules: {
      base: ['Cherche le motif qui se répète : forme, couleur ou nombre de points.', 'Touche le coquillage qui continue le motif, à la place du ?.', 'Une erreur ? Mèche te donne un indice pour le collier suivant.'],
      N: ['Deux choses peuvent changer en même temps.'], E: ['Les trois peuvent changer en même temps.']
    },
    ex: () => `<div class="ex-neck">${[0, 1, 0, 1].map(k => `<span class="ex-bead">${beadSVG({ shape: k ? 2 : 0, color: k ? 1 : 0, dots: 2 })}</span>`).join('')}<span class="ex-q">?</span></div><div class="ex-row">${[[0, 0, true], [2, 1, false], [0, 1, false]].map(([sh, co, ok]) => `<span class="ex-bead big ${ok ? 'good' : ''}">${beadSVG({ shape: sh, color: co, dots: 2 })}</span>`).join('')}</div>`,
    legend: () => 'Le motif se répète : rond bleu, triangle orange, rond bleu, triangle orange… donc un rond bleu ensuite. Les points ne bougent pas.',
    oops: 'Regarde ce qui change d’un coquillage à l’autre : forme, couleur, points.',
    goal: 2
  },
  recif: {
    but: 'Le même récif, juste tourné',
    rules: {
      base: ['Observe bien la forme du récif modèle.', 'Touche le même récif, tourné dans un autre sens.', 'Repère un coin particulier et cherche-le partout.'],
      N: ['Écarte les récifs « miroir » : ils sont retournés, pas tournés.'], E: ['Écarte les récifs « miroir » : ils sont retournés, pas tournés.']
    },
    ex: l => `<div class="ex-reef"><span class="ex-model">${PX.svg(L_SHAPE, '#FF6F59', 3)}<em>Modèle</em></span><span class="ex-opt good">${PX.svg(PX.rotN(L_SHAPE, 1), '#FF9F80', 3)}<em>✓ Tourné</em></span>${l !== 'F' ? `<span class="ex-opt bad">${PX.svg(PX.mir(L_SHAPE), '#FF9F80', 3)}<em>✗ Miroir</em></span>` : `<span class="ex-opt bad">${PX.svg([[0, 0], [1, 0], [2, 0], [1, 1]], '#FF9F80', 3)}<em>✗ Autre forme</em></span>`}</div>`,
    legend: l => 'Si on fait tourner le modèle, il se pose exactement sur la bonne réponse.' + (l !== 'F' ? ' Le miroir ressemble, mais même en le tournant il ne colle jamais (comme ta main gauche et ta main droite).' : ''),
    oops: 'Fais tourner le modèle dans ta tête et compare case par case.',
    goal: 2
  },
  courants: {
    but: 'Où la barque va-t-elle accoster ?',
    rules: {
      base: ['Pars de la case où se trouve la barque ⛵.', 'Suis chaque flèche, case après case, avec les yeux.', 'Touche l’île 🏝️ où la barque sort de la grille.'],
      E: ['Sur un tourbillon 🌀, fais tourner la flèche d’un quart de tour ↻.']
    },
    ex: l => {
      const D = [[1, 3, 2], [1, 2, 0], [0, 1, 1]], path = { '0,0': 1, '1,0': 2, '1,1': 2, '1,2': 1, '2,2': 1 };
      let h = '<div class="ex-grid">';
      for (let y = -1; y <= 3; y++) for (let x = -1; x <= 3; x++) {
        const inner = x >= 0 && y >= 0 && x < 3 && y < 3, k = x + ',' + y;
        if (inner) { const wh = l === 'E' && k === '1,1'; h += `<span class="ex-c ${k in path ? 'p' : ''} ${k === '0,0' ? 's' : ''}">${arrowSVG(wh ? 1 : k in path ? path[k] : D[y][x], '#fff')}${k === '0,0' ? '<b>⛵</b>' : ''}${wh ? '<b class="wh">🌀</b>' : ''}</span>`; }
        else if (k === '3,2') h += '<span class="ex-i good">🏝️</span>';
        else if (k === '1,-1' || k === '-1,2') h += '<span class="ex-i">🏝️</span>';
        else h += '<span></span>';
      }
      return h + '</div>';
    },
    legend: l => 'La flèche sous la barque compte : → ↓ ↓ → → la barque sort à droite, en bas. Les flèches hors du chemin ne servent à rien.' + (l === 'E' ? ' Ici le tourbillon 🌀 fait tourner sa flèche d’un quart de tour : → devient ↓.' : ''),
    oops: 'Suis le chemin pas à pas depuis la barque, sans sauter de case.',
    goal: 1
  },
  cabines: {
    but: 'Range chaque animal à sa place',
    rules: {
      base: ['Lis tous les indices avant de placer un animal.', 'Touche un animal, puis la cabine où il va.', 'Tout est rangé ? Vérifie, puis touche « Valider ».', 'Bloqué ? « 💡 Indice » place un animal (une fois par énigme).'],
      N: ['Attention aux indices qui disent où l’animal n’est PAS.'], E: ['Attention aux indices qui disent où l’animal n’est PAS.']
    },
    ex: () => `<div class="ex-clue">Le 🐱 chat est dans la cabine tout à gauche.</div><div class="ex-clue">Le 🐶 chien est quelque part à gauche du 🐰 lapin.</div><div class="ex-cabs"><span>🐱<em>1</em></span><span>🐶<em>2</em></span><span>🐰<em>3</em></span></div>`,
    legend: () => 'Le chat va tout à gauche, en 1. Le chien doit être avant le lapin : chien en 2, lapin en 3. « Juste à côté » = collé ; « quelque part à gauche » = avant, collé ou pas. Pour changer d’avis, touche l’animal dans sa cabine.',
    oops: 'Un indice n’est pas respecté : relis-les un par un.',
    goal: 1
  },
  mouettes: {
    but: 'Devine la règle de tri secrète',
    rules: {
      base: ['Touche le panier où va la carte de la mouette.', 'Un ✓ ? Garde ta règle. Un ✗ ? Change de règle.', 'La règle secrète (couleur, forme ou nombre) change en cours de partie.'],
      F: ['Un message te prévient quand la règle change.'], N: ['Personne ne te prévient du changement : écoute les ✗.'], E: ['Personne ne te prévient du changement : lâche vite l’ancienne règle.']
    },
    ex: () => `<div class="ex-sort"><span class="ex-card">${shapeSVG(1, COLORS[0].h)}${shapeSVG(1, COLORS[0].h)}${shapeSVG(1, COLORS[0].h)}</span><div class="ex-baskets"><span>${shapeSVG(0, COLORS[0].h)}<em>si COULEUR</em></span><span>${shapeSVG(1, COLORS[1].h)}${shapeSVG(1, COLORS[1].h)}<em>si FORME</em></span><span>${shapeSVG(2, COLORS[2].h)}${shapeSVG(2, COLORS[2].h)}${shapeSVG(2, COLORS[2].h)}<em>si NOMBRE</em></span></div></div>`,
    legend: () => 'Trois carrés bleus : bleu comme le panier 1, carré comme le 2, trois comme le 3. Seuls ✓ et ✗ te disent quelle règle est la bonne.',
    oops: '✗ : ta règle ne marche pas. Essaie de trier autrement (couleur, forme ou nombre).',
    goal: 4
  },
  crabes: {
    but: 'Attrape les crabes avant qu’ils filent',
    rules: {
      base: ['Des crabes sortent de leurs trous dans le sable.', 'Touche-les vite, avant qu’ils redescendent.', 'Toucher un trou vide ne coûte rien.'],
      N: ['Touche seulement la couleur du drapeau.', 'Le drapeau change parfois : jette-lui un œil.'],
      E: ['Touche seulement la couleur du drapeau.', 'Le drapeau change parfois : jette-lui un œil.', 'Plusieurs crabes peuvent sortir en même temps.']
    },
    ex: l => l === 'F' ? exTile(`<span class="ex-crab">${crabSVG(0)}</span>`, 'Touche-le vite', true) + exTile('<span class="ex-hole"></span>', 'Trou vide : rien', null)
      : `<div class="ex-target">Drapeau : ${flagHTML(0)}</div>` + exTile(`<span class="ex-crab">${crabSVG(0)}</span>`, 'Rouge : touche', true) + exTile(`<span class="ex-crab">${crabSVG(1)}</span>`, 'Bleu : laisse', false),
    legend: l => l === 'F' ? 'Un crabe sort → touche-le avant qu’il se cache. Plus tu es rapide, plus tu en attrapes.' : 'Le drapeau dit « rouges » → touche les crabes rouges (avec le rond blanc), laisse les autres.',
    oops: 'Regarde le drapeau : touche seulement les crabes de sa couleur.',
    goal: 4
  },
  bulles: {
    but: 'Trouve les bulles qui font le compte',
    rules: {
      base: ['L’ardoise montre le total à atteindre.', 'Touche 2 bulles dont la somme fait ce total.', 'Une bulle touchée par erreur ? Touche-la encore pour l’enlever.'],
      E: ['Ici il faut 3 bulles (les deux premières fois, 2 seulement).']
    },
    ex: l => l === 'E' ? `<div class="ex-op">? + ? + ? = 15</div><div class="ex-stones">${['4', '9', '6', '5', '8'].map(v => `<span class="ex-bub ${['4', '6', '5'].includes(v) ? 'good' : ''}">${v}</span>`).join('')}</div>`
      : `<div class="ex-op">? + ? = 12</div><div class="ex-stones">${['3', '5', '9', '7', '2'].map(v => `<span class="ex-bub ${v === '5' || v === '7' ? 'good' : ''}">${v}</span>`).join('')}</div>`,
    legend: l => l === 'E' ? '4 + 6 + 5 = 15 → touche ces trois bulles, dans n’importe quel ordre.' : '5 + 7 = 12 → touche la bulle 5 puis la bulle 7 (l’ordre n’a pas d’importance). Un seul couple marche à chaque fois.',
    oops: 'Le total n’est pas bon : additionne les bulles choisies et compare à l’ardoise.',
    goal: 3
  },
  mystere: {
    but: 'Devine l’image avant qu’elle se dévoile',
    rules: {
      base: ['Des carreaux cachent une image et disparaissent un à un.', 'Touche la bonne réponse dès que tu l’as reconnue.', 'Plus tu réponds tôt, plus tu gagnes de points.'],
      N: ['Parfois, les 4 réponses sont de la même famille : regarde bien.'], E: ['Les 4 réponses sont toujours de la même famille.']
    },
    ex: () => `<div class="ex-myst"><span class="ex-emo big">🦒</span><span class="ex-tiles">${Array.from({ length: 16 }, (_, i) => `<i class="${[0, 2, 3, 5, 6, 9, 12, 13, 15].includes(i) ? '' : 'off'}"></i>`).join('')}</span></div><div class="ex-row">${['Girafe', 'Zèbre', 'Hibou', 'Tortue'].map((w, i) => `<span class="ex-word ${i === 0 ? 'good' : ''}">${w}</span>`).join('')}</div>`,
    legend: () => 'On voit déjà un long cou tacheté : c’est la girafe ! Pas besoin d’attendre que tout soit dévoilé.',
    oops: 'Pas celle-là. Regarde les morceaux déjà visibles : forme, couleurs, détails.',
    goal: 2
  },
  vitraux: {
    but: 'Complète le vitrail du phare',
    rules: {
      base: ['Regarde chaque ligne de gauche à droite.', 'Trouve ce qui change : la forme, la couleur ou le nombre.', 'Choisis la pièce qui respecte toutes les règles.'],
      N: ['Trois choses changent : la forme par ligne, la couleur en diagonale et le nombre par colonne. Vérifie-les une à une.'], E: ['Les trois choses changent : avance règle par règle.']
    },
    ex: () => `<div class="ex-vit">${[[0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [1, 3], [2, 1], [2, 2], null].map(v => v ? `<span>${vitralCell({ shape: v[0], color: 0, count: v[1] }).replace('class="vc', 'class="vc mini')}</span>` : '<span class="q">?</span>').join('')}</div><div class="ex-row"><span class="ex-word good">${vitralCell({ shape: 2, color: 0, count: 3 }).replace('class="vc', 'class="vc mini')}</span><span class="ex-word">${vitralCell({ shape: 2, color: 0, count: 2 }).replace('class="vc', 'class="vc mini')}</span></div>`,
    legend: () => 'Chaque ligne a sa forme (ronds, carrés, triangles) et le nombre augmente de gauche à droite : 1, 2, 3. Il manque donc 3 triangles.',
    oops: 'Vérifie chaque règle : la forme de la ligne, la couleur, puis le nombre.',
    goal: 2
  },
  suites: {
    but: 'Trouve le nombre qui suit',
    rules: {
      base: ['Regarde comment on passe d’une bouée à la suivante.', 'Applique la même règle pour trouver le nombre caché.', 'Ça peut être +, −, × ou deux règles qui alternent.'],
      E: ['Ici, les règles sont plus rusées : carrés, doubles, additions des deux précédents…']
    },
    ex: () => `<div class="ex-row">${[3, 5, 7, 9, 11].map(v => `<span class="ex-buoy">${v}</span>`).join('')}<span class="ex-buoy q">?</span></div><div class="ex-row"><span class="ex-word good">13</span><span class="ex-word">12</span><span class="ex-word">15</span></div>`,
    legend: () => '+2 à chaque fois : 3, 5, 7, 9, 11… donc 13.',
    oops: 'Calcule l’écart entre deux bouées voisines, puis vérifie qu’il marche partout.',
    goal: 2
  },
  boutique: {
    but: 'Paie le prix exact',
    rules: {
      base: ['Lis le prix sur l’étiquette.', 'Touche les pièces et billets pour faire exactement ce prix.', 'Trop payé ? Le comptoir se vide et tu recommences.'],
      E: ['Bonus si tu utilises le moins de pièces possible.']
    },
    ex: l => `<div class="ex-op">🍦 ${l === 'F' ? '7 €' : '3,70 €'}</div><div class="ex-row">${(l === 'F' ? ['5 €', '2 €'] : ['2 €', '1 €', '50 c', '20 c']).map(v => `<span class="ex-coin">${v}</span>`).join('<b>+</b>')}</div>`,
    legend: l => l === 'F' ? '5 € + 2 € = 7 € : le compte est juste !' : '2 € + 1 € + 50 c + 20 c = 3,70 € : le compte est juste !',
    oops: 'Trop payé ! Commence par les grosses pièces, puis complète avec les petites.',
    goal: 3
  }  ,
  pont: {
    but: 'Repère ce qui a changé sur le pont',
    rules: {
      base: ['Regarde bien chaque objet et sa place.', 'Le rideau tombe, puis remonte.', 'Touche la case qui a changé.'],
      F: ['Un objet a été remplacé par un autre.'],
      N: ['Un objet a été remplacé… ou un nouvel objet est apparu sur une case vide.'],
      E: ['Deux objets ont échangé leur place : touche l’un des deux.']
    },
    ex: l => {
      const A = ['⚓', '🦜', '', '🔔', '', '🐚'], B = A.slice();
      let k;
      if (l === 'E') { B[0] = '🐚'; B[5] = '⚓'; k = [0, 5]; } else if (l === 'N') { B[2] = '🎩'; k = [2]; } else { B[1] = '🍌'; k = [1]; }
      const g = (arr, mark) => `<span class="ex-deck">${arr.map((v, i) => `<i class="${mark && k.includes(i) ? 'good' : ''}">${v}</i>`).join('')}</span>`;
      return `<div class="ex-row ex-pont">${g(A)}<b>→</b>${g(B, true)}</div>`;
    },
    legend: l => l === 'E' ? 'L’ancre et le coquillage ont échangé leur place : touche l’un des deux.'
      : l === 'N' ? 'Un chapeau est apparu sur une case qui était vide : touche-la.' : 'Le perroquet a été remplacé par une banane : touche sa case.',
    oops: 'Pas cette case. Avant que le rideau tombe, regarde chaque objet et sa place.',
    goal: 2
  },
  maree: {
    but: 'Arrête la marée pile à l’heure',
    rules: {
      base: ['Lis combien de secondes il faut attendre.', 'Touche une fois pour lancer, compte dans ta tête.', 'Touche encore quand tu penses que c’est l’heure.'],
      F: ['Le sablier se montre au début : regarde à quelle vitesse il coule.'],
      E: ['Des petites bêtes passent : ne te laisse pas distraire.']
    },
    ex: l => {
      const T = l === 'F' ? 3 : l === 'N' ? 6 : 9, s = l === 'F' ? '3,2' : l === 'N' ? '5,7' : '9,4', gap = l === 'F' ? '+0,2 s trop tard' : l === 'N' ? '−0,3 s trop tôt' : '+0,4 s trop tard';
      return `<div class="ex-op">Arrête après ${T} secondes</div><div class="ex-row"><span class="ex-word">1. Touche : c’est parti</span><b>→</b><span class="ex-word good">2. Touche : ${s} s</span></div><p class="ex-gap">${gap} · très bien !</p>`;
    },
    legend: () => 'Plus tu t’arrêtes près du temps demandé, plus tu gagnes de points. Un écart très petit (5 % ou moins) donne 100 points.',
    oops: 'Un peu loin du compte. Compte calmement « un crocodile, deux crocodiles… » et touche au bon moment.',
    goal: 2
  },
  filet: {
    but: 'Retrouve les poissons du filet',
    rules: {
      base: ['Des poissons brillent un court instant.', 'Quand ils disparaissent, touche les cases où ils étaient.', 'Deux erreurs et le filet remonte.'],
      E: ['Ne touche pas la case du crabe : c’est une erreur.']
    },
    ex: l => {
      const f = [0, 4, 8], cr = l === 'E' ? 6 : -1, cell = (i, on) => `<i class="${on && f.includes(i) ? 'on' : ''}${on && i === cr ? ' cr' : ''}">${on && f.includes(i) ? FISH_SVG : on && i === cr ? crabSVG(0) : ''}</i>`;
      return `<div class="ex-row"><span class="ex-net">${Array.from({ length: 9 }, (_, i) => cell(i, true)).join('')}</span><b>→</b><span class="ex-net">${Array.from({ length: 9 }, (_, i) => `<i class="${f.includes(i) ? 'good' : ''}">${f.includes(i) ? '✓' : ''}</i>`).join('')}</span></div>`;
    },
    legend: l => 'Les poissons étaient en diagonale : touche ces trois cases, dans n’importe quel ordre. Filet plein ? Un poisson de plus à la manche suivante.' + (l === 'E' ? ' Le crabe, lui, il faut l’éviter.' : ''),
    oops: 'Pas de poisson ici. Essaie de voir la forme que dessinent les poissons.',
    goal: 5
  },
  enigmes: {
    but: 'La réponse est sous tes yeux',
    rules: {
      base: ['Lis toute la question, lentement.', 'Cherche le piège : la réponse est écrite ou visible.', 'Touche la bonne réponse, puis lis l’explication.'],
      E: ['Ici, les pièges sont vicieux : vérifie avant de toucher.']
    },
    ex: () => `<div class="ex-op ex-q">Combien de lettres dans le mot OCÉAN ?</div><div class="ex-row"><span class="ex-word good">5</span><span class="ex-word">4</span><span class="ex-word">6</span><span class="ex-word">7</span></div>`,
    legend: () => 'O-C-É-A-N : 5 lettres. Pas besoin de savoir des choses : il suffit de bien regarder.',
    oops: 'Relis la question mot à mot : la réponse s’y trouve.',
    goal: 2
  }
};
/* Les 3 manches du quiz de la vigie (culture générale) partagent la même consigne */
QUIZ_M.forEach(m => {
  TUTOS[m.id] = {
    but: 'Ce que tu as appris, ici et là',
    rules: {
      base: ['Lis la question, puis touche la bonne réponse parmi les 4.', 'Une explication suit chaque réponse : on apprend en jouant.', 'Ici, ce sont tes connaissances qui comptent, pas ta vitesse.'],
      F: ['Questions faciles, pour les curieux de tous âges.'], E: ['Questions plus pointues : prends le temps de réfléchir.']
    },
    ex: () => `<div class="ex-op ex-q">Combien de pattes a une araignée ?</div><div class="ex-row"><span class="ex-word good">8</span><span class="ex-word">6</span><span class="ex-word">10</span><span class="ex-word">4</span></div>`,
    legend: () => 'Les araignées ont 8 pattes (les insectes, 6). Tu ne savais pas ? Pas grave : l’explication te l’apprend.',
    oops: 'Pas cette fois : lis l’explication, elle t’aidera la prochaine fois.',
    goal: 2
  };
});

function tutoRules(id, lvl) {
  const T = TUTOS[id], r = T.rules;
  return [...r.base, ...(r[lvl] || [])];
}
