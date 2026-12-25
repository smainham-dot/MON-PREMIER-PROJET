{
  const $ = (id) => document.getElementById(id);
  const KEY = 'mes-achats-v1';
  const DEFAUT = { items: [], cur: 'DA', voice: true, lang: 'fr', centimes: false, budgetMois: 0, budgetJour: 0, theme: '' };

  // Dates locales au format AAAA-MM-JJ
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const heure = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const date = (s) => new Date(s + 'T12:00');
  const decale = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const auj = (n = 0) => decale(iso(new Date()), -n);
  const decaleMois = (m, n) => { const d = date(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const finMois = (m) => decale(decaleMois(m, 1) + '-01', -1);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const fmt = (s, o) => date(s).toLocaleDateString('fr-FR', o);
  const nomJour = (s) => (s === auj() ? 'Aujourd’hui' : s === auj(1) ? 'Hier' : cap(fmt(s, { weekday: 'long', day: 'numeric', month: 'long', ...(s.slice(0, 4) !== auj().slice(0, 4) && { year: 'numeric' }) })));
  const dateValide = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(date(s)) && iso(date(s)) === s;

  // Rend un achat complet et sûr, ou null. Sert aux anciennes données et aux fichiers restaurés.
  function normalise(x) {
    if (!x || typeof x !== 'object' || !dateValide(x.day) || !Number.isSafeInteger(x.cents) || x.cents <= 0) return null;
    const label = String(x.label ?? '').trim().slice(0, 80) || 'Achat';
    const id = String(x.id || Date.now() + '-' + Math.random().toString(36).slice(2));
    let time = /^\d{2}:\d{2}$/.test(x.time) ? x.time : '';
    if (x.time === undefined) { // achats d'avant : l'heure se déduit de l'identifiant
      const d = new Date(parseInt(id, 10));
      if (!isNaN(d) && iso(d) === x.day) time = heure(d);
    }
    return { id, day: x.day, time, label, cents: x.cents, cat: Object.hasOwn(CATEGORIES, x.cat) ? x.cat : devineCategorie(label), ...(x.demo && { demo: true }) };
  }
  function charge() {
    let brut = null;
    try {
      brut = localStorage.getItem(KEY);
      const d = { ...DEFAUT, ...JSON.parse(brut) };
      d.items = (Array.isArray(d.items) ? d.items : []).map(normalise).filter(Boolean);
      return d;
    } catch {
      try { if (brut) localStorage.setItem(KEY + '-illisible', brut); } catch { /* stockage bloqué */ }
      return { ...DEFAUT, items: [] };
    }
  }
  let db = charge();
  // Enregistre ; en cas d'échec, revient à ce qui est réellement sauvegardé.
  function garde() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch { db = charge(); affiche(); avis('Impossible d’enregistrer : le stockage du navigateur est plein ou bloqué.'); return false; }
  }

  // Montants (en centièmes)
  const cur = () => db.cur;
  const entier = () => /DA|FCFA/.test(cur());
  const nombre = (c) => (c / 100).toLocaleString('fr-FR', { minimumFractionDigits: c % 100 || !entier() ? 2 : 0, maximumFractionDigits: 2 });
  const argent = (c) => nombre(c) + '\u00a0' + cur();
  const arrondi = (c) => (entier() ? Math.round(c / 100) * 100 : Math.round(c));
  const somme = (a) => a.reduce((t, x) => t + x.cents, 0);
  const lisMontant = (t) => { // « 1 250 », « 1.250 », « 2,50 » → centièmes, ou 0
    const s = t.replace(/\s/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.');
    const v = /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(s * 100) : 0;
    return v <= 1e13 ? v : 0;
  };
  const duMois = (m) => db.items.filter((x) => x.day.startsWith(m));
  const duJour = (d) => db.items.filter((x) => x.day === d);
  const recents = (a) => [...a].sort((x, y) => y.day.localeCompare(x.day) || (y.time || '').localeCompare(x.time || '') || y.id.localeCompare(x.id, 'fr', { numeric: true }));
  const pluriel = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
  const DIT = { '€': 'euros', FCFA: 'francs', DH: 'dirhams', DA: 'dinars', $: 'dollars' };
  const DIT_AR = { '€': 'يورو', FCFA: 'فرنك', DH: 'درهم', DA: 'دينار', $: 'دولار' };

  function el(tag, props = {}, ...enfants) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...enfants);
    return e;
  }
  function icone(nom) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + nom); s.append(u);
    return s;
  }
  const bouton = (nom, titre, fn) => { const b = el('button', { type: 'button', title: titre, onclick: fn }, icone(nom)); b.setAttribute('aria-label', titre); return b; };

  let minuterie;
  function avis(texte, action, fn) {
    clearTimeout(minuterie);
    $('avis').replaceChildren(texte);
    if (action) $('avis').append(' ', el('button', { type: 'button', textContent: action, onclick: () => { avis(''); fn(); } }));
    if (texte) minuterie = setTimeout(() => $('avis').replaceChildren(), 9000);
  }
  function confirme(titre, texte, choix) { // choix : [libellé, valeur, classe] ; renvoie null si annulé
    return new Promise((ok) => {
      let rep = null;
      const d = $('confirme');
      $('c-titre').textContent = titre; $('c-texte').textContent = texte;
      $('c-actions').replaceChildren(el('button', { textContent: 'Annuler', onclick: () => d.close() }),
        ...choix.map(([t, v, c]) => el('button', { textContent: t, className: c || '', onclick: () => { rep = v; d.close(); } })));
      d.onclose = () => ok(rep);
      d.showModal();
    });
  }

  /* ---------- Affichage ---------- */
  let vue = 'jour', jour = null, mois = null, choisi = null; // null = aujourd'hui / ce mois-ci, même après minuit
  const jourVu = () => jour || auj();
  const moisVu = () => mois || auj().slice(0, 7);

  function ligne(x) {
    const cat = CATEGORIES[x.cat].nom;
    return el('li', {}, el('span', { className: 'pastille' }, icone(x.cat)),
      el('span', { className: 'nom', dir: 'auto', textContent: x.label }), el('span', { className: 'prix', textContent: argent(x.cents) }),
      el('span', { className: 'info', textContent: (x.time ? x.time + ' · ' : '') + cat }),
      el('span', { className: 'outils' }, bouton('crayon', `Modifier ${x.label}`, () => modifie(x)), bouton('poubelle', `Supprimer ${x.label}`, () => supprime(x))));
  }
  function jauge(id, depense, budget, texte) {
    const b = $(id);
    b.hidden = !budget;
    if (!budget) return;
    const reste = budget - depense;
    b.classList.toggle('depasse', reste < 0);
    b.querySelector('i').style.width = Math.min(100, depense / budget * 100) + '%';
    b.querySelector('p').textContent = reste < 0 ? `Budget de ${argent(budget)} dépassé de ${argent(-reste)}` : `${texte} ${argent(reste)} sur ${argent(budget)}`;
  }
  function total(id, c) { $(id).textContent = argent(c); $(id).classList.toggle('long', argent(c).length > 10); }

  function affiche() {
    for (const v of ['jour', 'bilan', 'reglages']) $('vue-' + v).hidden = v !== vue;
    document.querySelectorAll('[data-vue]').forEach((b) => (b.dataset.vue === vue ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    document.querySelector('main').classList.toggle('large', vue === 'bilan');
    document.body.dataset.page = vue;
    $('demo').hidden = !db.items.some((x) => x.demo);
    ({ jour: afficheJour, bilan: afficheBilan, reglages: afficheReglages })[vue]();
  }

  function afficheJour() {
    const d = jourVu(), a = recents(duJour(d));
    $('j-titre').textContent = nomJour(d);
    $('j-suiv').disabled = d >= auj();
    $('j-date').value = d; $('j-date').max = auj();
    total('j-total', somme(a));
    $('j-sous').textContent = a.length ? pluriel(a.length, 'achat') : 'Aucun achat';
    jauge('j-budget', somme(a), db.budgetJour, 'Il reste');
    $('j-liste').replaceChildren(...a.map(ligne));
    $('j-vide').hidden = a.length > 0;
    $('j-vide-titre').textContent = d === auj() ? 'Rien de noté aujourd’hui' : 'Rien de noté ce jour-là';
    $('j-exemple').textContent = db.lang === 'ar' ? 'خبز 50 دينار وحليب 120 دينار' : `pain 50 ${DIT[cur()]} et lait 120 ${DIT[cur()]}`;
  }

  function afficheBilan() {
    const m = moisVu(), a = duMois(m), t = somme(a), enCours = m === auj().slice(0, 7);
    $('m-titre').textContent = cap(fmt(m + '-01', { month: 'long', year: 'numeric' }));
    $('m-suiv').disabled = m >= auj().slice(0, 7);
    total('m-total', t);

    // Mois en cours : on compare à la même période du mois dernier, sinon la baisse serait trompeuse.
    const av = decaleMois(m, -1), nom = fmt(av + '-01', { month: 'long' }), fin = +auj().slice(8);
    const partiel = enCours && fin < +finMois(av).slice(8);
    const avant = somme(duMois(av).filter((x) => !partiel || +x.day.slice(8) <= fin));
    const pct = avant ? Math.round((t - avant) / avant * 100) : 0;
    $('m-compare').textContent = avant ? `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct).toLocaleString('fr-FR')} % par rapport ${partiel ? `au 1er–${fin} ${nom}`.replace('1er–1 ', '1er ') : `au mois de ${nom}`.replace(/de (?=[ao])/, 'd’')} (${argent(avant)})`
      : `Pas de dépense notée en ${nom}${partiel ? ' à la même date' : ''}`;
    jauge('m-budget', t, db.budgetMois, 'Il reste');
    $('m-vide').hidden = a.length > 0;
    $('m-corps').hidden = !a.length;
    if (!a.length) return;

    // Moyenne sur les jours écoulés depuis le premier achat noté du mois
    const dernier = enCours ? auj() : finMois(m), premier = a.reduce((p, x) => (x.day < p ? x.day : p), dernier);
    const n = +dernier.slice(8) - +premier.slice(8) + 1;
    $('k-moy').textContent = argent(arrondi(t / n));
    $('k-moy-note').textContent = premier.endsWith('-01') ? `sur ${pluriel(n, 'jour')}` : `sur ${pluriel(n, 'jour')}, depuis le ${+premier.slice(8)}`;
    const max = a.reduce((p, x) => (x.cents > p.cents ? x : p));
    $('k-max').textContent = argent(max.cents);
    $('k-max-note').textContent = `${max.label}, le ${fmt(max.day, { day: 'numeric', month: 'long' })}`;
    $('k-nb').textContent = a.length.toLocaleString('fr-FR');
    $('k-nb-note').textContent = `sur ${pluriel(new Set(a.map((x) => x.day)).size, 'jour')} d’achats`;

    const parCat = Object.keys(CATEGORIES).map((c) => [c, somme(a.filter((x) => x.cat === c))]).filter(([, v]) => v).sort((x, y) => y[1] - x[1]);
    $('m-cats').replaceChildren(...parCat.map(([c, v]) => {
      const p = v / t * 100, barre = el('i');
      barre.style.width = p + '%';
      return el('li', {}, el('div', { className: 't' }, icone(c), el('span', { textContent: CATEGORIES[c].nom }), el('b', { textContent: argent(v) }), el('em', { textContent: p < 1 ? '< 1 %' : Math.round(p) + ' %' })),
        el('div', { className: 'b' }, barre));
    }));
    afficheGraphe(m, a);

    const garder = $('f-cat').value;
    $('f-cat').replaceChildren(new Option('Toutes les catégories', ''), ...parCat.map(([c]) => new Option(CATEGORIES[c].nom, c)));
    $('f-cat').value = parCat.some(([c]) => c === garder) ? garder : '';
    afficheListe();
  }

  // Plafond « rond » au-dessus du plus gros jour
  const plafond = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 5, 10].map((k) => k * p).find((k) => k >= v); };
  function afficheGraphe(m, a) {
    const nb = +finMois(m).slice(8), parJour = Array(nb + 1).fill(0);
    for (const x of a) parJour[+x.day.slice(8)] += x.cents;
    const haut = plafond(Math.max(...parJour));
    if (!choisi || !choisi.startsWith(m)) choisi = a.reduce((p, x) => (x.day > p ? x.day : p), '');
    const g = $('graphe'), sel = +choisi.slice(8);
    g.replaceChildren(...[1, .5].map((f) => {
      const r = el('div', { className: 'repere', textContent: nombre(haut * f) });
      r.style.bottom = `calc((100% - 18px) * ${f})`;
      return r;
    }), ...parJour.slice(1).map((v, i) => {
      const barre = el('i'), d = el('div', { className: 'jour' + (i + 1 === sel ? ' choisi' : ''), title: `Le ${i + 1} : ${argent(v)}` }, barre);
      barre.style.height = v ? `max(3px, ${v / haut * 100}%)` : '0';
      if (i === 0 || (i + 1) % 5 === 0) d.append(el('span', { textContent: i + 1 }));
      return d;
    }));
    const texte = `${cap(fmt(choisi, { weekday: 'long', day: 'numeric' }))} : ${argent(parJour[sel])}`;
    g.setAttribute('aria-valuemax', nb); g.setAttribute('aria-valuenow', sel); g.setAttribute('aria-valuetext', texte);
    $('g-lecture').firstElementChild.textContent = texte;
    $('g-ouvrir').disabled = choisi > auj();
  }
  const AXE = 48; // largeur de l'échelle, comme dans styles.css
  const choisitJour = (n) => {
    const m = moisVu();
    choisi = `${m}-${pad(Math.max(1, Math.min(+finMois(m).slice(8), n)))}`;
    afficheGraphe(m, duMois(m));
  };
  $('graphe').onpointerdown = $('graphe').onpointermove = (e) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const r = $('graphe').getBoundingClientRect(), n = Math.floor((e.clientX - r.left - AXE) / (r.width - AXE) * +finMois(moisVu()).slice(8)) + 1;
    if (n !== +choisi.slice(8)) choisitJour(n);
  };
  $('graphe').onkeydown = (e) => {
    const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (n) { e.preventDefault(); choisitJour(+choisi.slice(8) + n); }
  };
  $('g-ouvrir').onclick = () => { jour = choisi === auj() ? null : choisi; va('jour'); };

  function afficheListe() {
    const q = texteSimple($('f-texte').value).trim(), c = $('f-cat').value;
    const a = recents(duMois(moisVu())).filter((x) => (!c || x.cat === c) && (!q || texteSimple(x.label).includes(q)));
    $('f-resume').textContent = a.length ? (q || c ? `${pluriel(a.length, 'achat')} : ${argent(somme(a))}` : '') : 'Aucun achat ne correspond.';
    $('m-liste').replaceChildren(...[...new Set(a.map((x) => x.day))].map((d) => {
      const ce = a.filter((x) => x.day === d);
      return el('div', {}, el('h3', {}, el('span', { textContent: nomJour(d) }), el('span', { textContent: argent(somme(ce)) })), el('ul', { className: 'achats' }, ...ce.map(ligne)));
    }));
  }
  $('f-texte').oninput = $('f-cat').onchange = afficheListe;

  /* ---------- Navigation ---------- */
  function va(v) { vue = v; avis(''); affiche(); scrollTo(0, 0); }
  document.querySelectorAll('[data-vue]').forEach((b) => {
    b.onclick = () => { if (b.dataset.vue === 'jour') jour = null; if (b.dataset.vue === 'bilan' && vue !== 'bilan') mois = null; va(b.dataset.vue); };
  });
  const versJour = (d) => { jour = d >= auj() ? null : d; avis(''); affiche(); };
  $('j-prec').onclick = () => versJour(decale(jourVu(), -1));
  $('j-suiv').onclick = () => versJour(decale(jourVu(), 1));
  $('j-date').onchange = (e) => { if (dateValide(e.target.value)) versJour(e.target.value); };
  $('j-date').onclick = (e) => { try { e.target.showPicker(); } catch { /* le champ s'ouvre seul */ } };
  const versMois = (n) => { const m = decaleMois(moisVu(), n); mois = m >= auj().slice(0, 7) ? null : m; $('f-texte').value = ''; affiche(); };
  $('m-prec').onclick = () => versMois(-1);
  $('m-suiv').onclick = () => versMois(1);

  /* ---------- Fiche : validation, saisie, modification ---------- */
  let edite = null;
  // Une correction de catégorie est retenue pour les prochains achats du même nom
  const categorieDe = (label) => {
    const s = texteSimple(label), deja = label && db.items.findLast((x) => !x.demo && texteSimple(x.label) === s);
    return deja ? deja.cat : devineCategorie(label);
  };
  function champs({ label = '', cents = 0, cat }) {
    const nom = el('input', { className: 'article', value: label, maxLength: 80, dir: 'auto', autocomplete: 'off', placeholder: 'Par exemple : pain' });
    const prix = el('input', { className: 'montant', value: cents ? nombre(cents) : '', inputMode: 'decimal', autocomplete: 'off', placeholder: '0' });
    const choix = el('select', { className: 'categorie' }, ...Object.entries(CATEGORIES).map(([id, c]) => new Option(c.nom, id)));
    choix.value = cat || categorieDe(label);
    let manuel = !!cat;
    choix.onchange = () => { manuel = true; };
    nom.oninput = () => { if (!manuel) choix.value = categorieDe(nom.value.trim()); };
    // « pain 50 » tapé ou dicté au clavier dans la case Article : on répartit
    nom.onchange = () => {
      const v = nom.value.trim();
      if (edite || prix.value || !/(\s\d[\d\s.,]*|\d\s*(da|dzd|dinars?|دج|دينار))$/i.test(v)) return;
      const r = analyse(v).items;
      if (r.length) bloc.replaceWith(...r.map(champs));
      croix();
    };
    prix.oninput = () => { prix.classList.remove('erreur'); bloc.querySelector('.faute')?.remove(); };
    const bloc = el('fieldset', {}, el('label', {}, 'Article', nom),
      el('div', { className: 'paire' }, el('label', {}, `Montant (${cur()})`, prix), el('label', {}, 'Catégorie', choix)));
    return bloc;
  }
  function croix() { // plusieurs achats dictés d'un coup : chacun peut être retiré
    const blocs = [...$('f-lignes').children];
    blocs.forEach((b) => b.querySelector('.oter')?.remove());
    if (blocs.length > 1) blocs.forEach((b) => { const o = bouton('croix', 'Retirer cet achat', () => { b.remove(); croix(); }); o.className = 'oter'; b.prepend(o); });
  }
  function ouvreFiche(titre, lignes, d, note = '') {
    $('f-titre').textContent = titre;
    $('f-note').textContent = note; $('f-note').hidden = !note;
    $('f-lignes').replaceChildren(...lignes.map(champs));
    croix();
    $('f-date').value = d; $('f-date').max = auj();
    $('fiche').showModal();
    $('fiche').scrollTop = 0;
    const videNom = [...document.querySelectorAll('.article')].find((i) => !i.value), videPrix = [...document.querySelectorAll('.montant')].find((i) => !i.value);
    (videNom || videPrix || $('f-form').querySelector('.plein')).focus();
  }
  const saisie = (note) => { edite = null; ouvreFiche('Nouvel achat', [{}], jourVu(), note); };
  const modifie = (x) => { edite = x.id; ouvreFiche('Modifier l’achat', [x], x.day); };
  function supprime(x) {
    const i = db.items.findIndex((y) => y.id === x.id);
    if (i < 0) return;
    const [parti] = db.items.splice(i, 1);
    if (!garde()) return;
    affiche();
    avis(`« ${parti.label} » supprimé.`, 'Annuler', () => { db.items.push(parti); if (garde()) affiche(); });
  }
  $('ecrire').onclick = () => saisie();
  $('f-annuler').onclick = () => $('fiche').close();
  $('f-form').onsubmit = (e) => {
    e.preventDefault();
    const lus = [...$('f-lignes').children].map((b) => ({ b, label: b.querySelector('.article').value.trim() || 'Achat', cents: lisMontant(b.querySelector('.montant').value), cat: b.querySelector('.categorie').value }));
    $('f-lignes').querySelectorAll('.faute').forEach((f) => f.remove());
    const faux = lus.filter((l) => !l.cents);
    for (const { b } of faux) {
      b.querySelector('.montant').classList.add('erreur');
      b.querySelector('.montant').after(el('span', { className: 'faute', textContent: 'Écrivez le montant' }));
    }
    if (faux.length) return faux[0].b.querySelector('.montant').focus();
    const d = $('f-date').value;
    if (!dateValide(d) || d > auj()) { avis(''); $('f-date').classList.add('erreur'); return $('f-date').focus(); }
    $('f-date').classList.remove('erreur');
    $('fiche').close();
    if (edite) {
      const x = db.items.find((i) => i.id === edite);
      if (!x) return;
      if (x.day !== d) x.time = '';
      Object.assign(x, { label: lus[0].label, cents: lus[0].cents, cat: lus[0].cat, day: d });
      delete x.demo;
      if (garde()) { affiche(); avis('Achat modifié.'); }
      return;
    }
    const t = Date.now(), time = d === auj() ? heure(new Date()) : '';
    const neufs = lus.map(({ label, cents, cat }, i) => ({ id: `${t}-${i}`, day: d, time, label, cents, cat }));
    db.items.push(...neufs);
    if (!garde()) return;
    jour = d === auj() ? null : d;
    va('jour');
    const ids = neufs.map((x) => x.id), tot = somme(duJour(d));
    avis(neufs.length > 1 ? `${neufs.length} achats notés.` : 'Achat noté.', 'Annuler', () => { db.items = db.items.filter((x) => !ids.includes(x.id)); if (garde()) affiche(); });
    if (dicte) parle(`C’est noté. Total : ${nombre(tot)} ${DIT[cur()]}.`, `تم التسجيل. المجموع ${nombre(tot)} ${DIT_AR[cur()]}`);
  };
  $('fiche').onclose = () => { edite = null; };

  /* ---------- Dictée ---------- */
  const analyse = (t) => parseAchats(t, { dz: cur() === 'DA', centimes: cur() === 'DA' && db.centimes });
  let dicte = false;
  function parle(fr, ar) {
    if (!db.voice || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(db.lang === 'ar' ? ar : fr);
    u.lang = db.lang === 'ar' ? 'ar-SA' : 'fr-FR';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  function entendu(texte) {
    const r = analyse(texte), lignes = [...r.items];
    if (r.rest) lignes.push({ label: r.rest }); // article sans montant : à compléter
    if (!lignes.length) lignes.push({});
    const devise = r.currency && r.currency !== cur() ? ` Montant noté en ${cur()}, sans conversion.` : '';
    edite = null;
    ouvreFiche(lignes.length > 1 ? 'Vérifiez vos achats' : 'Vérifiez l’achat', lignes, r.daysAgo ? auj(r.daysAgo) : jourVu(), `J’ai entendu : « ${texte} ».${devise}`);
  }

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const AU_CLAVIER = 'En attendant, écrivez votre achat ici.';
  const ERREURS = {
    'not-allowed': `Le micro est bloqué. Autorisez-le dans les réglages du site (à gauche de l’adresse), avec Chrome ou Edge. ${AU_CLAVIER}`,
    'service-not-allowed': `La dictée n’est pas disponible dans ce navigateur. Essayez avec Chrome ou Edge. ${AU_CLAVIER}`,
    'language-not-supported': `Ce navigateur ne sait pas dicter dans cette langue. ${AU_CLAVIER}`,
    'audio-capture': `Aucun micro trouvé. ${AU_CLAVIER}`,
    network: `La dictée a besoin d’internet. ${AU_CLAVIER}`,
  };
  let rec = null, arabe = 'ar-DZ';
  function ecoute() {
    avis('');
    if (!window.isSecureContext) return saisie(`Le micro ne marche que sur une adresse sécurisée (https) ou sur localhost. ${AU_CLAVIER}`);
    if (!SR) return saisie(`Ce navigateur ne sait pas écouter. Pour dicter, ouvrez l’app dans Chrome ou Edge. ${AU_CLAVIER}`);
    window.speechSynthesis?.cancel();
    let texte = '', erreur = '', fini = false;
    const r = new SR();
    r.lang = db.lang === 'ar' ? arabe : 'fr-FR'; r.interimResults = true; r.continuous = false;
    const termine = (annule) => {
      if (fini) return;
      fini = true; rec = null;
      if (annule) { try { r.abort(); } catch { /* déjà arrêté */ } }
      if (!annule && erreur === 'language-not-supported' && r.lang === 'ar-DZ') { arabe = 'ar-SA'; return ecoute(); }
      if ($('ecoute').open) $('ecoute').close();
      if (annule) return;
      dicte = !!texte;
      if (texte) entendu(texte);
      else if (ERREURS[erreur]) saisie(ERREURS[erreur]);
      else avis('Je n’ai rien entendu.', 'Réessayer', ecoute);
    };
    r.onresult = (e) => { texte = [...e.results].map((x) => x[0].transcript.trim()).join(' ').trim(); $('e-texte').textContent = texte; };
    r.onerror = (e) => { erreur = e.error; };
    r.onend = () => termine(false);
    rec = { stop: () => { try { r.stop(); } catch { /* déjà arrêté */ } setTimeout(() => termine(false), 2500); }, annule: () => termine(true) };
    $('e-texte').textContent = '';
    if (!$('ecoute').open) $('ecoute').showModal();
    $('e-stop').focus();
    try { r.start(); } catch { erreur = 'service-not-allowed'; termine(false); }
  }
  $('micro').onclick = ecoute;
  $('ecrire').addEventListener('click', () => { dicte = false; });
  $('e-stop').onclick = () => rec?.stop();
  $('e-annuler').onclick = () => $('ecoute').close();
  $('ecoute').onclose = () => rec?.annule();

  /* ---------- Réglages ---------- */
  function theme() {
    if (db.theme) document.documentElement.dataset.theme = db.theme; else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--tete').trim();
  }
  function afficheReglages() {
    $('r-mois').value = db.budgetMois ? nombre(db.budgetMois) : '';
    $('r-jour').value = db.budgetJour ? nombre(db.budgetJour) : '';
    jauge('r-budget', somme(duMois(auj().slice(0, 7))), db.budgetMois, 'Ce mois-ci, il reste');
    $('r-langue').value = db.lang; $('r-voix').checked = db.voice; $('r-cent').value = db.centimes ? '1' : '';
    $('r-cent-l').hidden = cur() !== 'DA';
    $('r-theme').value = db.theme; $('r-monnaie').value = cur();
    $('d-exemples').hidden = db.items.some((x) => x.demo);
  }
  const regle = (id, fn) => { $(id).onchange = (e) => { fn(e.target); if (garde()) { theme(); affiche(); } }; };
  const budget = (cle) => (i) => {
    const v = lisMontant(i.value);
    if (i.value.trim() && !v) avis('Je n’ai pas compris ce montant. Écrivez par exemple 30 000.');
    else { db[cle] = v; avis(v ? 'Budget enregistré.' : 'Budget retiré.'); }
  };
  regle('r-mois', budget('budgetMois'));
  regle('r-jour', budget('budgetJour'));
  regle('r-langue', (i) => { db.lang = i.value; });
  regle('r-voix', (i) => { db.voice = i.checked; });
  regle('r-cent', (i) => { db.centimes = !!i.value; });
  regle('r-theme', (i) => { db.theme = i.value; });
  regle('r-monnaie', (i) => { db.cur = i.value; });

  /* ---------- Données ---------- */
  async function donne(contenu, nom, type) {
    const f = new File([contenu], nom, { type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = el('a', { href: URL.createObjectURL(f), download: nom });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    avis(`Fichier ${nom} téléchargé.`);
  }
  $('d-csv').onclick = () => {
    if (!db.items.length) return avis('Aucun achat à exporter pour l’instant.');
    // L'apostrophe empêche un tableur d'exécuter un libellé comme une formule
    const q = (s) => `"${s.replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const l = recents(db.items).reverse().map((x) => [x.day.split('-').reverse().join('/'), x.time, q(x.label), q(CATEGORIES[x.cat].nom), (x.cents / 100).toFixed(2).replace('.', ','), cur()].join(';'));
    donne('\ufeffDate;Heure;Achat;Catégorie;Montant;Monnaie\r\n' + l.join('\r\n') + '\r\n', `mes-achats-${auj()}.csv`, 'text/csv');
  };
  $('d-json').onclick = () => donne(JSON.stringify({ app: 'mes-achats', version: 2, date: new Date().toISOString(), ...db }, null, 1), `mes-achats-${auj()}.json`, 'application/json');
  $('d-restaurer').onclick = () => $('d-fichier').click();
  $('d-fichier').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let lu;
    try { lu = JSON.parse(await f.text()); } catch { lu = null; }
    if (!Array.isArray(lu?.items)) return avis('Ce fichier n’est pas une sauvegarde de Mes Achats. Rien n’a été changé.');
    const vus = new Set(), items = lu.items.map(normalise).filter((x) => x && !vus.has(x.id) && vus.add(x.id)), rates = lu.items.length - items.length;
    if (!items.length) return avis('Cette sauvegarde ne contient aucun achat. Rien n’a été changé.');
    const rep = db.items.length ? await confirme('Restaurer la sauvegarde ?', `Le fichier contient ${pluriel(items.length, 'achat')}. Vous en avez ${db.items.length.toLocaleString('fr-FR')} ici.`, [['Ajouter aux miens', 'ajoute', 'plein'], ['Tout remplacer', 'remplace', 'danger']]) : 'remplace';
    if (!rep) return;
    const avant = db;
    if (rep === 'ajoute') {
      const ici = new Set(db.items.map((x) => x.id));
      db = { ...db, items: [...db.items, ...items.filter((x) => !ici.has(x.id))] };
    } else {
      const ok = { cur: Object.hasOwn(DIT, lu.cur), voice: typeof lu.voice === 'boolean', lang: ['fr', 'ar'].includes(lu.lang), centimes: typeof lu.centimes === 'boolean', theme: ['', 'clair', 'sombre'].includes(lu.theme), budgetMois: Number.isSafeInteger(lu.budgetMois) && lu.budgetMois >= 0, budgetJour: Number.isSafeInteger(lu.budgetJour) && lu.budgetJour >= 0 };
      db = { ...db, items };
      for (const k in ok) if (ok[k]) db[k] = lu[k];
    }
    if (!garde()) return;
    theme(); affiche();
    const plus = rep === 'ajoute' ? db.items.length - avant.items.length : items.length;
    avis(`${plus ? pluriel(plus, 'achat') + ' restauré' + (plus > 1 ? 's' : '') : 'Tous ces achats étaient déjà là'}.${rates ? ` ${pluriel(rates, 'ligne')} illisible${rates > 1 ? 's' : ''} ou en double.` : ''}`, 'Annuler', () => { db = avant; if (garde()) { theme(); affiche(); } });
  };
  $('d-effacer').onclick = async () => {
    if (!db.items.length) return avis('Il n’y a aucun achat à effacer.');
    if (!await confirme('Effacer tous les achats ?', `${pluriel(db.items.length, 'achat')} et vos budgets seront supprimés de cet appareil. Sans sauvegarde JSON, c’est définitif.`, [['Tout effacer', true, 'danger']])) return;
    db = { ...db, items: [], budgetMois: 0, budgetJour: 0 };
    try { localStorage.removeItem(KEY + '-illisible'); } catch { /* stockage bloqué */ }
    if (garde()) { affiche(); avis('Tous les achats sont effacés.'); }
  };
  $('d-exemples').onclick = () => {
    const modeles = [['Pain', 50, '08:10'], ['Café', 100, '09:30'], ['Lait', 140, '08:15'], ['Légumes', 850, '11:20'], ['Essence', 700, '17:45'], ['Sandwich', 350, '12:40'], ['Sardines', 900, '11:05'], ['Dattes', 600, '16:30'],
      ['Vitamines', 1200, '15:10'], ['Produit ménager', 450, '18:00'], ['Pizza', 700, '20:15'], ['Lavage scooter', 300, '14:20'], ['Huile', 650, '10:50'], ['Recharge téléphone', 1000, '19:05'], ['Poulet', 1100, '11:40'], ['Cahiers', 380, '16:05']];
    const n = +auj().slice(8) + +finMois(decaleMois(auj().slice(0, 7), -1)).slice(8);
    const ex = [];
    for (let k = 0; k < n; k++) for (let j = 0; j < (k ? (k * 7) % 4 : 3); j++) {
      const [label, prix, time] = modeles[(k * 5 + j * 3) % modeles.length];
      ex.push({ id: `demo-${k}-${j}`, day: auj(k), time, label, cents: (prix + ((k * 3 + j) % 4) * 10) * 100, cat: devineCategorie(label), demo: true });
    }
    db.items.push(...ex);
    if (garde()) { jour = null; va('jour'); avis('Exemples chargés. Vos vrais achats ne sont pas touchés.'); }
  };
  $('demo-retirer').onclick = () => { db.items = db.items.filter((x) => !x.demo); if (garde()) { affiche(); avis('Exemples retirés.'); } };

  /* ---------- Installation et démarrage ---------- */
  let invite = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; $('installer').hidden = false; });
  addEventListener('appinstalled', () => { $('installer').hidden = true; });
  $('installer').onclick = () => { invite?.prompt(); invite = null; $('installer').hidden = true; };
  $('ios').hidden = !(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone);

  let vuLe = auj();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return rec?.annule();
    if (vuLe !== auj()) { vuLe = auj(); affiche(); } // l'app est restée ouverte après minuit
  });
  addEventListener('storage', (e) => { if (e.key === KEY) { db = charge(); theme(); affiche(); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  navigator.storage?.persist?.();
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  theme();
  affiche();
}
