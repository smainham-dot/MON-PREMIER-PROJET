// Devine la catégorie d'un achat d'après ses mots (français, arabe, darija).
// Le mot-clé le plus long gagne : « huile essentielle » l'emporte sur « huile ».
(function (root) {
  const CATEGORIES = {
    alimentation: { nom: 'Alimentation', mots: `pain, baguette, brioche, lait, lben, raib, yaourt, fromage, beurre, creme fraiche, oeuf, legume, fruit, pomme, pomme de terre,
      patate, tomate, oignon, ail, carotte, courgette, poivron, piment, salade, haricot, lentille, pois chiche, feve, citron, orange, mandarine, banane, raisin, fraise, pasteque, melon, peche, poire, grenade, figue,
      viande, poulet, dinde, boeuf, mouton, agneau, foie, merguez, kefta, boucherie, boucher, poisson, sardine, thon, crevette, datte, huile, huile d'olive, olive, margarine, epicerie, epicier, superette, supermarche, course, marche, alimentation,
      eau, eau minerale, bouteille d'eau, pack d'eau, jus, limonade, soda, coca, farine, semoule, couscous, pate, riz, sucre, sel, epice, levure, miel, confiture, chocolat, biscuit, bonbon, gateau, boulangerie, chips, cacahuete, noix, amande,
      paquet de cafe, cafe moulu, cafe en grain, boite de the, khobz, hlib, halib, khodra, lham, djaj, zit,
      خبز, خبزه, خبزات, حليب, لبن, ياغورت, جبن, فرماج, زبده, بيض, خضره, خضر, فاكيه, فواكه, تفاح, بطاطا, طماطم, بصل, ثوم, سلطه, ليمون, برتقال, تشينه, بنان, لحم, دجاج, سمك, حوت, سردين, تمر, زيت, زيت زيتون, زيتون, حانوت, سوق, ماء, عصير, قازوز, فرينه, سميد, كسكس, روز, سكر, ملح, عسل, شكولاطه, حلوى` },
    cafe: { nom: 'Café & Resto', mots: `cafe, the, cappuccino, expresso, croissant, restaurant, resto, sandwich, pizza, pizzeria, dejeuner, petit dejeuner, diner, burger, hamburger, tacos, chawarma, kebab, frite, garantita, karantika, fast food, glace, creperie, crepe, cafeteria, salon de the, gargote, brochette, grillade, qahwa, kahwa,
      قهوه, تاي, شاي, مطعم, سندويتش, ساندويتش, بيتزا, طاكوس, شاورما, غداء, غدا, عشاء, عشا, كرواسون, قرنطيطه, بيتزيريا` },
    transport: { nom: 'Transport & Scooter', mots: `essence, carburant, gasoil, gazoil, diesel, mazout, sirghaz, gpl, plein, station service, vidange, huile moteur, huile de moteur, huile de frein, filtre a huile, filtre a air, pneu, roue, chambre a air, crevaison, parking, taxi, yassir, heetch, bus, metro, tram, tramway, train, ticket de bus, billet de train, avion, peage, lavage, scooter, moto, voiture, mecanicien, bougie de scooter, bougie d'allumage, batterie, plaquette, plaquette de frein, frein, casque moto, casque de scooter, courroie, assurance scooter, assurance voiture, vignette, controle technique, tolier, vulcanisateur,
      بنزين, وقود, ليسونس, مازوت, مازوط, طاكسي, تاكسي, باركينغ, باركينق, حافله, طرام, ميترو, قطار, سكوتر, موطو, لوطو, سياره, عجله, فيدونج, زيت المحرك` },
    maison: { nom: 'Maison & Factures', mots: `electricite, gaz, bouteille de gaz, facture, facture d'eau, facture eau, sonelgaz, seaal, loyer, internet, idoom, adsl, fibre, wifi, telephone, forfait, recharge, recharge telephone, credit telephone, flexy, djezzy, mobilis, ooredoo, produit menager, menage, lessive, detergent, javel, eau de javel, liquide vaisselle, vaisselle, eponge, balai, sac poubelle, papier toilette, mouchoir, essuie tout, bricolage, quincaillerie, peinture, ampoule, clou, vis, outil, perceuse, plombier, plomberie, electricien, robinet, meuble, matelas, rideau, casserole, serviette, bougie, droguerie,
      كهرباء, كهربا, ضو, تريسيتي, غاز, قاز, فاتوره, فاتوره ماء, فاتوره الماء, كراء, انترنت, انترنات, تيليفون, هاتف, فليكسي, جافيل, صابون, دهان, كانكايري` },
    sante: { nom: 'Santé & Bien-être', mots: `pharmacie, pharmacien, medicament, doliprane, paracetamol, antibiotique, sirop, pommade, pansement, medecin, docteur, consultation, dentiste, ophtalmo, opticien, lunette, analyse, laboratoire, radio, scanner, clinique, hopital, kine, vitamine, magnesium, complement, complement alimentaire, huile essentielle, huile de lavande, huile de nigelle, creme, shampoing, shampooing, savon, dentifrice, brosse a dent, deodorant, parfum, coiffeur, hammam, massage, sport, salle de sport, tisane, dwa,
      صيدليه, فارماسي, دوا, دواء, ادويه, طبيب, فيتامين, فيتامينات, حمام, حلاق, شامبوان, زيت اساسي, زيوت اساسيه` },
    divers: { nom: 'Achats divers / Autre', mots: '' },
  };

  // Sans accents ni pluriel, pour comparer « Légumes » et « legume »
  const simple = (s) => ' ' + (String(s).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى(?=\s|$)/g, 'ي')
    .match(/[\p{L}\d]+/gu) || []).map((m) => (/^[a-z]{4,}[sx]$/.test(m) ? m.slice(0, -1) : m)).join(' ') + ' ';

  const MOTS = Object.entries(CATEGORIES).flatMap(([id, c]) => c.mots.split(',').map((m) => m.trim()).filter(Boolean).map((m) => [simple(m), id]))
    .sort((a, b) => b[0].length - a[0].length);

  function devine(libelle) {
    const s = simple(libelle), sansArticle = s.replace(/ ال(?=\p{L}{2})/gu, ' ');
    return MOTS.find(([m]) => s.includes(m) || sansArticle.includes(m))?.[1] || 'divers';
  }

  const api = { CATEGORIES, devineCategorie: devine, texteSimple: simple };
  Object.assign(root, api);
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
