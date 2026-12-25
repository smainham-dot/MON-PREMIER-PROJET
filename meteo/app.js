'use strict';

/* ================= Configuration ================= */
const FUSEAU = 'Africa/Algiers';
const VILLES = [
  { id: 'baba', nom: 'Baba Hassen', court: 'Baba Hassen', lat: 36.6939, lon: 2.9717 },
  { id: 'belota', nom: 'Belota (Staouéli)', court: 'Belota', lat: 36.7544, lon: 2.8886 },
];
const CLE_DONNEES = 'meteo-trajet:donnees';
const CLE_VUE = 'meteo-trajet:vue';
const HEURE = 3600e3;
const FRAICHEUR = 15 * 60e3; // au-delà, on recharge automatiquement

const URL_API = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: VILLES.map((v) => v.lat).join(','),
  longitude: VILLES.map((v) => v.lon).join(','),
  current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
  hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max,sunrise,sunset',
  timezone: FUSEAU,
  wind_speed_unit: 'kmh',
  forecast_days: '7',
});

/* ================= Formats ================= */
const $ = (s) => document.querySelector(s);
const connu = (n) => typeof n === 'number' && Number.isFinite(n);
const nb = (n, dec = 0) => connu(n) ? (Number(n.toFixed(dec)) || 0).toLocaleString('fr-FR') : '–';
const dateFr = (options) => { const f = new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, ...options }); return (t) => f.format(t); };
const fmtHeure = dateFr({ hour: '2-digit', minute: '2-digit' });
const fmtH = dateFr({ hour: 'numeric', hourCycle: 'h23' });
const fmtJour = dateFr({ weekday: 'short' });
const fmtDate = dateFr({ day: 'numeric', month: 'long' });
const cleJour = dateFr({ year: 'numeric', month: '2-digit', day: '2-digit' });
const h = (t) => `${parseInt(fmtH(t), 10)}h`;
const majuscule = (s) => s[0].toUpperCase() + s.slice(1);

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const cardinal = (deg) => connu(deg) ? POINTS[Math.round(deg / 22.5) % 16] : '';
const niveauUV = (u) => !connu(u) ? '' : u < 3 ? 'faible' : u < 6 ? 'modéré' : u < 8 ? 'élevé' : u < 11 ? 'très élevé' : 'extrême';

/* ================= Codes météo (WMO) ================= */
// code : [description, famille de ciel, dessin]
const CODES = {
  0: ['Ciel dégagé', 'soleil', 'clair'], 1: ['Plutôt dégagé', 'soleil', 'clair'],
  2: ['Partiellement nuageux', 'soleil', 'eclaircies'], 3: ['Ciel couvert', 'nuages', 'couvert'],
  45: ['Brouillard', 'brume', 'brume'], 48: ['Brouillard givrant', 'brume', 'brume'],
  51: ['Bruine légère', 'pluie', 'bruine'], 53: ['Bruine', 'pluie', 'bruine'], 55: ['Bruine dense', 'pluie', 'pluie'],
  56: ['Bruine verglaçante', 'pluie', 'bruine'], 57: ['Forte bruine verglaçante', 'pluie', 'pluie'],
  61: ['Pluie faible', 'pluie', 'bruine'], 63: ['Pluie modérée', 'pluie', 'pluie'], 65: ['Forte pluie', 'pluie', 'pluie'],
  66: ['Pluie verglaçante', 'pluie', 'pluie'], 67: ['Forte pluie verglaçante', 'pluie', 'pluie'],
  71: ['Neige faible', 'neige', 'neige'], 73: ['Neige modérée', 'neige', 'neige'], 75: ['Forte neige', 'neige', 'neige'], 77: ['Neige en grains', 'neige', 'neige'],
  80: ['Averses légères', 'pluie', 'averses'], 81: ['Averses', 'pluie', 'pluie'], 82: ['Averses violentes', 'pluie', 'pluie'],
  85: ['Averses de neige', 'neige', 'neige'], 86: ['Fortes averses de neige', 'neige', 'neige'],
  95: ['Orage', 'orage', 'orage'], 96: ['Orage avec grêle', 'orage', 'orage'], 99: ['Orage violent avec grêle', 'orage', 'orage'],
};
const meteo = (code) => CODES[code] || ['Conditions inconnues', 'nuages', 'couvert'];

