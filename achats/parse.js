// Transforme une phrase (« pain 2 euros 50 et café 1 euro 20 ») en liste d'achats.
// Les montants sont en centièmes pour que les additions soient exactes.
(function (root) {
  const UNITS = { zéro: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9 };
  const TEENS = { dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
  const TENS = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90 };
  const CURRENCY = {
    '€': '€', euro: '€', euros: '€', eur: '€', '$': '$', dollar: '$', dollars: '$',
    franc: 'FCFA', francs: 'FCFA', fcfa: 'FCFA', cfa: 'FCFA', f: 'FCFA',
    dirham: 'DH', dirhams: 'DH', dh: 'DH', dhs: 'DH', dinar: 'DA', dinars: 'DA', da: 'DA',
  };
  const CENTS = /^(centimes?|cents?|cts?)$/;
  const LEAD = /^(?:[\s,;.:!?]+|(?:alors|euh|donc|et|puis|ensuite|aussi|avec|plus|aujourd['’]hui|avant-hier|hier|ce matin|ce soir|cet après-midi|j['’]ai|je|on a|ai|acheté|achète|payé|dépensé|pris|mis|noté|note|ajoute|pour|chez|en|au|aux|à|du|des|de|le|la|les|un|une|ça|fait|c['’]est|coûte|coûté)(?=[\s,;.:!?]|$)|[dl]['’])/i;
  const TRAIL = /(?:[\s,;.:!?=-]+|(?:^|\s)(?:à|a|pour|de|et|puis|c['’]est|ça|fait|coûte|coûté|coûtait|était|est|m['’]a|j['’]ai|payé|dépensé))$/i;

  function tokenize(s) {
    const re = /\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?:,\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2}(?!\d))?|[\p{L}]+|[€$]|[^\s]/gu;
    return [...s.matchAll(re)].map((m) => ({ t: m[0].toLowerCase(), i: m.index, e: m.index + m[0].length }));
  }

  // Lit un nombre à partir du jeton k ; renvoie { v, n } (valeur, jetons lus) ou null.
  function readNumber(T, k) {
    const first = T[k].t;
    if (/^\d/.test(first)) {
      const v = parseFloat(first.replace(/[ \u00a0\u202f]/g, '').replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.'));
      if (T[k + 1]?.t === 'mille') return { v: v * 1000, n: 2 };
      return { v, n: 1 };
    }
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
      else if (w === 'mille' && total === 0) { total = (cur || 1) * 1000; cur = 0; }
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

  function parse(text) {
    const s = String(text).normalize('NFC');
    const T = tokenize(s);
    let found = [];
    for (let k = 0; k < T.length;) {
      const num = readNumber(T, k);
      if (!num) { k++; continue; }
      let j = k + num.n, v = num.v, cur = CURRENCY[T[j]?.t], sure = false;
      if (cur) {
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
      else if (Number.isInteger(v) && T[j]) {
        // « 2 50 » ou « deux cinquante » sans devise
        const sub = readNumber(T, j);
        if (sub && Number.isInteger(sub.v) && sub.v >= 10 && sub.v < 100 && !CURRENCY[T[j + sub.n]?.t]) { v += sub.v / 100; j += sub.n; }
      }
      const article = !sure && num.n === 1 && /^une?$/.test(T[k].t);
      if (!article && v > 0) found.push({ v, cur, sure, i: T[k].i, e: T[j - 1].e });
      k = Math.max(j, k + 1);
    }
    // Avec une devise dans la phrase, les autres nombres sont des quantités (« 6 œufs 3 euros »).
    if (found.some((a) => a.sure)) found = found.filter((a) => a.sure);

    const gaps = found.map((a, n) => s.slice(n ? found[n - 1].e : 0, a.i));
    gaps.push(s.slice(found.length ? found[found.length - 1].e : 0));
    const items = found.map((a, n) => {
      let label = clean(gaps[n]), price = a.v;
      const each = gaps[n + 1].match(/^\s*(?:chacune?|chaque|(?:la |l['’])?(?:pièce|unité))(?=[\s,;.]|$)/i);
      if (each) {
        gaps[n + 1] = gaps[n + 1].slice(each[0].length);
        const q = label && readNumber(tokenize(label), 0);
        if (q) price *= q.v;
      }
      if (!label) {
        const next = gaps[n + 1], cut = next.search(/\S\s*(?:[,;]|\s(?:et|puis)\s)/i);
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
      daysAgo: /(^|\s)avant[- ]hier(?=\W|$)/i.test(s) ? 2 : /(^|\s)hier(?=\W|$)/i.test(s) ? 1 : 0,
    };
  }

  root.parseAchats = parse;
  if (typeof module !== 'undefined') module.exports = parse;
})(typeof self !== 'undefined' ? self : globalThis);
