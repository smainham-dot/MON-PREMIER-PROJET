// Lancer : node achats/categories.test.js
const assert = require('assert');
const { devineCategorie, texteSimple } = require('./categories.js');
const cas = {
  alimentation: ['Pain', 'Légumes', '6 œufs', 'Sardines 1 kg', '3 kg de pommes', 'Dattes', 'Huile', "Huile d'olive", "Pack d'eau", 'Eau', 'Courses', 'Paquet de café', 'خبز', 'الحليب', 'خضرة', 'لحم'],
  cafe: ['Café', '2 cafés', 'Thé', 'Sandwich', 'Pizza', 'Déjeuner', 'قهوة'],
  transport: ['Essence', 'Vidange', 'Huile moteur 5W30', 'Pneu arrière', 'Parking', 'Taxi', 'Lavage', 'وقود', 'طاكسي'],
  maison: ["Facture d'électricité", 'Gaz', "Facture d'eau", 'Internet', 'Téléphone', 'Produits ménagers', 'Eau de javel', 'Bricolage'],
  sante: ['Pharmacie', 'Médecin', 'Vitamines', 'Compléments alimentaires', 'Huiles essentielles', 'Huile essentielle de lavande', 'دواء'],
  divers: ['Cadeau', 'Chaussures', 'Achat', 'Thermomètre', ''],
};
let n = 0;
for (const [id, liste] of Object.entries(cas)) for (const l of liste) { assert.strictEqual(devineCategorie(l), id, l); n++; }
assert.strictEqual(texteSimple('').trim(), '');
console.log(n + ' libellés OK');
