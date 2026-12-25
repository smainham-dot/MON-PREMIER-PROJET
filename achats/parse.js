// Transforme une phrase (« pain 2 euros 50 et café 1 euro 20 ») en liste d'achats.
// Comprend le français, l'arabe et la darija algérienne.
// Options : dz (monnaie = dinar : « francs » veut dire centimes), centimes (les montants
// dits sans monnaie sont en centimes : « عشرين ألف » = 200 DA).
// Les montants sont en centièmes pour que les additions soient exactes.
(function (root) {
  const UNITS = { zéro: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9 };
  const TEENS = { dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
  const TENS = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90 };
  const CURRENCY = {
    '€': '€', euro: '€', euros: '€', eur: '€', '$': '$', dollar: '$', dollars: '$',
    franc: 'FCFA', francs: 'FCFA', fcfa: 'FCFA', cfa: 'FCFA', f: 'FCFA',
    dirham: 'DH', dirhams: 'DH', dh: 'DH', dhs: 'DH', dinar: 'DA', dinars: 'DA', da: 'DA', dzd: 'DA',
    'دينار': 'DA', 'دنانير': 'DA', 'دينارات': 'DA', 'دج': 'DA', 'درهم': 'DH', 'دراهم': 'DH', 'اورو': '€', 'يورو': '€', 'دولار': '$',
  };
  const CENTS = /^(centimes?|cents?|cts?|سنتيم|سنتيمات|صنتيم)$/;
  const OLD_FRANC = /^(francs?|فرنك|فرنكات)$/;
  const DOURO = /^(douros?|دورو)$/; // 1 douro = 5 centimes

  // Nombres arabes et darija (écrits après normalisation : أإآ → ا, ة → ه, ى → ي)
  const AR = {};
  const def = (v, words) => words.split(' ').forEach((w) => { AR[w] = v; });
  def(1, 'واحد واحده وحده'); def(2, 'اثنين اثنان اتنين زوج جوج'); def(3, 'ثلاثه ثلاث تلاته تلات تلت ثلث');
  def(4, 'اربعه اربع ربعه'); def(5, 'خمسه خمس'); def(6, 'سته ست'); def(7, 'سبعه سبع');
  def(8, 'ثمانيه ثماني ثمان ثمنيه تمنيه تمانيه ثمن تمن'); def(9, 'تسعه تسع'); def(10, 'عشره عشر');
  def(11, 'حداش احداش حداعش'); def(12, 'طناش اثناش ثناش تناش اطناش'); def(13, 'تلطاش ثلطاش تلتاش ثلاثطاش'); def(14, 'ربعطاش اربعطاش');
  def(15, 'خمسطاش خمستاش'); def(16, 'سطاش ستاش'); def(17, 'سبعطاش سبعتاش'); def(18, 'ثمنطاش تمنطاش'); def(19, 'تسعطاش تسعتاش');
  def(20, 'عشرين عشرون'); def(30, 'ثلاثين ثلاثون تلاتين'); def(40, 'اربعين اربعون ربعين'); def(50, 'خمسين خمسون');
  def(60, 'ستين ستون'); def(70, 'سبعين سبعون'); def(80, 'ثمانين ثمانون تمانين'); def(90, 'تسعين تسعون');
  def(100, 'ميه مايه مائه مئه ميا mia miya'); def(200, 'ميتين مئتين مائتين مئتان مائتان');
  [['ثلاث تلات تلت ثلث', 3], ['اربع ربع', 4], ['خمس', 5], ['ست', 6], ['سبع', 7], ['ثمان ثمن تمن ثماني', 8], ['تسع', 9]]
    .forEach(([a, v]) => a.split(' ').forEach((w) => ['ميه', 'مايه', 'مائه', 'مئه', 'ميا'].forEach((h) => { AR[w + h] = v * 100; })));
  const SCALE = { 'الف': 1000, 'الاف': 1000, 'لاف': 1000, alf: 1000, 'مليون': 1e6, 'ملايين': 1e6, 'ملاين': 1e6 };
  const DUAL = { 'الفين': 2000, 'الفان': 2000, 'مليونين': 2e6 };
  const isAr = (w) => w in AR || w in SCALE || w in DUAL;
  const W_WORDS = /^\s*(?:وقود|ورق|ورد|وجب|وسخ|وسادة|ولاع|وصل|وصف|وزن|واحد|وحد)/;
  const LEAD = /^(?:[\s,;.:!?]+|(?:شريت|شرينا|[إا]شتريت|خلصت|صرفت|دفعت|جبت|درت|خذيت|سجل|زيد|اليوم|ليوم|[أا]ول\s+(?:[أا]مس|[إا]?ا?لبارح)|[أا]مس|[إا]?مبارح|[إا]?ا?لبارحة?|الصباح|في|من|على|تاع|نتاع|ثم|و|ب|جزائري(?:ة)?|algériens?|alors|euh|donc|et|puis|ensuite|aussi|avec|plus|aujourd['’]hui|avant-hier|hier|ce matin|ce soir|cet après-midi|j['’]ai|je|on a|ai|acheté|achète|payé|dépensé|pris|mis|noté|note|ajoute|pour|chez|en|au|aux|à|du|des|de|le|la|les|un|une|ça|fait|c['’]est|coûte|coûté)(?=[\s,;.:!?]|$)|[dl]['’])/i;
  const TRAIL = /(?:[\s,;.:!?=-]+|(?:^|\s)(?:ب|و|تاع|نتاع|على|سومته|سومتها|بسعر|à|a|pour|de|et|puis|c['’]est|ça|fait|coûte|coûté|coûtait|était|est|m['’]a|j['’]ai|payé|dépensé))$/i;

  const fold = (w) => w.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  // Chiffres arabes, voyelles courtes, ponctuation arabe → forme simple
  const prepare = (s) => String(s).normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f\u061c]/g, '')
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0)
    .replace(/٫/g, '.').replace(/[،٬]/g, ',').replace(/؛/g, ';').replace(/؟/g, '?').replace(/د\s?\.\s?ج\.?/g, 'دج');

  function tokenize(s) {
    const re = /\d{1,3}(?:[ \u00a0\u202f.,]\d{3}(?!\d))+(?:,\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2}(?!\d))?|[\p{L}]+|[€$]|[^\s]/gu;
    return [...s.matchAll(re)].map((m) => ({ t: fold(m[0].toLowerCase()), i: m.index, e: m.index + m[0].length }));
  }

  const digits = (t) => parseFloat(t.replace(/[ \u00a0\u202f]/g, '').replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'));

  // « خمسة وعشرين », « ألف وخمسمية », « 200 ألف », « مليون ونص »
  function readArabic(T, k) {
    let total = 0, cur = 0, scale = 1, j = k, seen = false;
    while (j < T.length) {
      let w = T[j].t, n = 1, and = false;
      if (!seen) { if (!isAr(w) && w[0] === 'ب' && isAr(w.slice(1))) w = w.slice(1); }
      else if (w === 'و' && T[j + 1]) { w = T[j + 1].t; n = 2; and = true; }
      else if (w[0] === 'و' && (isAr(w.slice(1)) || /^ونصف?$/.test(w))) { w = w.slice(1); and = true; }
      const low = cur % 100, free = !seen || and;
      if (/^\d/.test(w)) {
        if (seen && !(and && total && !cur && digits(w) < scale)) break;
        cur += digits(w);
      } else if (w in AR) {
        const v = AR[w];
        if (free && (v >= 100 ? cur === 0 : v >= 20 ? low < 10 : low === 0)) cur += v;
        else if (!free && v === 100 && cur > 0 && cur < 10) cur *= 100;
        else if (!free && w === 'عشر' && low > 0 && low < 10) cur += 10;
        else break;
      } else if (w in SCALE) {
        if (free) total += SCALE[w];
        else if (cur) { total += cur * SCALE[w]; cur = 0; }
        else break;
        scale = SCALE[w];
      } else if (w in DUAL && free) { total += DUAL[w]; scale = DUAL[w] / 2; }
      else if (and && /^نصف?$/.test(w)) { if (cur) cur += 0.5; else total += scale / 2; }
      else break;
      seen = true;
      j += n;
    }
    return seen ? { v: total + cur, n: j - k } : null;
  }

  // Lit un nombre à partir du jeton k ; renvoie { v, n } (valeur, jetons lus) ou null.
  function readNumber(T, k) {
    const first = T[k].t;
    if (/^\d/.test(first)) {
      const mult = { mille: 1000, million: 1e6, millions: 1e6 }[T[k + 1]?.t];
      return mult ? { v: digits(first) * mult, n: 2 } : readArabic(T, k);
    }
    const ar = readArabic(T, k);
    if (ar) return ar;
    let total = 0, cur = 0, j = k, seen = false;
    for (; j < T.length; j++) {
      const w = T[j].t, low = cur % 100;
      const roundTen = low >= 20 && low % 10 === 0;
      if (w === '-' && seen) continue;
      if (w === 'et' && roundTen && /^(un|une|onze)$/.test(T[j + 1]?.t)) continue;
      if (w in UNITS && (!seen || low === 0 || roundTen || (low === 10 && UNITS[w] >= 7))) cur += UNITS[w];
      else if (w in UNITS && (low === 70 || low === 90) && UNITS[w] >= 7) cur += UNITS[w];
      else if (w in TEENS && (low === 0 || low === 60 || low === 80)) cur += TEENS[w];
      else if (/^vingts?$/.test(w) && low === 4) cur += 76;
      else if (w in TENS && low === 0) cur += TENS[w];
      else if (/^cents?$/.test(w) && cur < 10) cur = (cur || 1) * 100;
      else if (/^millions?$/.test(w) && total === 0 && cur) { total = cur * 1e6; cur = 0; }
      else if (w === 'mille' && total % 1e6 === 0) { total += (cur || 1) * 1000; cur = 0; }
      else break;
      seen = true;
    }
    if (!seen) return null;
    while (T[j - 1].t === '-') j--;
    return { v: total + cur, n: j - k };
  }

  function clean(s) {
    let p;
    s = s.trim();
    do { p = s; s = s.replace(LEAD, '').trim(); } while (s !== p);
    do { p = s; s = s.replace(TRAIL, '').trim(); } while (s !== p);
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }

  function parse(text, { dz = false, centimes = false } = {}) {
    const s = prepare(text);
    const T = tokenize(s);
    let found = [];
    for (let k = 0; k < T.length;) {
      const num = readNumber(T, k);
      if (!num) { k++; continue; }
      let j = k + num.n;
      if (/^(de|d)$/.test(T[j]?.t || '') && num.v >= 1e6) j++; // « un million de centimes »
      let v = num.v, cur = CURRENCY[T[j]?.t], sure = false;
      if (dz && OLD_FRANC.test(T[j]?.t || '')) { v /= 100; cur = null; j++; sure = true; }
      else if (DOURO.test(T[j]?.t || '')) { v *= 0.05; j++; sure = true; }
      else if (cur) {
        sure = true;
        j++;
        while (CURRENCY[T[j]?.t] === 'FCFA' && cur === 'FCFA') j++;
        let c = j;
        if (T[c]?.t === 'et') c++;
        const sub = T[c] && Number.isInteger(v) ? readNumber(T, c) : null;
        if (sub && Number.isInteger(sub.v) && sub.v < 100) {
          const after = T[c + sub.n]?.t;
          if (CENTS.test(after || '')) { v += sub.v / 100; j = c + sub.n + 1; }
          else if (c === j && cur !== 'FCFA' && cur !== 'DA' && !CURRENCY[after] && (sub.v >= 10 || T[c].t[0] === '0')) { v += sub.v / 100; j = c + sub.n; }
        }
      } else if (CENTS.test(T[j]?.t || '')) { v /= 100; j++; sure = true; }
      else if (!dz && Number.isInteger(v) && T[j]) {
        // « 2 50 » ou « deux cinquante » sans devise
        const sub = readNumber(T, j);
        if (sub && Number.isInteger(sub.v) && sub.v >= 10 && sub.v < 100 && !CURRENCY[T[j + sub.n]?.t]) { v += sub.v / 100; j += sub.n; }
      }
      const article = !sure && num.n === 1 && /^(une?|واحد|واحده|وحده)$/.test(T[k].t);
      if (!sure && centimes) v /= 100;
      if (!article && v > 0) found.push({ v, cur, sure, i: T[k].i, e: T[j - 1].e });
      k = Math.max(j, k + 1);
    }
    // « 2 pains » tout court : en dinars, un petit nombre en tête est une quantité, pas un prix.
    if (dz && !centimes) found = found.filter((a) => a.sure || a.v >= 10 || clean(s.slice(0, a.i)) || !clean(s.slice(a.e)));
    // Avec une devise dans la phrase, les autres nombres sont des quantités (« 6 œufs 3 euros »).
    if (found.some((a) => a.sure)) found = found.filter((a) => a.sure);
    else if (found.length && !clean(s.slice(found[found.length - 1].e))) {
      // Sans devise : « 2 pains 50 » → le 2, suivi d'un nom et sans nom avant, est une quantité.
      found = found.filter((a, n) => n === found.length - 1
        || clean(s.slice(n ? found[n - 1].e : 0, a.i)) || !clean(s.slice(a.e, found[n + 1].i)));
    }

    const gaps = found.map((a, n) => s.slice(n ? found[n - 1].e : 0, a.i));
    gaps.push(s.slice(found.length ? found[found.length - 1].e : 0));
    // « وحليب » après un montant : le و est un « et », sauf pour les mots comme وقود
    for (let n = 1; n < gaps.length; n++) if (!W_WORDS.test(gaps[n])) gaps[n] = gaps[n].replace(/^(\s*)و(?=\s*\p{L}{2})/u, '$1');
    const items = found.map((a, n) => {
      let label = clean(gaps[n]), price = a.v;
      const each = gaps[n + 1].match(/^\s*(?:كل\s+واحد[ةه]?|لل?واحد[ةه]?|الواحد[ةه]?|للحبة|الحبة|chacune?|chaque|(?:la |l['’])?(?:pièce|unité))(?=[\s,;.]|$)/i);
      if (each) {
        gaps[n + 1] = gaps[n + 1].slice(each[0].length);
        const q = label && readNumber(tokenize(label), 0);
        if (q) price *= q.v;
      }
      if (!label) {
        const next = gaps[n + 1], cut = next.search(/\S\s*(?:[,;]|\s(?:et|puis)\s|\sو)/i);
        const part = cut < 0 ? next : next.slice(0, cut + 1);
        label = clean(part);
        gaps[n + 1] = next.slice(part.length);
      }
      return { label: label || 'Achat', cents: Math.round(price * 100) };
    });
    return {
      items,
      rest: clean(gaps[gaps.length - 1]),
      currency: found.find((a) => a.cur)?.cur || null,
      daysAgo: /(^|\s)(avant[- ]hier|[أا]ول\s+([أا]مس|[إا]?ا?لبارح|[إا]?مبارح)ة?)(?!\p{L})/iu.test(s) ? 2
        : /(^|\s)(hier|[أا]مس|[إا]?ا?لبارحة?|[إا]?مبارح)(?!\p{L})/iu.test(s) ? 1 : 0,
    };
  }

  root.parseAchats = parse;
  if (typeof module !== 'undefined') module.exports = parse;
})(typeof self !== 'undefined' ? self : globalThis);
