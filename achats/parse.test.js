// Lancer : node achats/parse.test.js
const assert = require('assert');
const parse = require('./parse.js');
const cases = {
  'pain 2 euros 50 café 1 euro 20 essence 45 euros': 'Pain=250|Café=120|Essence=4500',
  'Pain 2,50 € et café 1,20 €': 'Pain=250|Café=120',
  'pain 2 €50': 'Pain=250',
  "j'ai acheté du pain à 2 euros et du lait à 1 euro 50": 'Pain=200|Lait=150',
  "j'ai dépensé 45 euros d'essence": 'Essence=4500',
  '5 euros de pain 3 euros de café': 'Pain=500|Café=300',
  '5 euros de pain et café 3 euros': 'Pain=500|Café=300',
  '6 œufs 3 euros': '6 œufs=300',
  '2 cafés à 1 euro 50 chacun et un croissant 1 euro': '2 cafés=300|Croissant=100',
  'un café deux euros cinquante': 'Café=250',
  'taxi mille cinq cents francs': 'Taxi=150000',
  'riz 12 500 francs CFA': 'Riz=1250000',
  'riz 12.500 FCFA et huile 500 francs': 'Riz=1250000|Huile=50000',
  'courses quatre-vingt-dix-sept euros': 'Courses=9700',
  'courses soixante et onze euros': 'Courses=7100',
  'courses quatre-vingt-un dirhams': 'Courses=8100',
  'courses deux cent vingt-trois euros': 'Courses=22300',
  'pain 2,50 café 3': 'Pain=250|Café=300',
  'pain deux cinquante': 'Pain=250',
  'bonbon 50 centimes': 'Bonbon=50',
  'pain 1 euro et 5 centimes': 'Pain=105',
  'sandwich jambon et fromage 5 euros': 'Sandwich jambon et fromage=500',
  '12 euros': 'Achat=1200',
  'hier restaurant 30 euros': 'Restaurant=3000',
  'pharmacie 1 250,75 €': 'Pharmacie=125075',
  'bonjour': '',
  'une baguette': '',
};
for (const [t, want] of Object.entries(cases)) {
  assert.strictEqual(parse(t).items.map((x) => x.label + '=' + x.cents).join('|'), want, t);
}
assert.strictEqual(parse('hier restaurant 30 euros').daysAgo, 1);
assert.strictEqual(parse('avant-hier pain 3 euros').daysAgo, 2);
assert.strictEqual(parse('pain 2 euros café').rest, 'Café');
console.log(Object.keys(cases).length + ' phrases OK');