function icone(code, jour, taille) {
  const [texte, , dessin] = meteo(code);
  const rayons = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0-15v-5" transform="rotate(${a})"/>`).join('');
  const astre = (x, y, e) => `<g transform="translate(${x} ${y}) scale(${e})">` + (jour
    ? `<circle r="10.5" fill="#ffd04d"/><g stroke="#ffd04d" stroke-width="3.2" stroke-linecap="round">${rayons}</g>`
    : '<path d="M4-14A14 14 0 1 0 14 5 11.500 11.500 0 0 1 4-14Z" fill="#e6ecff"/>') + '</g>';
  const nuage = (teinte, y = 0) => `<path transform="translate(0 ${y})" d="M18 46a10 10 0 0 1-.6-20A14 14 0 0 1 44 23.500 11.300 11.300 0 0 1 46 46Z" fill="${teinte}"/>`;
  const gouttes = (xs) => `<g stroke="#7cc8ff" stroke-width="3.4" stroke-linecap="round">${xs.map((x) => `<path d="M${x} 47l-3 8"/>`).join('')}</g>`;
  const corps = {
    clair: () => astre(32, 32, 1.25),
    eclaircies: () => astre(42, 22, .8) + nuage('#f3f7fc', 4),
    couvert: () => `<g transform="translate(16 -3) scale(.75)">${nuage('#a9bacb')}</g>` + nuage('#e6edf4', 5),
    brume: () => nuage('#d3dce4', -7) + '<g stroke="#d3dce4" stroke-width="3.400" stroke-linecap="round"><path d="M14 47h36M20 55h26"/></g>',
    bruine: () => nuage('#dbe5ee', -5) + gouttes([27, 41]),
    pluie: () => nuage('#b9c9d8', -5) + gouttes([22, 33, 44]),
    averses: () => astre(43, 17, .7) + nuage('#e3ebf3', -4) + gouttes([27, 41]),
    neige: () => nuage('#e6edf4', -5) + '<g fill="#fff"><circle cx="22" cy="50" r="2.600"/><circle cx="33" cy="55" r="2.600"/><circle cx="44" cy="50" r="2.600"/></g>',
    orage: () => nuage('#a3b1c6', -6) + '<path d="M35 38l-9 12h6l-3 10 11-14h-6l4-8Z" fill="#ffd04d"/>',
  }[dessin]();
  return `<svg viewBox="0 0 64 64" width="${taille}" height="${taille}" role="img" aria-label="${texte}">${corps}</svg>`;
}

/* ================= Données ================= */
// L'API renvoie des heures locales sans décalage ; on les convertit en instants réels
// pour rester juste même si le téléphone est réglé sur un autre fuseau.
function normaliser(brut) {
  const instant = (iso) => Date.parse(iso.length === 10 ? `${iso}T12:00:00Z` : `${iso}:00Z`) - brut.utc_offset_seconds * 1000;
  const { hourly: x, daily: d, current: c } = brut;
  return {
    // Chez Open-Meteo, rafales, pluie et risque de pluie portent sur l'heure ÉCOULÉE :
    // la valeur « 15:00 » couvre 14h-15h. On la rattache donc au créneau « 14h ».
    heures: x.time.slice(0, -1).map((t, i) => ({
      t: instant(t),
      temp: x.temperature_2m[i], ressenti: x.apparent_temperature[i], humidite: x.relative_humidity_2m[i],
      code: x.weather_code[i], vent: x.wind_speed_10m[i], dir: x.wind_direction_10m[i], uv: x.uv_index[i],
      rafales: x.wind_gusts_10m[i + 1], risque: x.precipitation_probability[i + 1], pluie: x.precipitation[i + 1],
    })),
    jours: d.time.map((t, i) => ({
      t: instant(t), code: d.weather_code[i], min: d.temperature_2m_min[i], max: d.temperature_2m_max[i],
      risque: d.precipitation_probability_max[i], rafales: d.wind_gusts_10m_max[i],
      lever: instant(d.sunrise[i]), coucher: instant(d.sunset[i]),
    })),
    direct: {
      t: instant(c.time), temp: c.temperature_2m, ressenti: c.apparent_temperature, humidite: c.relative_humidity_2m,
      code: c.weather_code, vent: c.wind_speed_10m, dir: c.wind_direction_10m, rafales: c.wind_gusts_10m,
      intensite: connu(c.precipitation) ? c.precipitation * 3600 / (c.interval || 900) : null, // mm/h
    },
  };
}

