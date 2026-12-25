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
const dz = {
  'خبز 50 دينار وحليب 100 دينار': 'خبز=5000|حليب=10000',
  'شريت خبز بخمسين دينار وحليب بمية وعشرين دينار': 'خبز=5000|حليب=12000',
  'قهوة خمسة وعشرين دينار': 'قهوة=2500',
  'لحم ألف وخمسمية دينار': 'لحم=150000',
  'لحم ألفين وميتين وخمسين دينار': 'لحم=225000',
  'لحم 3 آلاف و500 دينار': 'لحم=350000',
  'خضرة ٣٥٠ دج': 'خضرة=35000',
  'خضرة 1,200 د.ج': 'خضرة=120000',
  'طاكسي ثلاثمائة دينار جزائري وقود 1000 دينار': 'طاكسي=30000|وقود=100000',
  'خضرة عشرين ألف سنتيم': 'خضرة=20000',
  'خضرة 200 ألف فرنك': 'خضرة=200000',
  'قهوة مية دورو': 'قهوة=500',
  'زوج خبزات 50': 'زوج خبزات=5000',
  'زوج حليب ب 50 دينار للواحد': 'زوج حليب=10000',
  '50 دينار خبز و 100 دينار حليب': 'خبز=5000|حليب=10000',
  'البارح شريت دوا خمسة عشر دينار': 'دوا=1500',
  'خبز 50 حليب 100': 'خبز=5000|حليب=10000',
  'khobz 50 da et lait 120 dinars': 'Khobz=5000|Lait=12000',
  '2 pains 50': '2 pains=5000',
  'viande 2 mille dinars': 'Viande=200000',
  'essence vingt mille francs': 'Essence=20000',
  'tissu un million de centimes': 'Tissu=1000000',
  'خبز': '',
  '2 pains': '',
  '2 pains et lait 120': '2 pains et lait=12000',
  'essence deux mille dinars': 'Essence=200000',
  'café 150 da et sandwich 400 dinars': 'Café=15000|Sandwich=40000',
  '3 kg de pommes 450': '3 kg de pommes=45000',
};
const check = (list, o) => { for (const [t, want] of Object.entries(list)) assert.strictEqual(parse(t, o).items.map((x) => x.label + '=' + x.cents).join('|'), want, t); };
check(dz, { dz: true });
check({ 'خضرة عشرين ألف': 'خضرة=20000', 'لحم مليون ونص': 'لحم=1500000', 'viande 200 mille': 'Viande=200000', 'خبز 50 دينار': 'خبز=5000' }, { dz: true, centimes: true });
assert.strictEqual(parse('البارح خبز 50 دينار').daysAgo, 1);
assert.strictEqual(parse('أول أمس خبز 50 دينار').daysAgo, 2);
assert.strictEqual(parse('hier restaurant 30 euros').daysAgo, 1);
assert.strictEqual(parse('avant-hier pain 3 euros').daysAgo, 2);
assert.strictEqual(parse('pain 2 euros café').rest, 'Café');
assert.strictEqual(parse('2 pains', { dz: true }).rest, '2 pains');
console.log(Object.keys({ ...cases, ...dz }).length + ' phrases OK');
