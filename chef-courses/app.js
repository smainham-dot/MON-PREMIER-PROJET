(function () {
  'use strict';
  const { RAYONS, CATEGORIES, UNITES, INGREDIENTS, RECETTES } = window.Donnees;
  const C = window.Courses;
  const CLE = 'chef-courses:v1';
  const JOURS = [['lun', 'Lundi'], ['mar', 'Mardi'], ['mer', 'Mercredi'], ['jeu', 'Jeudi'], ['ven', 'Vendredi'], ['sam', 'Samedi'], ['dim', 'Dimanche']];
  const MOMENTS = [['midi', 'Midi'], ['soir', 'Soir']];
  const PORTIONS_MAX = 50;

  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const vue = $('#vue'), dialogue = $('#dialogue');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const nomSlot = (s) => { const [j, m] = s.split('-'); return `${JOURS.find((x) => x[0] === j)[1]} ${MOMENTS.find((x) => x[0] === m)[1].toLowerCase()}`; };
  const duree = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`);

  // ---------- Données : tout ce qui entre (stockage, import) est vérifié ----------
  const texte = (x, max) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
  const borne = (x, min, max, def) => { const n = Number(x); return x !== null && x !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
  const entier = (...a) => Math.round(borne(...a));
  const objet = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const liste = (x) => (Array.isArray(x) ? x : []);
  const rayonValide = (r) => (RAYONS.some((x) => x[0] === r) ? r : undefined);
  const uniteValide = (u) => (typeof u === 'string' && Object.hasOwn(UNITES, u) ? u : '');
  const FORMES = ['grain', 'lentille', 'pois', 'morceau', 'feuille', 'ruban', 'baton', 'cube', 'rondelle', 'oeuf', 'poisson', 'grandpoisson', 'crevette', 'haricot'];
  const couleur = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : null);

  function recettePropre(r) {
    r = objet(r);
    const titre = texte(r.titre, 120);
    if (!titre) return null;
    const ingredients = liste(r.ingredients).map((i) => {
      i = objet(i);
      const o = { q: borne(i.q ?? null, 0, 100000, null) || null, u: uniteValide(i.u), nom: texte(i.nom, 80) };
      if (rayonValide(i.rayon)) o.rayon = i.rayon;
      const alt = liste(i.alt).map((a) => texte(a, 80)).filter(Boolean);
      if (alt.length) o.alt = alt;
      return o;
    }).filter((i) => i.nom);
    const etapes = liste(r.etapes).map((e) => ({ texte: texte(objet(e).texte, 2000), min: borne(objet(e).min, 0, 1440, 0) })).filter((e) => e.texte);
    const p = {
      id: /^[\w-]{1,60}$/.test(r.id) ? String(r.id) : nouvelId(), titre, categorie: CATEGORIES.includes(r.categorie) ? r.categorie : CATEGORIES[0],
      prep: entier(r.prep, 0, 2880, 0), cuisson: entier(r.cuisson, 0, 2880, 0), portions: entier(r.portions, 1, PORTIONS_MAX, 4),
      note: texte(r.note, 500), ingredients, etapes,
    };
    if (Array.isArray(r.art) && couleur(r.art[0])) {
      p.art = [r.art[0], ...r.art.slice(1, 7).filter((a) => Array.isArray(a) && FORMES.includes(a[0]) && couleur(a[1])).map((a) => [a[0], a[1], entier(a[2], 1, 60, 5)])];
    }
    return p;
  }
  function nouvelId() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function etatPropre(d) {
    d = objet(d);
    const ids = new Set();
    const recettes = (Array.isArray(d.recettes) ? d.recettes : RECETTES).map(recettePropre).filter((r) => r && !ids.has(r.id) && ids.add(r.id));
    const planning = {};
    for (const [j] of JOURS) for (const [m] of MOMENTS) {
      const x = objet(objet(d.planning)[`${j}-${m}`]);
      if (ids.has(x.r)) planning[`${j}-${m}`] = { r: x.r, p: entier(x.p, 1, PORTIONS_MAX, 4) };
    }
    const co = objet(d.courses), ok = {};
    for (const [k, v] of Object.entries(objet(co.ok))) if (typeof v === 'string') ok[k] = v;
    const lignes = liste(co.lignes).map((l) => {
      l = objet(l);
      return { nom: texte(l.nom, 80), q: borne(l.q ?? null, 0, 1e7, null), u: uniteValide(l.u), rayon: rayonValide(l.rayon), pour: texte(l.pour, 120), manuel: l.manuel === true };
    }).filter((l) => l.nom);
    const cu = objet(d.cuisine);
    return {
      recettes, planning, portions: entier(d.portions, 1, PORTIONS_MAX, 4),
      courses: { lignes, ok, sig: texte(co.sig, 40) },
      stock: [...new Map(liste(d.stock).map((n) => texte(n, 80)).filter((n) => C.cle(n)).map((n) => [C.cle(n), C.nomPropre(n)])).values()],
      cuisine: ids.has(cu.id) ? { id: cu.id, portions: entier(cu.portions, 1, PORTIONS_MAX, 4), etape: entier(cu.etape, 0, 200, 0), t: objet(cu.t), maj: Number(cu.maj) || 0 } : null,
      brouillon: d.brouillon && typeof d.brouillon === 'object' ? d.brouillon : null,
    };
  }

  function charger() {
    let brut = null;
    try { brut = localStorage.getItem(CLE); return etatPropre(brut ? JSON.parse(brut) : {}); } catch {
      // Données illisibles : on en garde une copie au lieu de les écraser.
      try { if (brut) localStorage.setItem(CLE + ':illisible', brut); } catch { /* stockage indisponible */ }
      return etatPropre({});
    }
  }
  let etat = charger();
  let alerteStockage = false;
  function sauver() {
    majPastille();
    try { localStorage.setItem(CLE, JSON.stringify(etat)); return true; } catch {
      if (!alerteStockage) annoncer('Attention : ce navigateur refuse d’enregistrer vos données. Exportez-les avant de fermer la page.', 9000);
      alerteStockage = true;
      return false;
    }
  }
  const recette = (id) => etat.recettes.find((r) => r.id === id);
  const enStock = (c) => etat.stock.some((n) => C.cle(n) === c);
  function basculerStock(nom, oui) {
    const c = C.cle(nom);
    if (!c) return;
    etat.stock = etat.stock.filter((n) => C.cle(n) !== c);
    if (oui) etat.stock.push(C.nomPropre(nom));
  }

  // ---------- Petits outils d'interface ----------
  let minuterieAnnonce;
  function annoncer(msg, ms = 3200) {
    const a = $('#annonce');
    // Un <dialog> modal passe au-dessus de tout : le message y est déplacé quand il est ouvert.
    (dialogue.open ? dialogue : document.body).append(a);
    a.textContent = msg; a.classList.add('visible');
    clearTimeout(minuterieAnnonce);
    minuterieAnnonce = setTimeout(() => a.classList.remove('visible'), ms);
  }
  function ouvrir(html, classe = '') {
    document.body.append($('#annonce'));
    dialogue.className = classe;
    dialogue.innerHTML = html;
    if (!dialogue.open) dialogue.showModal();
    dialogue.scrollTop = 0;
  }
  const fermer = () => { if (dialogue.open) dialogue.close(); };
  let surConfirmation = null;
  function confirmer(titre, detail, bouton, action) {
    surConfirmation = action;
    ouvrir(`<h2>${esc(titre)}</h2><p>${esc(detail)}</p><div class="actions"><button class="btn" data-act="fermer" autofocus>Annuler</button><button class="btn danger" data-act="confirmer">${esc(bouton)}</button></div>`, 'petit');
  }
  const ico = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    maison: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4zM10 20v-5h4v5"/></svg>',
    echange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15M15.500 4.500 19 8l-3.500 3.500M20 16H5M8.500 12.500 5 16l3.500 3.500"/></svg>',
    retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5 7.500 12l7 7"/></svg>',
  };
  const compteur = (n, act, donnees = '') => `<span class="compteur" role="group" aria-label="Nombre de portions">
    <button type="button" data-act="${act}" data-d="-1" ${donnees} aria-label="Une portion de moins" ${n <= 1 ? 'disabled' : ''}>−</button><output>${n}<span class="hors-ecran"> portions</span></output>
    <button type="button" data-act="${act}" data-d="1" ${donnees} aria-label="Une portion de plus" ${n >= PORTIONS_MAX ? 'disabled' : ''}>+</button></span>`;

  // ---------- Illustrations : l'assiette vue de dessus, dessinée d'après la recette ----------
  function graine(txt) {
    let h = 2166136261;
    for (const c of txt) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  }
  const SVG_FORME = {
    grain: (c) => `<ellipse rx="1.900" ry="1.100" fill="${c}"/>`,
    lentille: (c) => `<ellipse rx="2.300" ry="1.800" fill="${c}"/><ellipse cx="-.5" cy="-.5" rx=".9" ry=".5" fill="#fff" opacity=".25"/>`,
    pois: (c) => `<circle r="3.300" fill="${c}"/><circle cx="-1" cy="-1" r="1" fill="#fff" opacity=".35"/>`,
    morceau: (c) => `<path d="M-6-3Q-3-8 3-6T8 1Q6 7-1 6T-6-3Z" fill="${c}"/><path d="M-3-2Q0-5 4-3" stroke="#fff" stroke-width="1" opacity=".25" fill="none" stroke-linecap="round"/>`,
    feuille: (c) => `<path d="M-4 0Q0-4 4 0 0 4-4 0Z" fill="${c}"/><path d="M-3 0H3" stroke="#fff" stroke-width=".4" opacity=".5"/>`,
    ruban: (c) => `<path d="M-8 1Q-3-4 1 0T8-1" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    baton: (c) => `<rect x="-9" y="-2.700" width="18" height="5.400" rx="2.500" fill="${c}"/><path d="M-6-.8H5" stroke="#fff" stroke-width=".8" opacity=".35" stroke-linecap="round"/>`,
    cube: (c) => `<rect x="-3.200" y="-3.200" width="6.400" height="6.400" rx="1.500" fill="${c}"/>`,
    rondelle: (c) => `<circle r="6.500" fill="${c}"/><circle r="4.600" fill="none" stroke="#fff" stroke-width=".9" opacity=".6"/><path d="M-4 0H4M0-4V4" stroke="#fff" stroke-width=".6" opacity=".45"/>`,
    oeuf: (c) => `<path d="M-8-2Q-6-9 1-8T9 0Q8 8 0 8T-8-2Z" fill="${c}"/><circle r="3.700" fill="#eba92c"/>`,
    poisson: (c) => `<path d="M-22 0Q-8-8 13-1L21-6 19 0 21 6 13 1Q-8 8-22 0Z" fill="${c}"/><path d="M-12-1Q0-4 11 0" stroke="#fff" stroke-width="1.300" opacity=".45" fill="none"/><circle cx="-16" cy="-.8" r="1" fill="#2f2a22"/>`,
    grandpoisson: (c) => `<path d="M-32 1Q-16-17 15-3L29-12 25 0 29 12 15 4Q-16 16-32 1Z" fill="${c}"/><path d="M-10-7V7M-2-6V7M6-4V5" stroke="#fff" stroke-width="1.400" opacity=".5" stroke-linecap="round"/><circle cx="-23" cy="-1" r="1.700" fill="#2f2a22"/>`,
    crevette: (c) => `<path d="M-5 4A6 6 0 1 1 5 4" stroke="${c}" stroke-width="4.400" fill="none" stroke-linecap="round"/><path d="M-5 5l-3 3M-5 5l1 4" stroke="${c}" stroke-width="1.600" stroke-linecap="round"/>`,
    haricot: (c) => `<path d="M-5 0C-5-5 5-5 5 0 5 3 2 3 0 1.500-2 3-5 3-5 0Z" fill="${c}"/>`,
  };
  const TEINTES = { marche: ['cube', '#7f9c52'], boucherie: ['morceau', '#8a4a2a'], poissonnerie: ['poisson', '#7d949c'], epicerie: ['grain', '#d9a94f'], frais: ['pois', '#fdf6e3'], epices: ['pois', '#d8752c'] };
  function artDefaut(r) {
    const n = {};
    for (const i of r.ingredients) { const x = i.rayon || C.rayonDe(i.nom); n[x] = (n[x] || 0) + 1; }
    const formes = Object.entries(TEINTES).filter(([k]) => n[k]).map(([k, [f, c]]) => [f, c, f === 'grain' ? 26 : f === 'poisson' ? 2 : Math.min(9, 3 + n[k])]);
    const fonds = ['#c04d28', '#dfae58', '#a9b98a', '#b9672f'];
    return [fonds[Math.floor(graine(r.titre)() * fonds.length)], ...formes, ['feuille', '#56733f', 5]];
  }
  function assiette(r) {
    const [fond, ...formes] = r.art || artDefaut(r), h = graine(r.id + r.titre);
    let dedans = '';
    for (const [f, c, n] of formes) {
      const decal = h() * 6.283;
      for (let k = 0; k < n; k++) {
        const seul = f === 'grandpoisson', aligne = f === 'poisson';
        const ray = seul ? 0 : aligne ? 0 : 34 * Math.sqrt((k + 0.5) / n) * (0.88 + h() * 0.14);
        const a = decal + k * 2.39996;
        const x = ray * Math.cos(a), y = aligne ? (k - (n - 1) / 2) * 15 : ray * Math.sin(a);
        const rot = seul ? -14 : aligne ? (k % 2 ? 176 : -4) : h() * 360;
        dedans += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)})">${SVG_FORME[f](c)}</g>`;
      }
    }
    let frise = '';
    for (let k = 0; k < 24; k++) frise += `<path d="M-2.600-48.500H2.600L0-53Z" transform="rotate(${k * 15})" fill="${k % 2 ? '#4f6645' : '#b4502d'}"/>`;
    return `<svg class="assiette" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="57" cy="2" fill="#2f2a22" opacity=".1"/><circle r="56" fill="#fffaf0"/>${frise}<circle r="44" fill="#2f2a22" opacity=".08"/><circle r="42.500" fill="${fond}"/><circle r="42.500" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>${dedans}</svg>`;
  }

  // ---------- Vue : recettes ----------
  const ui = { cat: '', q: '', portions: {}, filtreFrigo: '' };
  const sansAccent = (s) => s.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/\p{M}/gu, '');
  function filtrer(q, cat = '') {
    const mots = sansAccent(q).split(/\s+/).filter(Boolean);
    return etat.recettes.filter((r) => {
      const t = sansAccent([r.titre, r.categorie, ...r.ingredients.map((i) => i.nom)].join(' '));
      return (!cat || r.categorie === cat) && mots.every((m) => t.includes(m));
    });
  }
  const carte = (r) => `<li><a class="carte" href="#recette/${r.id}">${assiette(r)}<span class="carte-texte"><strong>${esc(r.titre)}</strong>
    <span class="cat">${esc(r.categorie)}</span><span class="meta">${duree(r.prep + r.cuisson)} · ${pluriel(r.portions, 'portion')}</span></span></a></li>`;
  function grille() {
    const l = filtrer(ui.q, ui.cat);
    return l.length ? `<ul class="grille">${l.map(carte).join('')}</ul>`
      : `<div class="vide"><p>${etat.recettes.length ? 'Aucune recette ne correspond à cette recherche.' : 'Votre bibliothèque est vide.'}</p>${etat.recettes.length ? '<button class="btn" data-act="effacer-filtres">Voir toutes les recettes</button>' : '<button class="btn" data-act="restaurer">Remettre les recettes d’origine</button>'}</div>`;
  }
  function vueRecettes() {
    const cu = etat.cuisine, rc = cu && Date.now() - cu.maj < 12 * 3600e3 && recette(cu.id);
    return `<div class="tete"><h1>Recettes</h1><a class="btn plein" href="#nouvelle">Ajouter une recette</a></div>
      ${rc ? `<div class="reprise"><p>Vous étiez en train de cuisiner : <strong>${esc(rc.titre)}</strong></p><a class="btn" href="#cuisine/${rc.id}">Reprendre</a><button class="rond" data-act="oublier-cuisine" aria-label="Ne pas reprendre">${ico.x}</button></div>` : ''}
      <input class="recherche" type="search" id="q" value="${esc(ui.q)}" placeholder="Rechercher un plat ou un ingrédient" aria-label="Rechercher une recette">
      <div class="puces" role="group" aria-label="Catégories">${['', ...CATEGORIES].map((c) => `<button type="button" class="puce" data-act="cat" data-v="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c || 'Toutes')}</button>`).join('')}</div>
      <div id="resultats">${grille()}</div>`;
  }

  function lignesIngredients(r, p) {
    return `<ul class="ingredients">${r.ingredients.map((i) => `<li><span class="qte">${i.q ? esc(C.formatQte((i.q * p) / r.portions, i.u)) : 'au goût'}</span><span>${esc(i.nom)}${i.alt ? ` <small>ou ${esc(i.alt.join(', ').toLowerCase())}</small>` : ''}</span></li>`).join('')}</ul>`;
  }
  function vueRecette(id) {
    const r = recette(id);
    if (!r) return introuvable();
    const p = ui.portions[id] || r.portions;
    return `<a class="retour" href="#recettes">${ico.retour}Recettes</a>
      <article class="fiche"><header class="fiche-tete">${assiette(r)}<div><p class="cat">${esc(r.categorie)}</p><h1>${esc(r.titre)}</h1>
        <dl class="temps"><div><dt>Préparation</dt><dd>${duree(r.prep)}</dd></div><div><dt>Cuisson</dt><dd>${r.cuisson ? duree(r.cuisson) : 'Sans'}</dd></div></dl>
        <div class="actions"><a class="btn plein" href="#cuisine/${r.id}">Cuisiner maintenant</a><button class="btn" data-act="planifier" data-id="${r.id}">Ajouter au planning</button></div></div></header>
      ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
      <div class="fiche-corps"><section><div class="ligne-titre"><h2>Ingrédients</h2>${compteur(p, 'portions-fiche', `data-id="${r.id}"`)}</div>${lignesIngredients(r, p)}</section>
      <section><h2>Préparation</h2><ol class="etapes">${r.etapes.map((e) => `<li><p>${esc(e.texte)}</p>${e.min ? `<span class="min">${duree(e.min)}</span>` : ''}</li>`).join('')}</ol></section></div>
      <footer class="actions"><a class="btn" href="#modifier/${r.id}">Modifier</a><button class="btn danger-doux" data-act="supprimer-recette" data-id="${r.id}">Supprimer</button></footer></article>`;
  }
  const introuvable = () => '<div class="vide"><p>Cette recette n’existe plus.</p><a class="btn" href="#recettes">Voir les recettes</a></div>';

  // ---------- Vue : formulaire ----------
  const nomsConnus = () => [...new Set([...INGREDIENTS.map((i) => i[0]), ...etat.recettes.flatMap((r) => r.ingredients.map((i) => i.nom))])].sort((a, b) => a.localeCompare(b, 'fr'));
  const options = (paires, v) => paires.map(([c, t]) => `<option value="${c}" ${c === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const nombreFr = (q) => (q == null ? '' : String(Math.round(q * 1000) / 1000).replace('.', ','));
  const rangIngredient = (i = {}) => `<li class="rang rang-ing" data-alt="${esc((i.alt || []).join('|'))}" ${i.rayon ? 'data-force' : ''}>
    <input name="q" inputmode="decimal" autocomplete="off" value="${esc(nombreFr(i.q))}" aria-label="Quantité" placeholder="Qté">
    <select name="u" aria-label="Unité">${options(Object.entries(UNITES).map(([c, [s]]) => [c, s || 'pièce']), i.u || '')}</select>
    <input name="nom" list="connus" autocomplete="off" maxlength="80" value="${esc(i.nom || '')}" aria-label="Ingrédient" placeholder="Ingrédient">
    <select name="rayon" aria-label="Rayon">${options(RAYONS, i.rayon || (i.nom ? C.rayonDe(i.nom) : 'marche'))}</select>
    <button type="button" class="rond" data-act="retirer-rang" aria-label="Retirer cet ingrédient">${ico.x}</button></li>`;
  const rangEtape = (e = {}) => `<li class="rang rang-etape"><textarea name="texte" rows="2" maxlength="2000" aria-label="Description de l’étape" placeholder="Décrivez l’étape">${esc(e.texte || '')}</textarea>
    <label class="minutes"><input name="min" inputmode="decimal" autocomplete="off" value="${esc(e.min ? nombreFr(e.min) : '')}" placeholder="0"> min</label>
    <button type="button" class="rond" data-act="retirer-rang" aria-label="Retirer cette étape">${ico.x}</button></li>`;
  function vueFormulaire(id) {
    const existante = id && recette(id);
    if (id && !existante) return introuvable();
    const b = etat.brouillon && etat.brouillon.pour === (id || '') ? objet(etat.brouillon.r) : null;
    const r = b || existante || { titre: '', categorie: CATEGORIES[0], prep: 15, cuisson: 20, portions: 4, note: '', ingredients: [], etapes: [] };
    const ings = liste(r.ingredients).length ? r.ingredients : [{}, {}, {}], ets = liste(r.etapes).length ? r.etapes : [{}, {}];
    return `<a class="retour" href="${id ? '#recette/' + id : '#recettes'}">${ico.retour}${id ? 'Retour à la recette' : 'Recettes'}</a>
      <h1>${id ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
      ${b ? '<div class="reprise"><p>Votre saisie en cours a été retrouvée.</p><button class="btn" data-act="jeter-brouillon">Repartir de zéro</button></div>' : ''}
      <form id="formulaire" data-id="${id || ''}" novalidate>
        <label class="champ">Titre<input name="titre" required maxlength="120" value="${esc(r.titre)}"></label>
        <div class="quatre"><label class="champ">Catégorie<select name="categorie">${options(CATEGORIES.map((c) => [c, c]), r.categorie)}</select></label>
          <label class="champ">Préparation (min)<input name="prep" type="number" min="0" max="2880" inputmode="numeric" value="${esc(r.prep)}"></label>
          <label class="champ">Cuisson (min)<input name="cuisson" type="number" min="0" max="2880" inputmode="numeric" value="${esc(r.cuisson)}"></label>
          <label class="champ">Portions<input name="portions" type="number" min="1" max="${PORTIONS_MAX}" inputmode="numeric" value="${esc(r.portions)}"></label></div>
        <fieldset><legend>Ingrédients</legend><p class="aide">Laissez la quantité vide pour « au goût ». Le rayon se choisit tout seul, vous pouvez le corriger.</p>
          <ul class="rangs" id="rangs-ing">${ings.map(rangIngredient).join('')}</ul><button type="button" class="btn" data-act="ajouter-ing">Ajouter un ingrédient</button></fieldset>
        <fieldset><legend>Étapes</legend><p class="aide">Indiquez des minutes pour proposer un minuteur pendant la cuisson.</p>
          <ol class="rangs" id="rangs-etape">${ets.map(rangEtape).join('')}</ol><button type="button" class="btn" data-act="ajouter-etape">Ajouter une étape</button></fieldset>
        <label class="champ">Conseil (facultatif)<textarea name="note" rows="2" maxlength="500">${esc(r.note)}</textarea></label>
        <p id="erreur" class="erreur" role="alert"></p>
        <div class="actions"><button class="btn plein">Enregistrer la recette</button><button type="button" class="btn" data-act="annuler-form">Annuler</button></div>
        <datalist id="connus">${nomsConnus().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      </form>`;
  }
  const lireNombre = (s) => { const n = parseFloat(String(s).trim().replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
  function lireFormulaire(f) {
    const v = (n) => f.elements[n].value;
    return {
      titre: v('titre').trim(), categorie: v('categorie'), prep: v('prep'), cuisson: v('cuisson'), portions: v('portions'), note: v('note'),
      ingredients: $$('#rangs-ing > li', f).map((li) => {
        const g = (n) => $(`[name=${n}]`, li).value, i = { q: lireNombre(g('q')), u: g('u'), nom: g('nom').trim() };
        if ('force' in li.dataset) i.rayon = g('rayon');
        if (li.dataset.alt) i.alt = li.dataset.alt.split('|');
        return i;
      }).filter((i) => i.nom || i.q),
      etapes: $$('#rangs-etape > li', f).map((li) => ({ texte: $('textarea', li).value.trim(), min: lireNombre($('[name=min]', li).value) || 0 })).filter((e) => e.texte || e.min),
    };
  }
  function enregistrerRecette(f) {
    const r = lireFormulaire(f), id = f.dataset.id, anc = id && recette(id);
    const mauvaiseQte = $$('[name=q], [name=min]', f).find((c) => c.value.trim() && !/^\d+([.,]\d+)?$/.test(c.value.trim()));
    const erreur = !r.titre ? ['Donnez un titre à la recette.', f.elements.titre]
      : mauvaiseQte ? ['Cette valeur doit être un nombre, par exemple 2 ou 0,5.', mauvaiseQte]
      : !r.ingredients.length ? ['Ajoutez au moins un ingrédient.', $('#rangs-ing [name=nom]') || $('[data-act=ajouter-ing]')]
      : r.ingredients.some((i) => !i.nom) ? ['Un ingrédient a une quantité mais pas de nom.', $$('#rangs-ing > li').find((l) => $('[name=q]', l).value.trim() && !$('[name=nom]', l).value.trim()).querySelector('[name=nom]')]
      : !r.etapes.length ? ['Ajoutez au moins une étape.', $('#rangs-etape textarea') || $('[data-act=ajouter-etape]')]
      : r.etapes.some((e) => !e.texte) ? ['Une étape a une durée mais pas de description.', $$('#rangs-etape > li').find((l) => $('[name=min]', l).value.trim() && !$('textarea', l).value.trim()).querySelector('textarea')] : null;
    if (erreur) { $('#erreur').textContent = erreur[0]; erreur[1].focus(); return; }
    const propre = recettePropre({ ...r, id: id || nouvelId(), art: anc ? anc.art : undefined });
    if (anc) etat.recettes[etat.recettes.indexOf(anc)] = propre; else etat.recettes.unshift(propre);
    delete ui.portions[propre.id];
    if (anc && etat.cuisine && etat.cuisine.id === id) etat.cuisine = null;
    etat.brouillon = null;
    sauver();
    location.replace('#recette/' + propre.id);
    annoncer('Recette enregistrée.');
  }

  // ---------- Vue : planning ----------
  function caseRepas(j, m) {
    const s = `${j}-${m}`, x = etat.planning[s], r = x && recette(x.r), lib = MOMENTS.find((k) => k[0] === m)[1];
    if (!r) return `<button type="button" class="case libre" data-act="choisir" data-slot="${s}"><span class="moment">${lib}</span><span>Choisir un plat</span></button>`;
    return `<div class="case prise"><span class="moment">${lib}</span><a href="#recette/${r.id}">${assiette(r)}<strong>${esc(r.titre)}</strong></a>
      <div class="case-actions">${compteur(x.p, 'portions-repas', `data-slot="${s}"`)}<button class="rond" data-act="choisir" data-slot="${s}" aria-label="Changer le plat de ${nomSlot(s)}">${ico.echange}</button><button class="rond" data-act="vider-case" data-slot="${s}" aria-label="Retirer le plat de ${nomSlot(s)}">${ico.x}</button></div></div>`;
  }
  function vuePlanning() {
    const n = Object.keys(etat.planning).length, auj = JOURS[(new Date().getDay() + 6) % 7][0];
    return `<div class="tete"><h1>Menu de la semaine</h1>${n ? '<button class="btn" data-act="vider-planning">Vider la semaine</button>' : ''}</div>
      <div class="semaine">${JOURS.map(([j, nom]) => `<section class="jour ${j === auj ? 'aujourdhui' : ''}"><h2>${nom}${j === auj ? '<small>aujourd’hui</small>' : ''}</h2>${MOMENTS.map(([m]) => caseRepas(j, m)).join('')}</section>`).join('')}</div>
      <div class="generer"><p>${n ? `${pluriel(n, 'repas').replace('repass', 'repas')} au menu.` : 'Choisissez un plat pour au moins un repas, puis générez la liste.'}</p><button class="btn plein grand" data-act="generer" ${n ? '' : 'disabled'}>Générer la liste de courses</button></div>`;
  }
  function listeChoix(q) {
    const l = filtrer(q);
    return l.map((r) => `<li><button type="button" data-act="affecter" data-id="${r.id}">${assiette(r)}<span><strong>${esc(r.titre)}</strong><span class="meta">${esc(r.categorie)} · ${duree(r.prep + r.cuisson)}</span></span></button></li>`).join('') || '<li class="meta">Aucune recette trouvée.</li>';
  }
  const choixPortions = () => `<div class="puces" role="group" aria-label="Portions"><span>Portions</span>${[...new Set([1, 2, 4, 6, etat.portions])].sort((a, b) => a - b).map((n) => `<button type="button" class="puce" data-act="portions-choix" data-n="${n}" aria-pressed="${n === etat.portions}">${n}</button>`).join('')}</div>`;
  let slotChoisi = '', recetteAPlanifier = '';
  function dialogueChoix(slot) {
    slotChoisi = slot;
    if (etat.planning[slot]) etat.portions = etat.planning[slot].p;
    ouvrir(`<div class="ligne-titre"><h2>${nomSlot(slot)}</h2><button class="rond" data-act="fermer" aria-label="Fermer">${ico.x}</button></div>${choixPortions()}
      <input class="recherche" type="search" id="q-choix" placeholder="Rechercher un plat" aria-label="Rechercher un plat"><ul class="choix" id="choix">${listeChoix('')}</ul>`, 'haut');
  }
  function dialoguePlanifier(id) {
    recetteAPlanifier = id;
    etat.portions = ui.portions[id] || etat.portions;
    ouvrir(`<div class="ligne-titre"><h2>Quand le préparer ?</h2><button class="rond" data-act="fermer" aria-label="Fermer">${ico.x}</button></div>${choixPortions()}
      <div class="creneaux">${JOURS.map(([j, nom]) => `<span>${nom}</span>${MOMENTS.map(([m, lib]) => { const x = etat.planning[`${j}-${m}`]; return `<button type="button" class="btn" data-act="poser" data-slot="${j}-${m}">${lib}${x ? `<small>remplace ${esc(recette(x.r).titre)}</small>` : ''}</button>`; }).join('')}`).join('')}</div>`);
  }

  // ---------- Vue : courses ----------
  function signature() {
    const s = JSON.stringify(C.lignesDuPlanning(etat.planning, etat.recettes));
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36) + '-' + s.length;
  }
  function articles() {
    const tous = C.fusionner(etat.courses.lignes);
    const estRange = (a) => !a.manuel && enStock(a.cle);
    // La coche ne vaut que pour la quantité vue : si le total change, l'article redevient à acheter.
    const coche = (a) => Object.hasOwn(etat.courses.ok, a.cle) && etat.courses.ok[a.cle] === a.qte;
    return { acheter: tous.filter((a) => !estRange(a)).map((a) => ({ ...a, ok: coche(a) })), maison: tous.filter(estRange) };
  }
  function generer() {
    etat.courses.lignes = [...C.lignesDuPlanning(etat.planning, etat.recettes), ...etat.courses.lignes.filter((l) => l.manuel)];
    etat.courses.sig = signature();
    sauver();
  }
  function majPastille() {
    const n = articles().acheter.filter((a) => !a.ok).length, p = $('#pastille');
    p.hidden = !n; p.textContent = n;
  }
  function vueCourses() {
    const { acheter, maison } = articles(), faits = acheter.filter((a) => a.ok).length;
    const change = etat.courses.sig && etat.courses.sig !== signature();
    const planVide = !Object.keys(etat.planning).length;
    return `<div class="tete"><h1>Liste de courses</h1><div class="actions">${acheter.length ? '<button class="btn plein" data-act="copier">Copier la liste</button>' : ''}</div></div>
      ${change ? '<div class="reprise"><p>Le planning ou une recette a changé depuis la dernière liste.</p><button class="btn" data-act="generer">Mettre à jour</button></div>' : ''}
      <form id="ajout" class="ajout"><input name="article" autocomplete="off" maxlength="80" placeholder="Ajouter : 2 kg oranges, éponges…" aria-label="Ajouter un article"><button class="btn">Ajouter</button></form>
      ${acheter.length ? `<p class="avancement"><progress max="${acheter.length}" value="${faits}" aria-label="Articles achetés"></progress><span>${faits} sur ${acheter.length} dans le panier</span></p>
      <p class="legende">${ico.maison} Déjà en stock : l’article quitte la liste et rejoint votre frigo.</p>
      <div class="rayons">${RAYONS.map(([c, t]) => {
        const l = acheter.filter((a) => a.rayon === c);
        return l.length ? `<section class="rayon r-${c}"><h2>${t}</h2><ul>${l.map((a) => `<li class="${a.ok ? 'fait' : ''}"><label><input type="checkbox" data-act="cocher" data-cle="${esc(a.cle)}" ${a.ok ? 'checked' : ''}><span class="nom">${esc(a.nom)}</span><span class="qte">${esc(a.qte)}</span></label>
          ${a.rayon === 'autres' ? '' : `<button class="rond" data-act="deja" data-cle="${esc(a.cle)}" title="Déjà en stock" aria-label="${esc(a.nom)} : déjà en stock">${ico.maison}</button>`}<button class="rond" data-act="oter" data-cle="${esc(a.cle)}" title="Supprimer" aria-label="Supprimer ${esc(a.nom)}">${ico.x}</button></li>`).join('')}</ul></section>` : '';
      }).join('')}</div>
      <div class="actions">${faits ? '<button class="btn" data-act="ranger">Ranger les achats cochés au frigo</button>' : ''}<button class="btn danger-doux" data-act="vider-courses">Vider la liste</button></div>`
      : `<div class="vide"><p>${maison.length ? 'Tout est déjà à la maison, rien à acheter.' : planVide ? 'Planifiez vos repas de la semaine : la liste se remplira toute seule.' : 'Votre semaine est planifiée, il ne reste qu’à générer la liste.'}</p>${planVide ? '<a class="btn plein" href="#planning">Planifier la semaine</a>' : maison.length ? '' : '<button class="btn plein" data-act="generer">Générer la liste de courses</button>'}</div>`}
      ${maison.length ? `<details class="maison" ${ui.maisonOuverte ? 'open' : ''}><summary>Déjà à la maison (${maison.length})</summary><p class="aide">Ces ingrédients du planning sont dans votre frigo. Remettez-les sur la liste s’il n’en reste pas assez.</p><ul>${maison.map((a) => `<li><span class="nom">${esc(a.nom)}</span><span class="qte">${esc(a.qte)}</span><button class="btn mini" data-act="racheter" data-cle="${esc(a.cle)}">À acheter</button></li>`).join('')}</ul></details>` : ''}`;
  }
  async function copier(txt) {
    try { await navigator.clipboard.writeText(txt); return true; } catch {
      // Sans HTTPS (téléphone via le Wi-Fi), l'API moderne est absente : ancienne méthode.
      const z = document.createElement('textarea');
      z.value = txt; z.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
      document.body.append(z); z.select(); z.setSelectionRange(0, txt.length);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* refusé */ }
      z.remove();
      return ok;
    }
  }

  // ---------- Vue : frigo ----------
  function pucesFrigo() {
    const q = C.cle(ui.filtreFrigo), qs = sansAccent(ui.filtreFrigo.split(',').pop().trim());
    const noms = new Map();
    const source = qs ? nomsConnus() : etat.recettes.flatMap((r) => r.ingredients.map((i) => i.nom));
    for (const n of [...source, ...etat.stock]) if (C.cle(n) && !noms.has(C.cle(n))) noms.set(C.cle(n), C.nomPropre(n));
    const visibles = [...noms].filter(([c, n]) => !qs || sansAccent(n).includes(qs) || c === q);
    if (!visibles.length) return '<p class="meta">Ingrédient inconnu : appuyez sur Ajouter pour l’inscrire quand même.</p>';
    return RAYONS.map(([c, t]) => {
      const l = visibles.filter(([, n]) => rayonIngredient(n) === c).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
      return l.length ? `<h3>${t}</h3><div class="puces">${l.map(([k, n]) => `<button type="button" class="puce" data-act="stock" data-nom="${esc(n)}" aria-pressed="${enStock(k)}">${esc(n)}</button>`).join('')}</div>` : '';
    }).join('');
  }
  function rayonIngredient(nom) {
    const c = C.cle(nom);
    for (const r of etat.recettes) for (const i of r.ingredients) if (i.rayon && C.cle(i.nom) === c) return i.rayon;
    return C.rayonDe(nom);
  }
  function resultatsFrigo() {
    if (!etat.stock.length) return '<div class="vide"><p>Cochez ce que vous avez sous la main : les recettes possibles s’affichent ici, de la plus complète à la moins complète.</p></div>';
    const res = C.chercher(etat.recettes, enStock);
    if (!res.length) return '<div class="vide"><p>Aucune recette n’utilise encore ces ingrédients. Cochez-en d’autres, comme des tomates ou des pois chiches.</p></div>';
    return `<ul class="possibles">${res.map(({ recette: r, presents, manque, manqueEpices }) => `<li><a href="#recette/${r.id}">${assiette(r)}<div><strong>${esc(r.titre)}</strong>
      <span class="jauge" aria-hidden="true">${presents.map(() => '<i class="oui"></i>').join('')}${manque.map(() => '<i></i>').join('')}</span>
      ${manque.length ? `<p><b>Il manque :</b> ${esc(manque.join(', '))}</p>` : '<p class="complet">Vous avez tous les ingrédients frais et secs.</p>'}
      ${manqueEpices.length ? `<p class="meta">Épices et huiles à vérifier : ${esc(manqueEpices.join(', '))}</p>` : ''}</div></a></li>`).join('')}</ul>`;
  }
  const compteStock = () => (etat.stock.length ? `${pluriel(etat.stock.length, 'ingrédient')} à la maison` : 'Rien de coché pour l’instant');
  function vueFrigo() {
    return `<h1>Que puis-je cuisiner ?</h1><p class="aide">Ce que vous cochez ici compte comme « déjà en stock » dans la liste de courses.</p>
      <div class="frigo"><section><form id="ajout-stock" class="ajout"><input name="nom" id="q-frigo" autocomplete="off" value="${esc(ui.filtreFrigo)}" placeholder="sardines, tomates, poivrons…" aria-label="Ingrédients que vous avez"><button class="btn plein">Ajouter</button></form>
        <div class="ligne-titre"><p id="compte" class="meta">${compteStock()}</p><button class="btn mini" data-act="vider-stock" ${etat.stock.length ? '' : 'hidden'} id="vider-stock">Tout décocher</button></div>
        <div id="puces">${pucesFrigo()}</div></section>
      <section aria-live="polite"><h2>Recettes possibles</h2><div id="possibles">${resultatsFrigo()}</div></section></div>`;
  }
  function majFrigo() {
    $('#puces').innerHTML = pucesFrigo(); $('#possibles').innerHTML = resultatsFrigo();
    $('#compte').textContent = compteStock(); $('#vider-stock').hidden = !etat.stock.length;
  }
  // « tom » trouve Tomates s'il n'y a pas d'ambiguïté.
  function resoudre(txt) {
    const c = C.cle(txt), noms = nomsConnus();
    const exact = noms.find((n) => C.cle(n) === c);
    if (exact) return exact;
    const debut = sansAccent(txt.trim()), l = noms.filter((n) => sansAccent(n).startsWith(debut));
    return debut.length >= 3 && l.length === 1 ? l[0] : txt;
  }

  // ---------- Vue : cuisine en direct ----------
  // Un minuteur par étape : { reste: secondes, fin: instant de fin si en marche, sonne }
  let tic = null, audio = null, verrou = null, dernierBip = 0;
  const minuteur = (k = etat.cuisine.etape) => {
    const cu = etat.cuisine, r = recette(cu.id), t = objet(cu.t[k]);
    return { reste: borne(t.reste, 0, 86400 * 2, (r.etapes[k] ? r.etapes[k].min : 0) * 60), fin: Number(t.fin) || null, sonne: Number(t.sonne) || 0 };
  };
  const secondes = (t) => (t.fin ? Math.max(0, (t.fin - Date.now()) / 1000) : t.reste);
  const horloge = (s) => { s = Math.ceil(s - 0.05); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s % 60).padStart(2, '0'); };
  function fixer(k, t) { etat.cuisine.t[k] = t; etat.cuisine.maj = Date.now(); sauver(); }
  function basculerMinuteur() {
    const k = etat.cuisine.etape, t = minuteur(k);
    reveillerAudio();
    if (t.sonne) fixer(k, {}); // arrêter la sonnerie et remettre la durée prévue
    else if (t.fin) fixer(k, { reste: secondes(t) });
    else if (t.reste > 0) fixer(k, { reste: t.reste, fin: Date.now() + t.reste * 1000 });
    else { annoncer('Ajoutez d’abord des minutes au minuteur.'); return; }
    majMinuteur();
  }
  function reveillerAudio() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch { /* pas de son */ }
  }
  function sonner() {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    if (!audio) return;
    [0, 0.22, 0.44].forEach((d) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    });
  }
  function battement() {
    if (!etat.cuisine) return;
    let sonne = false;
    for (const k of Object.keys(etat.cuisine.t)) {
      const t = minuteur(k);
      if (t.fin && t.fin <= Date.now()) { fixer(k, { reste: 0, sonne: t.fin }); annoncer(`${recette(etat.cuisine.id).titre}, étape ${+k + 1} : le temps est écoulé.`, 8000); dernierBip = 0; }
      if (Date.now() - minuteur(k).sonne < 60000) sonne = true; // la sonnerie s'arrête seule après une minute
    }
    if (sonne && Date.now() - dernierBip > 2500) { dernierBip = Date.now(); sonner(); }
    majMinuteur();
  }
  function majMinuteur() {
    const z = $('#minuteur');
    if (!z) return;
    const cu = etat.cuisine, t = minuteur(), s = secondes(t), b = $('#lancer');
    $('#horloge').textContent = horloge(s);
    z.classList.toggle('marche', !!t.fin); z.classList.toggle('sonne', !!t.sonne);
    const lib = t.sonne ? 'Arrêter la sonnerie' : t.fin ? 'Pause' : 'Démarrer';
    if (b.textContent !== lib) b.textContent = lib;
    b.disabled = !t.sonne && !t.fin && s <= 0;
    const autres = Object.keys(cu.t).filter((k) => +k !== cu.etape && (minuteur(k).fin || minuteur(k).sonne));
    const zone = $('#autres'), signe = autres.map((k) => k + ':' + minuteur(k).sonne).join();
    if (zone.dataset.signe !== signe) {
      zone.dataset.signe = signe;
      zone.innerHTML = autres.map((k) => `<button type="button" data-act="aller" data-k="${k}" class="${minuteur(k).sonne ? 'sonne' : ''}">Étape ${+k + 1} <b></b></button>`).join('');
    }
    $$('button', zone).forEach((x) => { const m = minuteur(x.dataset.k); $('b', x).textContent = m.sonne ? 'terminé' : horloge(secondes(m)); });
  }
  function vueCuisine(id) {
    const r = recette(id);
    if (!r) return introuvable();
    if (!r.etapes.length) return `<div class="vide"><p>Cette recette n’a pas encore d’étapes.</p><a class="btn" href="#modifier/${id}">Ajouter des étapes</a></div>`;
    if (!etat.cuisine || etat.cuisine.id !== id || Date.now() - etat.cuisine.maj > 12 * 3600e3) etat.cuisine = { id, portions: ui.portions[id] || r.portions, etape: 0, t: {}, maj: Date.now() };
    const cu = etat.cuisine, n = r.etapes.length;
    cu.etape = Math.min(cu.etape, n - 1);
    cu.maj = Date.now(); sauver();
    const e = r.etapes[cu.etape], dernier = cu.etape === n - 1;
    return `<div class="cuisine"><header><p>${esc(r.titre)}</p><button class="btn" data-act="quitter-cuisine">Quitter</button></header>
      <div class="progres" aria-hidden="true">${r.etapes.map((_, k) => `<i class="${k <= cu.etape ? 'vu' : ''}"></i>`).join('')}</div>
      <div class="scene"><h1 id="titre-etape" tabindex="-1">Étape ${cu.etape + 1} sur ${n}</h1><p class="consigne ${e.texte.length > 190 ? 'longue' : ''}">${esc(e.texte)}</p>
        <details ${ui.ingOuverts ? 'open' : ''} id="ing-cuisine"><summary>Ingrédients pour ${pluriel(cu.portions, 'portion')}</summary>${lignesIngredients(r, cu.portions)}</details></div>
      <div id="autres" class="autres"></div>
      <div id="minuteur" class="minuteur ${e.min ? '' : 'discret'}"><span id="horloge" role="timer">00:00</span><button class="btn" data-act="lancer" id="lancer">Démarrer</button>
        <button class="btn petit-btn" data-act="minutes" data-d="-1" aria-label="Une minute de moins">−1</button><button class="btn petit-btn" data-act="minutes" data-d="1" aria-label="Une minute de plus">+1</button><button class="btn petit-btn" data-act="remise" aria-label="Remettre le minuteur à zéro">Réinit.</button></div>
      <nav class="pas" aria-label="Étapes"><button class="btn" data-act="pas" data-d="-1" ${cu.etape ? '' : 'disabled'}>Précédent</button>${dernier ? '<button class="btn plein" data-act="finir">Terminer</button>' : '<button class="btn plein" data-act="pas" data-d="1">Suivant</button>'}</nav>
      <p class="raccourcis"><kbd>Espace</kbd> minuteur <kbd>←</kbd> <kbd>→</kbd> étapes</p></div>`;
  }
  function allerEtape(k) {
    const cu = etat.cuisine, n = recette(cu.id).etapes.length;
    if (k < 0 || k >= n || k === cu.etape) return;
    cu.etape = k;
    rendre(false);
    $('#titre-etape').focus({ preventScroll: true });
  }
  async function garderEcran(oui) {
    try {
      if (oui && !verrou && navigator.wakeLock) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); }
      if (!oui && verrou) await verrou.release();
    } catch { /* indisponible sans HTTPS */ }
  }

  // ---------- Données : export / import ----------
  function dialogueDonnees() {
    ouvrir(`<div class="ligne-titre"><h2>Mes données</h2><button class="rond" data-act="fermer" aria-label="Fermer">${ico.x}</button></div>
      <p>Vos recettes, votre planning et vos listes restent sur cet appareil. Pour les sauvegarder ou les passer sur un autre appareil, exportez-les puis importez le fichier là-bas.</p>
      <div class="pile"><button class="btn plein" data-act="exporter">Exporter mes données (JSON)</button><button class="btn" data-act="importer">Importer mes données (JSON)</button><button class="btn" data-act="restaurer">Remettre les recettes d’origine</button></div>`, 'petit');
  }
  function exporter() {
    const { recettes, planning, courses, stock, portions } = etat, d = new Date();
    const jour = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    const url = URL.createObjectURL(new Blob([JSON.stringify({ application: 'chef-courses', version: 1, date: d.toISOString(), recettes, planning, courses, stock, portions }, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `chef-courses-${jour}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    annoncer('Fichier de sauvegarde téléchargé.');
  }
  async function importer(fichier) {
    let d;
    try { d = JSON.parse(await fichier.text()); } catch { d = null; }
    if (!d || d.application !== 'chef-courses' || !Array.isArray(d.recettes)) { annoncer('Ce fichier n’est pas une sauvegarde de Chef & Courses.', 5000); return; }
    const n = etatPropre(d);
    confirmer('Importer cette sauvegarde ?', `Elle contient ${pluriel(n.recettes.length, 'recette')}, ${Object.keys(n.planning).length} repas planifiés et ${pluriel(n.stock.length, 'ingrédient')} en stock. Elle remplacera toutes les données de cet appareil.`, 'Remplacer mes données', () => {
      etat = n; ui.portions = {}; sauver(); location.hash = '#recettes'; rendre(); annoncer('Données importées.');
    });
  }

  // ---------- Navigation ----------
  const VUES = { recettes: vueRecettes, recette: vueRecette, nouvelle: () => vueFormulaire(''), modifier: vueFormulaire, planning: vuePlanning, courses: vueCourses, frigo: vueFrigo, cuisine: vueCuisine };
  const ONGLET = { recette: 'recettes', nouvelle: 'recettes', modifier: 'recettes', cuisine: 'recettes' };
  const TITRES = { recettes: 'Recettes', nouvelle: 'Nouvelle recette', modifier: 'Modifier', planning: 'Planning', courses: 'Courses', frigo: 'Frigo' };
  function route() {
    const [nom, id = ''] = location.hash.slice(1).split('/');
    return Object.hasOwn(VUES, nom) ? { nom, id } : { nom: 'recettes', id: '' };
  }
  function rendre(entree = false) {
    const { nom, id } = route();
    vue.innerHTML = VUES[nom](id);
    vue.dataset.vue = nom;
    document.body.classList.toggle('en-cuisine', !!$('.cuisine'));
    const on = ONGLET[nom] || nom;
    $$('[data-onglet]').forEach((a) => (a.dataset.onglet === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.title = `${TITRES[nom] || (recette(id) || {}).titre || 'Recettes'} – Chef & Courses`;
    clearInterval(tic); tic = null;
    if (etat.cuisine) { tic = setInterval(battement, 250); battement(); } // continue de sonner sur les autres pages
    garderEcran(!!$('.cuisine'));
    if (entree) { scrollTo(0, 0); vue.focus({ preventScroll: true }); }
  }
  // Redessine la vue en remettant le focus sur le bouton utilisé.
  function rafraichir(el) {
    const cles = el && el.dataset.act ? Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('') : '';
    sauver(); rendre();
    const cible = cles && $(cles, vue);
    if (cible && !cible.disabled) cible.focus({ preventScroll: true });
  }

  // ---------- Actions ----------
  const ACTIONS = {
    fermer, donnees: dialogueDonnees, exporter, importer: () => $('#fichier').click(),
    confirmer: () => { const f = surConfirmation; surConfirmation = null; fermer(); if (f) f(); },
    restaurer: () => {
      const manquantes = RECETTES.filter((r) => !recette(r.id)).map(recettePropre);
      if (!manquantes.length) { annoncer('Les recettes d’origine sont déjà toutes là.'); return; }
      etat.recettes.push(...manquantes); fermer(); rafraichir(); annoncer(`${pluriel(manquantes.length, 'recette')} de retour.`);
    },
    cat: (el) => { ui.cat = el.dataset.v; $$('[data-act=cat]').forEach((b) => b.setAttribute('aria-pressed', b === el)); $('#resultats').innerHTML = grille(); },
    'effacer-filtres': () => { ui.cat = ''; ui.q = ''; rendre(); },
    'oublier-cuisine': () => { etat.cuisine = null; rafraichir(); },
    'portions-fiche': (el) => { const { id, d } = el.dataset; ui.portions[id] = entier((ui.portions[id] || recette(id).portions) + +d, 1, PORTIONS_MAX, 4); rafraichir(el); },
    'supprimer-recette': (el) => {
      const r = recette(el.dataset.id), n = Object.values(etat.planning).filter((x) => x.r === r.id).length;
      confirmer(`Supprimer « ${r.titre} » ?`, n ? `Cette recette est prévue ${n} fois dans votre planning : ces repas seront retirés aussi.` : 'Elle disparaîtra de votre bibliothèque.', 'Supprimer', () => {
        etat.recettes = etat.recettes.filter((x) => x !== r);
        for (const [s, x] of Object.entries(etat.planning)) if (x.r === r.id) delete etat.planning[s];
        if (etat.cuisine && etat.cuisine.id === r.id) etat.cuisine = null;
        sauver(); location.replace('#recettes'); annoncer('Recette supprimée.');
      });
    },
    // Formulaire
    'ajouter-ing': () => { $('#rangs-ing').insertAdjacentHTML('beforeend', rangIngredient()); $('#rangs-ing > li:last-child [name=q]').focus(); },
    'ajouter-etape': () => { $('#rangs-etape').insertAdjacentHTML('beforeend', rangEtape()); $('#rangs-etape > li:last-child textarea').focus(); },
    'retirer-rang': (el) => { const b = el.closest('fieldset').querySelector(':scope > .btn'); el.closest('li').remove(); b.focus(); noterBrouillon(); },
    'jeter-brouillon': () => { etat.brouillon = null; rafraichir(); },
    'annuler-form': () => { const id = $('#formulaire').dataset.id; clearTimeout(minuterieBrouillon); etat.brouillon = null; sauver(); location.replace(id ? '#recette/' + id : '#recettes'); },
    // Planning
    choisir: (el) => dialogueChoix(el.dataset.slot),
    'portions-choix': (el) => { etat.portions = +el.dataset.n; $$('[data-act=portions-choix]').forEach((b) => b.setAttribute('aria-pressed', b === el)); },
    affecter: (el) => { etat.planning[slotChoisi] = { r: el.dataset.id, p: etat.portions }; fermer(); rafraichir(); },
    planifier: (el) => dialoguePlanifier(el.dataset.id),
    poser: (el) => { etat.planning[el.dataset.slot] = { r: recetteAPlanifier, p: etat.portions }; sauver(); fermer(); annoncer(`Ajouté : ${nomSlot(el.dataset.slot).toLowerCase()}.`); },
    'portions-repas': (el) => { const x = etat.planning[el.dataset.slot]; x.p = entier(x.p + +el.dataset.d, 1, PORTIONS_MAX, 4); etat.portions = x.p; rafraichir(el); },
    'vider-case': (el) => { delete etat.planning[el.dataset.slot]; rafraichir(); $(`[data-act=choisir][data-slot="${el.dataset.slot}"]`).focus(); },
    'vider-planning': () => confirmer('Vider la semaine ?', 'Tous les repas planifiés seront retirés. Votre liste de courses ne change pas.', 'Vider', () => { etat.planning = {}; rafraichir(); }),
    generer: () => {
      generer();
      if (route().nom === 'courses') rendre(); else location.hash = '#courses';
      const { acheter, maison } = articles();
      annoncer(`${pluriel(acheter.length, 'article')} à acheter${maison.length ? `, ${maison.length} déjà à la maison` : ''}.`);
    },
    // Courses
    cocher: (el) => { const a = articles().acheter.find((x) => x.cle === el.dataset.cle); if (el.checked) etat.courses.ok[a.cle] = a.qte; else delete etat.courses.ok[a.cle]; rafraichir(el); },
    deja: (el) => {
      const a = articles().acheter.find((x) => x.cle === el.dataset.cle);
      basculerStock(a.nom, true); delete etat.courses.ok[a.cle];
      etat.courses.lignes = etat.courses.lignes.filter((l) => !(l.manuel && C.cle(l.nom) === a.cle));
      rafraichir(); annoncer(`${a.nom} : déjà en stock.`);
    },
    oter: (el) => { etat.courses.lignes = etat.courses.lignes.filter((l) => C.cle(l.nom) !== el.dataset.cle); delete etat.courses.ok[el.dataset.cle]; rafraichir(); },
    racheter: (el) => { const a = articles().maison.find((x) => x.cle === el.dataset.cle); basculerStock(a.nom, false); rafraichir(); },
    ranger: () => {
      const faits = articles().acheter.filter((a) => a.ok), cles = new Set(faits.map((a) => a.cle));
      for (const a of faits) if (a.rayon !== 'autres') basculerStock(a.nom, true);
      // Les articles hors cuisine et les ajouts à la main quittent simplement la liste.
      etat.courses.lignes = etat.courses.lignes.filter((l) => { const c = C.cle(l.nom); return !cles.has(c) || (!l.manuel && enStock(c)); });
      etat.courses.ok = {};
      rafraichir(); annoncer(`${pluriel(faits.length, 'article')} rangé${faits.length > 1 ? 's' : ''}.`);
    },
    'vider-courses': () => confirmer('Vider la liste ?', 'Tous les articles seront retirés, y compris ceux ajoutés à la main.', 'Vider', () => { etat.courses = { lignes: [], ok: {}, sig: '' }; rafraichir(); }),
    copier: async () => {
      const l = articles().acheter.filter((a) => !a.ok);
      if (!l.length) { annoncer('Tout est déjà coché, il n’y a rien à copier.'); return; }
      const t = C.texteListe(l);
      if (await copier(t)) annoncer(`Liste copiée (${pluriel(l.length, 'article')} à acheter). Collez-la dans WhatsApp ou Notes.`, 4500);
      else { ouvrir(`<h2>Copiez votre liste</h2><p>Le navigateur bloque la copie automatique. Sélectionnez le texte ci-dessous.</p><textarea readonly rows="12">${esc(t)}</textarea><div class="actions"><button class="btn" data-act="fermer">Fermer</button></div>`); $('textarea', dialogue).select(); }
    },
    // Frigo
    stock: (el) => { const oui = el.getAttribute('aria-pressed') !== 'true'; basculerStock(el.dataset.nom, oui); sauver(); el.setAttribute('aria-pressed', oui); $('#possibles').innerHTML = resultatsFrigo(); $('#compte').textContent = compteStock(); $('#vider-stock').hidden = !etat.stock.length; },
    'vider-stock': () => confirmer('Tout décocher ?', 'Votre frigo et vos placards seront considérés comme vides.', 'Tout décocher', () => { etat.stock = []; rafraichir(); }),
    // Cuisine
    lancer: basculerMinuteur,
    minutes: (el) => { const k = etat.cuisine.etape, t = minuteur(k), s = Math.max(0, secondes(t) + el.dataset.d * 60); fixer(k, t.fin && s > 0 ? { reste: s, fin: Date.now() + s * 1000 } : { reste: s }); majMinuteur(); },
    remise: () => { fixer(etat.cuisine.etape, {}); majMinuteur(); },
    pas: (el) => allerEtape(etat.cuisine.etape + +el.dataset.d),
    aller: (el) => allerEtape(+el.dataset.k),
    'quitter-cuisine': () => { location.hash = '#recette/' + etat.cuisine.id; },
    finir: () => {
      const id = etat.cuisine.id, fin = () => { etat.cuisine = null; sauver(); location.hash = '#recette/' + id; annoncer('Bon appétit !'); };
      if (Object.keys(etat.cuisine.t).some((k) => minuteur(k).fin)) confirmer('Un minuteur tourne encore', 'Terminer la recette l’arrêtera.', 'Terminer quand même', fin); else fin();
    },
  };
  document.addEventListener('click', (e) => {
    if (e.target === dialogue) { const b = dialogue.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) fermer(); return; }
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) ACTIONS[el.dataset.act](el);
  });

  let minuterieBrouillon;
  function noterBrouillon() {
    clearTimeout(minuterieBrouillon);
    const f = $('#formulaire');
    if (!f) return;
    etat.brouillon = { pour: f.dataset.id, r: lireFormulaire(f) };
    minuterieBrouillon = setTimeout(sauver, 400);
  }
  document.addEventListener('input', (e) => {
    const c = e.target;
    if (c.id === 'q') { ui.q = c.value; $('#resultats').innerHTML = grille(); }
    else if (c.id === 'q-choix') $('#choix').innerHTML = listeChoix(c.value);
    else if (c.id === 'q-frigo') { ui.filtreFrigo = c.value; $('#puces').innerHTML = pucesFrigo(); }
    else if (c.closest('#formulaire')) {
      const li = c.closest('.rang-ing');
      if (li && c.name === 'nom' && !('force' in li.dataset) && c.value.trim()) $('[name=rayon]', li).value = C.rayonDe(c.value);
      if (li && c.name === 'nom') li.dataset.alt = '';
      if (li && c.name === 'rayon') li.dataset.force = '';
      noterBrouillon();
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    e.preventDefault();
    if (f.id === 'formulaire') { clearTimeout(minuterieBrouillon); enregistrerRecette(f); }
    if (f.id === 'ajout') {
      const a = C.lireArticle(f.elements.article.value);
      if (!C.cle(a.nom)) { f.elements.article.focus(); return; }
      etat.courses.lignes.push({ ...a, nom: C.nomPropre(a.nom), rayon: rayonIngredient(a.nom), pour: '', manuel: true });
      sauver(); rendre(); $('#ajout input').focus();
      annoncer(`${C.nomPropre(a.nom)} ajouté à la liste.`);
    }
    if (f.id === 'ajout-stock') {
      const noms = f.elements.nom.value.split(/[,;\n]/).filter((n) => C.cle(n));
      noms.forEach((n) => basculerStock(resoudre(n), true));
      f.elements.nom.value = ui.filtreFrigo = '';
      sauver(); majFrigo(); f.elements.nom.focus();
    }
  });
  document.addEventListener('toggle', (e) => {
    if (e.target.id === 'ing-cuisine') ui.ingOuverts = e.target.open;
    if (e.target.classList && e.target.classList.contains('maison')) ui.maisonOuverte = e.target.open;
  }, true);
  $('#fichier').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importer(f); });

  // Raccourcis du mode cuisine. Espace pilote toujours le minuteur, Entrée active le bouton sélectionné.
  const enCuisine = (e) => $('.cuisine') && !dialogue.open && !e.ctrlKey && !e.metaKey && !e.altKey;
  document.addEventListener('keydown', (e) => {
    if (!enCuisine(e)) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) basculerMinuteur(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); allerEtape(etat.cuisine.etape + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); allerEtape(etat.cuisine.etape - 1); }
  });
  document.addEventListener('keyup', (e) => { if (enCuisine(e) && e.code === 'Space') e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { battement(); if ($('.cuisine')) garderEcran(true); } });

  addEventListener('hashchange', () => { fermer(); rendre(true); });
  // Un autre onglet a modifié les données : on les reprend, sauf pendant une saisie.
  addEventListener('storage', (e) => { if (e.key === CLE && !$('#formulaire')) { etat = charger(); majPastille(); rendre(); } });

  majPastille();
  rendre();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