const maxi = (...v) => { const c = v.filter(connu); return c.length ? Math.max(...c) : null; };
const heuresDepuis = (ville, maintenant, nombre) => ville.heures.filter((x) => x.t > maintenant - HEURE).slice(0, nombre);
const jourDe = (ville, t) => ville.jours.find((j) => cleJour(j.t) === cleJour(t));
function estJour(ville, t) {
  const j = jourDe(ville, t);
  return j ? t >= j.lever && t < j.coucher : true;
}

// Heure en cours, complétée par le relevé « en direct » s'il a moins d'une heure.
function actuel(ville, maintenant) {
  const base = heuresDepuis(ville, maintenant, 1)[0];
  const d = ville.direct;
  if (!base || maintenant - d.t > HEURE) return base;
  const fusion = { ...base };
  for (const k of ['temp', 'ressenti', 'humidite', 'code', 'vent', 'dir']) if (connu(d[k])) fusion[k] = d[k];
  fusion.rafales = maxi(base.rafales, d.rafales);
  fusion.pluie = maxi(base.pluie, d.intensite);
  return fusion;
}

/* ================= Trajet scooter ================= */
const NIVEAUX = {
  0: { classe: 'n0', signe: '✓', titre: 'Conditions idéales', mot: 'Idéal' },
  1: { classe: 'n1', signe: '!', titre: 'Vigilance (vent / chaussée humide)', mot: 'Vigilance' },
  2: { classe: 'n2', signe: '✕', titre: 'Déconseillé / Prudence maximale', mot: 'Déconseillé' },
  '-1': { classe: 'nx', signe: '?', titre: 'Données incomplètes', mot: 'Inconnu' },
};
function niveau({ rafales, risque, pluie, incomplet }) {
  if (rafales > 45 || risque > 55 || pluie > 0.5) return 2;
  if (rafales >= 30 || risque >= 20) return 1;
  return incomplet ? -1 : 0; // jamais « idéal » sans données complètes
}

// Pour chaque heure : la valeur la plus défavorable des deux communes.
function creneaux(villes, maintenant) {
  const [a, b] = villes.map((v) => {
    const liste = heuresDepuis(v, maintenant, 12);
    if (liste.length) liste[0] = actuel(v, maintenant);
    return liste;
  });
  return a.slice(0, b.length).map((x, i) => {
    const y = b[i];
    const c = {
      t: x.t,
      vent: maxi(x.vent, y.vent), rafales: maxi(x.rafales, y.rafales),
      risque: maxi(x.risque, y.risque), pluie: maxi(x.pluie, y.pluie),
      incomplet: [x, y].some((z) => !connu(z.rafales) || !connu(z.risque)),
      lieu: (y.rafales ?? -1) >= (x.rafales ?? -1) ? 'Staouéli' : 'Baba Hassen',
    };
    c.niveau = niveau(c);
    return c;
  });
}

// Première plage continue au meilleur niveau disponible (null si tout est rouge).
function meilleureFenetre(cs) {
  const ok = cs.filter((c) => c.niveau === 0 || c.niveau === 1);
  if (!ok.length) return null;
  const cible = Math.min(...ok.map((c) => c.niveau));
  const debut = cs.findIndex((c) => c.niveau === cible);
  let fin = debut;
  while (cs[fin + 1]?.niveau === cible) fin++;
  return { debut, fin, niveau: cible };
}

