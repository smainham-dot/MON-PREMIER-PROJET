// Logique pure (sans écran) : noms d'ingrédients, quantités, fusion de la liste, recherche.
(function (racine) {
  const D = typeof module !== 'undefined' ? require('./recettes.js') : racine.Donnees;

  const MOTS_VIDES = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et', 'ou', 'frai', 'fraiche']);

  // « Tomates fraîches » et « tomate » donnent la même clé.
  function cleBrute(nom) {
    return String(nom).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
      .map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).filter((m) => m && !MOTS_VIDES.has(m)).join(' ');
  }

  const CONNUS = new Map(); // clé -> { nom, rayon, poids }
  const ALIAS = new Map(); // autre nom -> clé
  const MOTS_RAYON = []; // [clé, rayon]
  for (const [nom, rayon, poids, autres] of D.INGREDIENTS) {
    const c = cleBrute(nom);
    CONNUS.set(c, { nom, rayon, poids: poids || {} });
    for (const a of [nom, ...(autres ? autres.split('|') : [])]) {
      const ca = cleBrute(a);
      if (a === nom || !ALIAS.has(ca)) ALIAS.set(ca, c);
      MOTS_RAYON.push([ca, rayon]);
    }
  }
  for (const [rayon, mots] of Object.entries(D.INDICES)) for (const m of mots.split('|')) MOTS_RAYON.push([cleBrute(m), rayon]);

  function cle(nom) {
    const c = cleBrute(nom);
    return ALIAS.get(c) || c;
  }
  const nomPropre = (nom) => {
    const connu = CONNUS.get(cle(nom));
    if (connu) return connu.nom;
    const s = String(nom).trim().replace(/\s+/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  // Rayon connu, sinon deviné : le mot reconnu le plus tôt l'emporte (« bouillon de poulet » -> épicerie).
  function rayonDe(nom) {
    const c = cle(nom);
    if (CONNUS.has(c)) return CONNUS.get(c).rayon;
    const phrase = ' ' + c + ' ';
    let trouve = null;
    for (const [mot, rayon] of MOTS_RAYON) {
      const pos = phrase.indexOf(' ' + mot + ' ');
      if (pos < 0) continue;
      if (!trouve || pos < trouve.pos || (pos === trouve.pos && mot.length > trouve.len)) trouve = { pos, len: mot.length, rayon };
    }
    return trouve ? trouve.rayon : 'autres';
  }

  // ---------- Quantités ----------
  const MASSE = { g: 1, kg: 1000 };
  const VOLUME = { ml: 1, cl: 10, l: 1000, cs: 15, cc: 5, pincee: 0.5 };
  const CUILLERES = new Set(['cs', 'cc', 'pincee']);

  const FRACTIONS = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];
  function nombre(x, dec = 2) {
    return x.toLocaleString('fr-FR', { maximumFractionDigits: dec });
  }
  function fraction(x) {
    const ent = Math.floor(x + 0.04), reste = x - ent;
    if (reste < 0.06) return nombre(ent);
    for (const [v, s] of FRACTIONS) if (Math.abs(reste - v) < 0.045) return ent ? ent + ' ' + s : s;
    return nombre(x, 1);
  }
  const avecUnite = (n, x, u) => {
    const lib = D.UNITES[u] || ['', ''];
    return u ? n + ' ' + (x >= 2 ? lib[1] : lib[0]) : n;
  };

  // Quantité telle qu'on la lit dans une recette.
  function formatQte(q, u) {
    if (q == null || !(q > 0)) return '';
    if (u === 'g' || u === 'ml') {
      if (q >= 1000) return nombre(q / 1000) + (u === 'g' ? ' kg' : ' L');
      return nombre(q >= 100 ? Math.round(q / 5) * 5 : q >= 10 ? Math.round(q) : q, 1) + ' ' + u;
    }
    if (u === 'kg' || u === 'l') return q < 1 ? formatQte(q * 1000, u === 'kg' ? 'g' : 'ml') : nombre(q) + ' ' + D.UNITES[u][0];
    if (u === 'cl') return nombre(q, 1) + ' cl';
    if (u === 'cs' && q < 0.5) return formatQte(q * 3, 'cc');
    if (u === 'cc' && q < 0.24) return '1 pincée';
    if (u === 'pincee') q = Math.max(1, Math.round(q));
    return avecUnite(fraction(q), q, u);
  }

  // À l'achat on arrondit toujours vers le haut (petite tolérance pour les erreurs de calcul).
  const haut = (x, pas) => Math.ceil(x / pas - 1e-6) * pas;
  function poidsAchat(g) {
    if (g >= 1000) return nombre(haut(g, 50) / 1000) + ' kg';
    return nombre(haut(g, g >= 100 ? 10 : g >= 20 ? 5 : 1)) + ' g';
  }
  function volumeAchat(ml, cuilleres, connu) {
    if (!cuilleres || ml > 300) {
      return ml >= 1000 ? nombre(haut(ml, 50) / 1000) + ' L' : nombre(haut(ml, ml >= 100 ? 10 : 5)) + ' ml';
    }
    if (ml <= 1.5) return avecUnite(String(haut(ml, 0.5) * 2), ml * 2, 'pincee');
    if (ml < 15) { const n = haut(ml / 5, 0.5); return avecUnite(fraction(n), n, 'cc'); }
    const n = haut(ml / 15, 0.5);
    const d = connu && connu.poids.ml;
    const env = !d ? '' : connu.rayon === 'epicerie' ? ` (≈ ${poidsAchat(ml * d)})` : ` (≈ ${nombre(haut(ml, 5))} ml)`;
    return avecUnite(fraction(n), n, 'cs') + env;
  }

  // Additionne des lignes d'un même ingrédient : « 3 tomates » + « 500 g » -> un seul total.
  function totalAchat(lignes, connu) {
    const poids = connu ? connu.poids : {};
    const dim = new Map(); // 'g', 'ml' ou l'unité elle-même
    let cuilleres = true;
    for (const { q, u } of lignes) {
      if (q == null || !(q > 0)) continue;
      const d = u in MASSE ? 'g' : u in VOLUME ? 'ml' : u;
      if (d === 'ml' && !CUILLERES.has(u)) cuilleres = false;
      dim.set(d, (dim.get(d) || 0) + q * (MASSE[u] || VOLUME[u] || 1));
    }
    if (!dim.size) return '';
    if (dim.size > 1) {
      // On ramène au poids tout ce qui est convertible ; le reste est affiché à la suite.
      const conv = [...dim].filter(([d]) => d === 'g' || poids[d]);
      if (conv.length > 1) {
        const g = conv.reduce((s, [d, v]) => s + v * (d === 'g' ? 1 : poids[d]), 0);
        for (const [d] of conv) dim.delete(d);
        // Sans pesée d'origine, on garde l'unité d'achat naturelle (la première connue).
        const pref = conv.some(([d]) => d === 'g') ? 'g' : Object.keys(poids)[0];
        dim.set(pref, (dim.get(pref) || 0) + (pref === 'g' ? g : g / poids[pref]));
      }
    }
    return [...dim].map(([d, v]) => {
      if (d === 'g') return poidsAchat(v);
      if (d === 'ml') return volumeAchat(v, cuilleres, connu);
      const n = Math.max(1, haut(v - 0.1, 1)), g = d === '' && poids[''] * n;
      return avecUnite(nombre(n), n, d) + (g >= 100 && connu.rayon !== 'boucherie' ? ` (≈ ${poidsAchat(g)})` : '');
    }).join(' + ');
  }

  // Lignes brutes { nom, q, u, rayon, pour, manuel } -> articles uniques.
  function fusionner(lignes) {
    const groupes = new Map();
    for (const l of lignes) {
      const c = cle(l.nom);
      if (!c) continue;
      if (!groupes.has(c)) groupes.set(c, { cle: c, nom: nomPropre(l.nom), rayon: l.rayon || rayonDe(l.nom), lignes: [], pour: [], manuel: false });
      const g = groupes.get(c);
      g.lignes.push(l);
      if (l.manuel) g.manuel = true;
      if (l.pour && !g.pour.includes(l.pour)) g.pour.push(l.pour);
    }
    return [...groupes.values()].map(({ lignes: ls, ...g }) => ({ ...g, qte: totalAchat(ls, CONNUS.get(g.cle)) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }

  function lignesDuPlanning(planning, recettes) {
    const parId = new Map(recettes.map((r) => [r.id, r]));
    const lignes = [];
    for (const repas of Object.values(planning)) {
      const r = parId.get(repas.r);
      if (!r) continue;
      for (const ing of r.ingredients) {
        lignes.push({ nom: ing.nom, q: ing.q == null ? null : (ing.q * repas.p) / r.portions, u: ing.u, rayon: ing.rayon || rayonDe(ing.nom), pour: r.titre });
      }
    }
    return lignes;
  }

  // « 500g de crevettes », « 2 bottes de menthe », « 3 oignons », « éponges »
  const UNITE_TEXTE = [
    ['kg', 'kg|kilos?'], ['g', 'g|gr|grammes?'], ['ml', 'ml'], ['cl', 'cl'], ['l', 'l|litres?'],
    ['cs', 'cs|cas|c\\. ?à ?s\\.?|c\\. à soupe|cuill[eè]res? à soupe'], ['cc', 'cc|cac|c\\. ?à ?c\\.?|c\\. à café|cuill[eè]res? à café'],
    ['pincee', 'pinc[ée]es?'], ['gousse', 'gousses?'], ['botte', 'bottes?|bouquets?'], ['brin', 'brins?'], ['feuille', 'feuilles?'],
    ['tranche', 'tranches?'], ['boite', 'bo[iî]tes?'], ['sachet', 'sachets?'],
  ];
  function lireArticle(texte) {
    const t = String(texte).trim().replace(/\s+/g, ' ');
    const m = t.match(/^(\d+(?:[.,]\d+)?)\s*(.+)$/);
    if (!m) return { nom: t, q: null, u: '' };
    let reste = m[2], u = '';
    for (const [code, motif] of UNITE_TEXTE) {
      const mu = reste.match(new RegExp(`^(?:${motif})(?=\\s)`, 'i'));
      if (mu) { u = code; reste = reste.slice(mu[0].length); break; }
    }
    return { nom: reste.trim().replace(/^(?:de |d['’])\s*/i, ''), q: parseFloat(m[1].replace(',', '.')), u };
  }

  // Classe les recettes selon ce qu'on a. Épices et huiles comptent à part : on les a souvent déjà.
  function chercher(recettes, aCle) {
    const res = [];
    for (const recette of recettes) {
      const vus = new Set(), presents = [], manque = [], manqueEpices = [];
      for (const ing of recette.ingredients) {
        const c = cle(ing.nom);
        if (vus.has(c)) continue;
        vus.add(c);
        const ok = aCle(c) || (ing.alt || []).some((a) => aCle(cle(a)));
        const epice = (ing.rayon || rayonDe(ing.nom)) === 'epices';
        if (ok) { if (!epice) presents.push(ing.nom); } else (epice ? manqueEpices : manque).push(ing.nom);
      }
      if (presents.length) res.push({ recette, presents, manque, manqueEpices, score: presents.length / (presents.length + manque.length) });
    }
    return res.sort((a, b) => b.score - a.score || a.manque.length - b.manque.length || a.manqueEpices.length - b.manqueEpices.length);
  }

  function texteListe(articles) {
    const blocs = [];
    for (const [code, titre] of D.RAYONS) {
      const l = articles.filter((a) => a.rayon === code);
      if (l.length) blocs.push(titre.toUpperCase() + '\n' + l.map((a) => `- ${a.nom}${a.qte ? ' : ' + a.qte : ''}`).join('\n'));
    }
    return 'LISTE DE COURSES\n\n' + blocs.join('\n\n');
  }

  const C = { cle, nomPropre, rayonDe, formatQte, fusionner, lignesDuPlanning, lireArticle, chercher, texteListe, CONNUS };
  if (typeof module !== 'undefined') module.exports = C; else racine.Courses = C;
})(this);
