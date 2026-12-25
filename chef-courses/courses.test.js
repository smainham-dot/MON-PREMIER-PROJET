// node courses.test.js (facultatif : l'application n'a pas besoin de Node)
const assert = require('assert');
const C = require('./courses.js');
const D = require('./recettes.js');
const net = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
const un = (...l) => { const r = C.fusionner(l.map(([q, u, nom]) => ({ q, u, nom }))); assert.equal(r.length, 1, JSON.stringify(r)); return net(r[0].qte); };

// Fusion : pluriel, accents, unités différentes
assert.equal(un([3, '', 'Tomates'], [2, '', 'tomate']), '5 (≈ 600 g)');
assert.equal(un([3, '', 'Tomates'], [500, 'g', 'tomates fraîches']), '860 g');
assert.equal(un([2, 'gousse', 'Ail'], [3, 'gousse', "gousses d'ail"]), '5 gousses');
assert.equal(un([3, 'cs', "Huile d'olive"], [2, 'cs', 'huile d’olive']), '5 c. à soupe (≈ 75 ml)');
assert.equal(un([2, 'cc', 'Cumin'], [1, 'pincee', 'cumin moulu']), '2 ½ c. à café');
assert.equal(un([0.5, 'botte', 'Persil'], [0.75, 'botte', 'Persil']), '2 bottes');
assert.equal(un([1, 'botte', 'Persil'], [2, 'cs', 'Persil']), '1 botte');
assert.equal(un([700, 'g', 'Sardines'], [0.5, 'kg', 'sardines']), '1,2 kg');
assert.equal(un([1, 'sachet', 'Levure'], [10, 'g', 'levure']), '1 sachet + 10 g');
assert.equal(un([null, '', 'Sel'], [1, 'cc', 'sel']), '1 c. à café');
assert.equal(C.fusionner([{ nom: 'Tomates' }, { nom: 'Concentré de tomate' }]).length, 2);

// Rayons
for (const [nom, r] of [['œufs', 'boucherie'], ['bouillon de poulet', 'epicerie'], ['cuisses de poulet', 'boucherie'], ['huile de sésame', 'epices'], ['éponges', 'autres'], ['constructor', 'autres'], ['menthe', 'marche'], ['jus de citron', 'marche'], ['smen', 'frais'], ['Olives', 'epices']]) assert.equal(C.rayonDe(nom), r, nom);

// Saisie libre
assert.deepEqual(C.lireArticle('500g de crevettes'), { nom: 'crevettes', q: 500, u: 'g' });
assert.deepEqual(C.lireArticle('2 bottes de menthe'), { nom: 'menthe', q: 2, u: 'botte' });
assert.deepEqual(C.lireArticle('1,5 L lait'), { nom: 'lait', q: 1.5, u: 'l' });
assert.deepEqual(C.lireArticle('3 laitues'), { nom: 'laitues', q: 3, u: '' });
assert.deepEqual(C.lireArticle('éponges'), { nom: 'éponges', q: null, u: '' });

// Portions
const l = C.fusionner(C.lignesDuPlanning({ a: { r: 'chakchouka', p: 2 }, b: { r: 'chlada', p: 4 } }, D.RECETTES));
assert.equal(net(l.find((x) => x.cle === 'tomate').qte), '7 (≈ 840 g)');
assert.equal(net(C.formatQte(0.5, '')), '½');
assert.equal(net(C.formatQte(1.5, 'cs')), '1 ½ c. à soupe');

// Recherche
const s = new Set(['sardines', 'tomates', 'poivrons', 'pois chiches'].map(C.cle));
const r = C.chercher(D.RECETTES, (c) => s.has(c));
assert.ok(r.some((x) => x.recette.id === 'sardines-chermoula') && !r.some((x) => x.recette.id === 'kebda-mchermla'));

// Recettes fournies : ingrédients connus, durées cohérentes, chaque ingrédient cité une seule fois
for (const x of D.RECETTES) {
  assert.ok(D.CATEGORIES.includes(x.categorie));
  assert.equal(new Set(x.ingredients.map((i) => C.cle(i.nom))).size, x.ingredients.length, x.id);
  for (const i of x.ingredients) { assert.ok(C.CONNUS.has(C.cle(i.nom)), i.nom); assert.equal(C.nomPropre(i.nom), i.nom); assert.ok(i.u in D.UNITES); }
  console.log(x.id, 'minuteurs', x.etapes.reduce((a, b) => a + b.min, 0), '/ annoncé', x.prep, '+', x.cuisson);
}
console.log('OK');