function conseil(cs) {
  const m = cs[0];
  const phrases = [];
  if (m.rafales > 45) phrases.push(`Rafales fortes signalées vers ${m.lieu} (${nb(m.rafales)} km/h) : prudence sur les portions exposées, mieux vaut reporter.`);
  else if (m.rafales >= 30) phrases.push(`Rafales sensibles vers ${m.lieu} (${nb(m.rafales)} km/h) : réduis l'allure sur les portions exposées.`);
  if (m.pluie > 0.5) phrases.push(`Pluie active cette heure-ci (${nb(m.pluie, 1)} mm/h) : chaussée glissante, distances de freinage allongées.`);
  else if (m.risque > 55) phrases.push(`Averses probables dans l'heure (${nb(m.risque)} %) : équipe-toi ou attends.`);
  else if (m.risque >= 20) phrases.push(`Risque de pluie de ${nb(m.risque)} % : la chaussée peut être humide.`);
  if (m.niveau === -1) phrases.push('Certaines mesures manquent pour cette heure : vérifie le ciel avant de partir.');
  if (m.niveau === 0) phrases.push(`Route favorable : rafales de ${nb(m.rafales)} km/h au plus et ${nb(m.risque)} % de risque de pluie.`);

  if (m.niveau === 0 || m.niveau === 1) {
    const i = cs.findIndex((c) => c.niveau > m.niveau);
    if (i > 0) {
      const c = cs[i];
      const quoi = c.niveau === 2
        ? (c.risque > 55 || c.pluie > 0.5 ? 'Averses probables' : `Rafales fortes (${nb(c.rafales)} km/h)`)
        : (c.rafales >= 30 ? 'Vent plus soutenu' : 'Risque de pluie');
      phrases.push(`${quoi} dès ${h(c.t)} : ${i > 1 ? `prévois de partir avant ${h(cs[i - 1].t)}` : 'pars sans tarder ou attends une accalmie'}.`);
    } else if (cs.every((c) => c.niveau === 0)) phrases.push('Rien à signaler sur les 12 prochaines heures.');
  }
  return phrases.join(' ');
}

function rendreTrajet(cs) {
  const m = cs[0];
  const n = NIVEAUX[m.niveau];
  const f = meilleureFenetre(cs);
  let plage = 'Aucune sur les 12 prochaines heures';
  if (f) {
    const fin = h(cs[f.fin].t + HEURE);
    plage = f.fin - f.debut === cs.length - 1 ? `Toute la période, jusqu'à ${fin}`
      : f.debut === 0 ? `Maintenant, jusqu'à ${fin}` : `De ${h(cs[f.debut].t)} à ${fin}`;
  }
  const mesure = (nom, val, unite) => `<div><dt>${nom}</dt><dd>${val} <small>${unite}</small></dd></div>`;
  $('#trajet').innerHTML = `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-10">
      <div>
        <h2 id="t-trajet" class="titre">Conseil trajet scooter</h2>
        <p class="doux mb-3 text-sm">Baba Hassen ↔ Belota (Staouéli), au plus défavorable des deux</p>
        <p class="badge ${n.classe}"><span class="signe" aria-hidden="true">${n.signe}</span>${n.titre}</p>
        <p class="conseil mt-3">${conseil(cs)}</p>
      </div>
      <div class="grid content-center gap-4">
        <dl class="mesure grid grid-cols-3 gap-2">
          ${mesure('Vent moyen', nb(m.vent), 'km/h')}${mesure('Rafales', nb(m.rafales), 'km/h')}${mesure('Risque de pluie', nb(m.risque), '%')}
        </dl>
        <p class="fenetre ${f ? NIVEAUX[f.niveau].classe : 'n2'} flex items-center gap-3">
          <span class="signe" aria-hidden="true">${f ? NIVEAUX[f.niveau].signe : '✕'}</span>
          <span><span class="doux block text-sm">Meilleure fenêtre pour partir</span><strong>${plage}</strong>${f?.niveau === 1 ? ' <span class="doux">(avec vigilance)</span>' : ''}</span>
        </p>
      </div>
    </div>`;

  const teinte = (v, moyen, fort) => v > fort ? 'fort' : v >= moyen ? 'moyen' : '';
  const ligne = (nom, unite, cellule) => `<tr><th scope="row">${nom}<small>${unite}</small></th>${cs.map(cellule).join('')}</tr>`;
  $('#trajet-heures').innerHTML = `
    <thead><tr><td></td>${cs.map((c, i) => `<th scope="col">${i ? h(c.t) : 'Actuel'}</th>`).join('')}</tr></thead>
    <tbody>
      ${ligne('Statut', 'du trajet', (c) => `<td class="${NIVEAUX[c.niveau].classe}"><span class="signe" role="img" aria-label="${NIVEAUX[c.niveau].mot}" title="${NIVEAUX[c.niveau].mot}">${NIVEAUX[c.niveau].signe}</span></td>`)}
      ${ligne('Vent', 'km/h', (c) => `<td>${nb(c.vent)}</td>`)}
      ${ligne('Rafales', 'km/h', (c) => `<td class="${teinte(c.rafales, 30, 45)}">${nb(c.rafales)}</td>`)}
      ${ligne('Pluie', 'risque %', (c) => `<td class="${c.pluie > 0.5 ? 'fort' : teinte(c.risque, 20, 55)}">${nb(c.risque)}</td>`)}
    </tbody>`;
}

