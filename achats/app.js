{
  const $ = (id) => document.getElementById(id);
  const KEY = 'mes-achats-v1';
  const load = () => {
    try { return { items: [], cur: null, voice: true, ...JSON.parse(localStorage.getItem(KEY)) }; }
    catch { return { items: [], cur: null, voice: true }; }
  };
  let db = load();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch { say('Impossible d’enregistrer : le stockage du téléphone est plein ou bloqué.'); return false; }
  };

  // Jours locaux au format AAAA-MM-JJ
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = (ago = 0) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - ago); return iso(d); };
  const date = (s) => new Date(s + 'T12:00');
  const shift = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const shiftMonth = (m, n) => { const d = date(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const fmt = (s, o) => cap(date(s).toLocaleDateString('fr-FR', o));
  const dayName = (s) => s === today() ? 'Aujourd’hui' : s === today(1) ? 'Hier' : fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });

  const cur = () => db.cur || '€';
  const num = (c) => (c / 100).toLocaleString('fr-FR', { minimumFractionDigits: c % 100 || !/FCFA|DA/.test(cur()) ? 2 : 0, maximumFractionDigits: 2 });
  const money = (c) => num(c) + '\u00a0' + cur();
  const sum = (a) => a.reduce((t, x) => t + x.cents, 0);
  const onDay = (d) => db.items.filter((x) => x.day === d);

  let tab = 'day', day = null, month = null; // null = aujourd'hui / ce mois-ci, même après minuit

  function row(name, note, cents, click) {
    const li = document.createElement('li'), b = document.createElement('button');
    const s = document.createElement('span'), v = document.createElement('b');
    b.className = 'row'; s.textContent = name; v.textContent = money(cents);
    if (note) { const m = document.createElement('small'); m.textContent = note; s.append(m); }
    b.append(s, v); b.onclick = click; li.append(b);
    return li;
  }

  function render() {
    const isDay = tab === 'day';
    $('tab-day').setAttribute('aria-selected', isDay);
    $('tab-all').setAttribute('aria-selected', !isDay);
    $('dock').hidden = !isDay;
    let items, rows;
    if (isDay) {
      const d = day || today();
      items = onDay(d);
      $('title').textContent = dayName(d);
      $('next').disabled = d >= today();
      rows = items.map((x) => row(x.label, '', x.cents, () => openEdit(x)));
      $('empty').innerHTML = 'Rien de noté ce jour-là. Touchez le micro et dites par exemple : <q>pain 2 euros 50 et café 1 euro 20</q>.';
    } else {
      const m = month || today().slice(0, 7);
      items = db.items.filter((x) => x.day.startsWith(m));
      $('title').textContent = fmt(m + '-01', { month: 'long', year: 'numeric' });
      $('next').disabled = m >= today().slice(0, 7);
      rows = [...new Set(items.map((x) => x.day))].sort().reverse().map((d) => {
        const a = onDay(d);
        return row(dayName(d), a.map((x) => x.label).join(', '), sum(a), () => { tab = 'day'; day = d === today() ? null : d; render(); });
      });
      $('empty').textContent = 'Aucune dépense notée ce mois-ci.';
    }
    $('list').replaceChildren(...rows);
    $('empty').hidden = rows.length > 0;
    $('total').textContent = money(sum(items));
    $('total').classList.toggle('long', money(sum(items)).length > 9);
  }

  function say(text, action, fn) {
    $('msg').textContent = text;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = action; b.onclick = fn;
      $('msg').append(' ', b);
    }
  }

  function speak(text) {
    if (!db.voice || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  const SPOKEN = { '€': 'euros', FCFA: 'francs', DH: 'dirhams', DA: 'dinars', $: 'dollars' };
  function add(text) {
    const r = parseAchats(text);
    if (!r.items.length) {
      say(`« ${text} » : je n’ai pas entendu de montant. Dites par exemple « pain 2 euros ».`);
      speak('Je n’ai pas entendu de montant.');
      return false;
    }
    if (r.currency && !db.cur) db.cur = r.currency; // première monnaie entendue
    const d = r.daysAgo ? today(r.daysAgo) : day || today();
    const t = Date.now();
    const added = r.items.map((x, i) => ({ id: `${t}-${i}`, day: d, ...x }));
    db.items.push(...added);
    if (!save()) { db = load(); render(); return false; }
    day = d === today() ? null : d;
    tab = 'day';
    render();
    const total = sum(onDay(d));
    const other = r.currency && r.currency !== cur() ? ` Attention : noté en ${cur()}, sans conversion.` : '';
    const rest = r.rest ? ` Pas de montant pour « ${r.rest} ».` : '';
    say(`Noté : ${added.map((x) => `${x.label} ${money(x.cents)}`).join(', ')}.${rest}${other}`, 'Annuler', () => {
      const ids = added.map((x) => x.id);
      db.items = db.items.filter((x) => !ids.includes(x.id));
      save(); render(); say('Annulé.');
    });
    speak(`C’est noté. Total : ${Math.floor(total / 100)} ${SPOKEN[cur()]}${total % 100 ? ' ' + pad(total % 100) : ''}.${rest}`);
    $('list').lastElementChild?.scrollIntoView({ block: 'center' });
    return true;
  }

  // Micro
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const KEYBOARD = 'Touchez la case ci-dessous puis le micro de votre clavier.';
  const ERR = {
    'not-allowed': 'Le micro est bloqué. Autorisez-le dans les réglages du navigateur. En attendant : ' + KEYBOARD,
    'service-not-allowed': 'La dictée n’est pas disponible ici. ' + KEYBOARD,
    'audio-capture': 'Aucun micro trouvé.',
    network: 'La dictée a besoin d’internet. Vous pouvez écrire l’achat ci-dessous.',
    'no-speech': 'Je n’ai rien entendu. Touchez le micro et réessayez.',
  };
  let rec = null;
  function setMic(on) {
    $('mic').classList.toggle('on', on);
    $('mic').setAttribute('aria-pressed', on);
    $('mic').setAttribute('aria-label', on ? 'Arrêter' : 'Parler');
  }
  $('mic').onclick = () => {
    if (rec) return rec.stop();
    if (!SR) { say('Ce navigateur ne sait pas écouter. ' + KEYBOARD); return $('text').focus(); }
    window.speechSynthesis?.cancel();
    let heard = '', error = '';
    const r = rec = new SR();
    r.lang = 'fr-FR'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => {
      heard = [...e.results].map((x) => x[0].transcript).join(' ').trim();
      say(heard);
    };
    r.onerror = (e) => { error = e.error; };
    r.onend = () => {
      rec = null; setMic(false);
      if (heard) add(heard);
      else say(ERR[error] || ERR['no-speech']);
    };
    try { r.start(); setMic(true); say('Je vous écoute…'); }
    catch { rec = null; setMic(false); say(ERR['service-not-allowed']); }
  };

  $('type').onsubmit = (e) => {
    e.preventDefault();
    const v = $('text').value.trim();
    if (v && add(v)) { $('text').value = ''; $('text').blur(); }
  };

  // Navigation
  const go = (n) => {
    if (tab === 'day') { const d = shift(day || today(), n); day = d >= today() ? null : d; }
    else { const now = today().slice(0, 7), m = shiftMonth(month || now, n); month = m >= now ? null : m; }
    say(''); render();
  };
  $('prev').onclick = () => go(-1);
  $('next').onclick = () => go(1);
  $('tab-day').onclick = () => { tab = 'day'; day = null; render(); };
  $('tab-all').onclick = () => { tab = 'all'; month = null; rec?.abort(); render(); };

  // Modifier
  let editing = null;
  function openEdit(x) {
    editing = x.id;
    $('e-label').value = x.label;
    $('e-amount').value = (x.cents / 100).toFixed(x.cents % 100 ? 2 : 0).replace('.', ',');
    $('e-day').value = x.day; $('e-day').max = today();
    $('e-amount').setCustomValidity('');
    $('edit').showModal();
  }
  $('e-amount').oninput = () => $('e-amount').setCustomValidity('');
  $('edit-form').onsubmit = (e) => {
    e.preventDefault();
    const raw = $('e-amount').value.replace(/\s/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || +raw === 0) {
      $('e-amount').setCustomValidity('Écrivez un montant, par exemple 2,50');
      return $('e-amount').reportValidity();
    }
    const x = db.items.find((i) => i.id === editing);
    if (x) Object.assign(x, { label: $('e-label').value.trim() || 'Achat', cents: Math.round(raw * 100), day: $('e-day').value });
    $('edit').close(); say(''); save(); render();
  };
  $('e-del').onclick = () => {
    const i = db.items.findIndex((x) => x.id === editing);
    $('edit').close();
    if (i < 0) return;
    const [gone] = db.items.splice(i, 1);
    save(); render();
    say(`${gone.label} supprimé.`, 'Annuler', () => { db.items.splice(i, 0, gone); save(); render(); say(''); });
  };

  // Réglages
  $('open-set').onclick = () => { $('s-cur').value = cur(); $('s-voice').checked = db.voice; $('set').showModal(); };
  $('s-cur').onchange = () => { db.cur = $('s-cur').value; save(); render(); };
  $('s-voice').onchange = () => { db.voice = $('s-voice').checked; save(); };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  $('export').onclick = async () => {
    // L'apostrophe empêche un tableur d'exécuter un libellé comme une formule
    const q = (s) => `"${s.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const lines = [...db.items].sort((a, b) => a.day.localeCompare(b.day))
      .map((x) => [x.day, q(x.label), (x.cents / 100).toFixed(2).replace('.', ','), cur()].join(';'));
    const file = new File(['\ufeffDate;Achat;Montant;Monnaie\n' + lines.join('\n')], `mes-achats-${today()}.csv`, { type: 'text/csv' });
    if (navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { db = load(); render(); } });
  navigator.storage?.persist?.();
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  render();
}