/* ================= Vues ville et comparaison ================= */
const tuile = (nom, valeur, detail = '') => `<div class="tuile"><dt>${nom}</dt><dd>${valeur} <small>${detail}</small></dd></div>`;

function rendreVille(infos, ville, maintenant) {
  const a = actuel(ville, maintenant);
  const j = jourDe(ville, maintenant);
  const fleche = connu(a.dir) ? `<span class="fleche" style="transform:rotate(${a.dir + 180}deg)" aria-hidden="true">↑</span> ${cardinal(a.dir)}` : '';
  $('#hero').innerHTML = `
    <h2 class="titre">${infos.nom}</h2>
    <div class="my-3 flex items-center justify-between gap-3">
      <div>
        <p class="degres">${nb(a.temp)}°</p>
        <p class="mt-2 text-xl font-semibold">${meteo(a.code)[0]}</p>
        <p class="doux">Ressenti ${nb(a.ressenti)}°${j ? ` · min ${nb(j.min)}°, max ${nb(j.max)}°` : ''}</p>
      </div>
      ${icone(a.code, estJour(ville, maintenant), 120)}
    </div>
    <dl class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      ${tuile('Humidité', nb(a.humidite), '%')}
      ${tuile('Vent', nb(a.vent), `km/h ${fleche}`)}
      ${tuile('Rafales', nb(a.rafales), 'km/h')}
      ${tuile('Indice UV', nb(a.uv), niveauUV(a.uv))}
      ${tuile('Précipitations', nb(a.pluie, 1), 'mm/h')}
      ${tuile('Risque de pluie', nb(a.risque), '%')}
      ${tuile('Lever du soleil', j ? fmtHeure(j.lever) : '–')}
      ${tuile('Coucher', j ? fmtHeure(j.coucher) : '–')}
    </dl>`;

  $('#heures').innerHTML = heuresDepuis(ville, maintenant, 24).map((x, i) => {
    const v = i ? x : a;
    return `<li class="heure"><span>${i ? h(x.t) : 'Maintenant'}</span>${icone(v.code, estJour(ville, i ? x.t : maintenant), 42)}<b>${nb(v.temp)}°</b>
      <span title="Risque de pluie">💧 ${nb(v.risque)} %</span><span class="doux" title="Rafales (km/h)">💨 ${nb(v.rafales)} km/h</span></li>`;
  }).join('');

  const jours = ville.jours.filter((x) => cleJour(x.t) === cleJour(maintenant) || x.t > maintenant);
  const bas = Math.min(...jours.map((x) => x.min).filter(connu));
  const etendue = Math.max(1, Math.max(...jours.map((x) => x.max).filter(connu)) - bas);
  $('#jours').innerHTML = jours.map((x) => {
    const auj = cleJour(x.t) === cleJour(maintenant);
    return `<li class="jour">
      <span><strong>${auj ? 'Auj.' : majuscule(fmtJour(x.t))}</strong></span>${icone(x.code, true, 34)}
      <div class="thermo"><span class="doux">${nb(x.min)}°</span>
        <div class="piste"><i style="left:${(x.min - bas) / etendue * 100}%;width:${(x.max - x.min) / etendue * 100}%"></i></div>
        <span>${nb(x.max)}°</span></div>
      <div class="jour-infos"><span>Pluie ${nb(x.risque)} %</span><span>Rafales ${nb(x.rafales)} km/h</span></div></li>`;
  }).join('');
}

function rendreComparaison(villes, maintenant) {
  const [a, b] = villes.map((v) => actuel(v, maintenant));
  const lignes = [
    ['Température', 'temp', '°'], ['Ressenti', 'ressenti', '°'], ['Vent', 'vent', 'km/h'], ['Rafales', 'rafales', 'km/h'],
    ['Humidité', 'humidite', '%'], ['Risque de pluie', 'risque', '%'],
  ].map(([nom, cle, unite]) => {
    const u = unite === '°' ? '°' : ` <small>${unite}</small>`;
    const [x, y] = [a[cle], b[cle]];
    // Écart calculé sur les valeurs arrondies, pour coller à ce qui est affiché.
    const e = connu(x) && connu(y) ? Math.round(y) - Math.round(x) : null;
    const texte = e === null ? '–' : e === 0 ? '=' : `${e > 0 ? '+' : '−'}${Math.abs(e)}${unite === '°' ? '°' : unite === '%' ? ' <small>pts</small>' : u}`;
    return `<tr><th scope="row">${nom}</th><td>${nb(x)}${u}</td><td>${nb(y)}${u}</td><td>${texte}</td></tr>`;
  }).join('');
  $('#comparaison').innerHTML = `
    <h2 class="titre mb-3">En ce moment, côte à côte</h2>
    <div class="mb-4 grid grid-cols-2 gap-2 sm:gap-4">
      ${VILLES.map((v, i) => { const x = [a, b][i]; return `<div class="tuile flex flex-wrap items-center justify-between gap-2">
        <div><p class="font-semibold">${v.nom}</p><p class="text-4xl font-light">${nb(x.temp)}°</p><p class="doux text-sm">${meteo(x.code)[0]}</p></div>
        ${icone(x.code, estJour(villes[i], maintenant), 68)}</div>`; }).join('')}
    </div>
    <table class="compare">
      <thead><tr><th scope="col">Mesure</th><th scope="col">Baba Hassen</th><th scope="col">Belota</th><th scope="col">Écart</th></tr></thead>
      <tbody>${lignes}</tbody>
    </table>
    <p class="doux mt-3 text-sm">Écart = Belota par rapport à Baba Hassen.</p>`;
}

/* ================= État et affichage ================= */
const stock = {
  lire(cle) { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } },
};
const VUES = [...VILLES.map((v) => v.id), 'comparer'];
let vue = VUES.includes(stock.lire(CLE_VUE)) ? stock.lire(CLE_VUE) : 'baba';
let donnees = null; // { recu, villes }
let erreur = '';
let enCours = false;
let dernierEssai = 0;

function charger(sauvegarde) {
  try { donnees = { recu: sauvegarde.recu, villes: sauvegarde.brut.map(normaliser) }; return true; } catch { return false; }
}

function texteMaj() {
  if (!donnees) return '';
  const auj = cleJour(donnees.recu) === cleJour(Date.now());
  return `${auj ? '' : `le ${fmtDate(donnees.recu)} `}à ${fmtHeure(donnees.recu)}`;
}
const poser = (el, texte) => { if (el.textContent !== texte) el.textContent = texte; };

function afficher() {
  const maintenant = Date.now();
  // Une sauvegarde trop ancienne ne contient plus aucune heure utile.
  const utile = donnees && donnees.villes.every((v) => heuresDepuis(v, maintenant, 1).length);

  document.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.vue === vue)));
  $('#rafraichir').setAttribute('aria-busy', String(enCours));
  $('#contenu').hidden = !utile;
  $('#attente').hidden = utile || !enCours;
  poser($('#etat'), utile ? (enCours ? `Actualisation… (données reçues ${texteMaj()})` : `Mis à jour ${texteMaj()}`) : '');
  $('#alerte').hidden = !erreur;
  poser($('#alerte'), erreur && (utile ? `${erreur} Dernières données reçues ${texteMaj()}.` : `${erreur} Appuie sur le bouton de rafraîchissement pour réessayer.`));
  if (!utile) return;

  document.querySelectorAll('.vue-ville').forEach((s) => { s.hidden = vue === 'comparer'; });
  document.querySelectorAll('.vue-comparer').forEach((s) => { s.hidden = vue !== 'comparer'; });

  const i = Math.max(0, VILLES.findIndex((v) => v.id === vue));
  const ville = donnees.villes[i];
  document.body.dataset.ciel = meteo(actuel(ville, maintenant).code)[1];
  document.body.dataset.moment = estJour(ville, maintenant) ? 'jour' : 'nuit';
  $('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue('--haut').trim();

  rendreTrajet(creneaux(donnees.villes, maintenant));
  if (vue === 'comparer') rendreComparaison(donnees.villes, maintenant);
  else rendreVille(VILLES[i], ville, maintenant);
}

async function actualiser() {
  if (enCours) return;
  enCours = true;
  erreur = '';
  dernierEssai = Date.now();
  afficher();
  const arret = new AbortController();
  const minuteur = setTimeout(() => arret.abort(), 15e3);
  try {
    const r = await fetch(URL_API, { signal: arret.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 429 ? 'quota' : 'service');
    const brut = await r.json();
    const sauvegarde = { recu: Date.now(), brut };
    if (!Array.isArray(brut) || brut.length !== VILLES.length || !charger(sauvegarde)) throw new Error('service');
    stock.ecrire(CLE_DONNEES, sauvegarde);
  } catch (e) {
    erreur = !navigator.onLine ? 'Tu es hors ligne.'
      : e.name === 'AbortError' ? 'Le réseau est trop lent, la météo n\'a pas pu être chargée.'
      : e.message === 'quota' ? 'Limite de demandes du service météo atteinte pour ta connexion, réessaie plus tard.'
      : e.message === 'service' ? 'Le service météo ne répond pas correctement.'
      : 'Connexion au service météo impossible, vérifie ton réseau.';
  } finally {
    clearTimeout(minuteur);
    enCours = false;
    afficher();
  }
}

function choisirVue(v) {
  if (v === vue) return;
  vue = v;
  stock.ecrire(CLE_VUE, v);
  afficher();
}

function actualiserSiBesoin() {
  if (document.hidden) return;
  if (Date.now() - Math.max(donnees?.recu ?? 0, dernierEssai) > FRAICHEUR) actualiser();
  else afficher();
}

/* ================= Événements ================= */
document.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => choisirVue(b.dataset.vue)));
$('#rafraichir').addEventListener('click', actualiser);
// Un clic dans un carrousel ne doit pas lui donner les flèches du clavier (seule la touche Tab le fait).
document.querySelectorAll('.defile').forEach((d) => d.addEventListener('click', () => d.blur()));
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; // laisse Ctrl+C, Ctrl+R, Alt+←
  const touche = e.key.toLowerCase();
  if (touche === 'c') choisirVue('comparer');
  else if (touche === 'r') actualiser();
  else if (touche === 'arrowleft' || touche === 'arrowright') {
    if (e.target.matches?.('.defile:focus-visible')) return; // au clavier, les flèches font défiler le carrousel
    e.preventDefault();
    if (vue === 'comparer') choisirVue(touche === 'arrowleft' ? 'baba' : 'belota');
    else choisirVue(vue === 'baba' ? 'belota' : 'baba');
  }
});
addEventListener('online', actualiser);
document.addEventListener('visibilitychange', actualiserSiBesoin);
setInterval(actualiserSiBesoin, 60e3);

/* ================= Démarrage ================= */
charger(stock.lire(CLE_DONNEES)); // affichage immédiat de la dernière sauvegarde
actualiser();
// Le service worker n'existe qu'en HTTPS ou sur localhost.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
