// Données de départ : rayons, unités, ingrédients connus et recettes.
(function (racine) {
  const RAYONS = [
    ['marche', 'Marché / Fruits & Légumes'],
    ['boucherie', 'Boucherie & Volaille'],
    ['poissonnerie', 'Poissonnerie'],
    ['epicerie', 'Épicerie, Céréales & Légumineuses'],
    ['epices', 'Épices, Huiles & Condiments'],
    ['frais', 'Produits Frais / Crèmerie'],
    ['autres', 'Autres'],
  ];

  const CATEGORIES = ['Traditionnel', 'Rapide', 'Poisson & Mer', 'Salades & Entrées', 'Plat complet'];

  // code : [libellé singulier, libellé pluriel]
  const UNITES = {
    '': ['', ''], g: ['g', 'g'], kg: ['kg', 'kg'], ml: ['ml', 'ml'], cl: ['cl', 'cl'], l: ['L', 'L'],
    cs: ['c. à soupe', 'c. à soupe'], cc: ['c. à café', 'c. à café'], pincee: ['pincée', 'pincées'],
    gousse: ['gousse', 'gousses'], botte: ['botte', 'bottes'], brin: ['brin', 'brins'], feuille: ['feuille', 'feuilles'],
    tranche: ['tranche', 'tranches'], boite: ['boîte', 'boîtes'], sachet: ['sachet', 'sachets'],
  };

  // Ingrédients connus : [nom, rayon, poids en grammes d'une unité, autres noms].
  // Le poids sert à additionner « 3 tomates » et « 500 g de tomates ». La clé « ml » est la densité.
  const INGREDIENTS = [
    ['Tomates', 'marche', { '': 120 }, 'tomate bien mûre|tomate mûre'],
    ['Oignons', 'marche', { '': 120 }, 'oignon jaune|oignon blanc'],
    ['Oignons rouges', 'marche', { '': 120 }],
    ['Ail', 'marche', { gousse: 5, '': 5 }, "gousse d'ail"],
    ['Poivrons', 'marche', { '': 160 }, 'poivron vert|poivron rouge|poivron vert et rouge'],
    ['Piments verts', 'marche', { '': 20 }, 'piment|piment frais'],
    ['Courgettes', 'marche', { '': 200 }],
    ['Carottes', 'marche', { '': 100 }],
    ['Navets', 'marche', { '': 120 }],
    ['Concombre', 'marche', { '': 300 }],
    ['Pommes de terre', 'marche', { '': 150 }, 'patate|pomme terre'],
    ['Céleri', 'marche', { brin: 30, '': 30 }, 'céleri branche|branche céleri'],
    ['Citrons', 'marche', { '': 100 }, 'citron jaune|jus de citron'],
    ['Coriandre fraîche', 'marche', { botte: 80, brin: 2, ml: 0.25 }, 'coriandre'],
    ['Persil', 'marche', { botte: 80, brin: 2, ml: 0.25 }, 'persil plat'],
    ['Menthe', 'marche', { botte: 50, brin: 2 }],
    ['Aubergines', 'marche', { '': 250 }],
    ['Salade verte', 'marche', { '': 300 }, 'laitue|salade'],
    ['Fenouil', 'marche', { '': 250 }], ['Épinards', 'marche'], ['Petits pois', 'marche'], ['Fèves', 'marche'],
    ['Haricots verts', 'marche'], ['Artichauts', 'marche', { '': 300 }], ['Potiron', 'marche', {}, 'citrouille|courge'],
    ['Oranges', 'marche', { '': 180 }], ['Pommes', 'marche', { '': 150 }], ['Bananes', 'marche', { '': 120 }], ['Dattes', 'marche'],
    ["Viande d'agneau", 'boucherie', {}, 'agneau|mouton|viande de mouton'],
    ['Viande de veau', 'boucherie', {}, 'veau'], ['Viande de bœuf', 'boucherie', {}, 'bœuf'],
    ['Viande hachée', 'boucherie'], ['Merguez', 'boucherie'],
    ['Poulet', 'boucherie', {}, 'poulet en morceaux|morceaux de poulet'],
    ['Blanc de poulet', 'boucherie'], ['Dinde', 'boucherie'],
    ['Foies de volaille', 'boucherie', {}, 'foie|foie de poulet|foie de dinde|foie de volaille ou dinde|kebda'],
    ['Œufs', 'boucherie', { '': 55 }],
    ['Sardines', 'poissonnerie'], ['Crevettes', 'poissonnerie'],
    ['Daurade', 'poissonnerie', { '': 400 }, 'dorade|daurade royale'],
    ['Merlan', 'poissonnerie'], ['Calamars', 'poissonnerie'], ['Thon frais', 'poissonnerie'],
    ['Thon en boîte', 'epicerie', {}, 'thon|thon boîte'],
    ['Semoule moyenne', 'epicerie', { ml: 0.7 }, 'semoule|semoule à couscous|couscous'],
    ['Frik', 'epicerie', { ml: 0.7 }, 'blé vert concassé'],
    ['Pois chiches cuits', 'epicerie', { ml: 0.65, boite: 265 }, 'pois chiche|pois chiche en conserve'],
    ['Lentilles', 'epicerie', { ml: 0.8 }, 'lentille verte|lentille brune'],
    ['Haricots blancs secs', 'epicerie', { ml: 0.8 }, 'haricot blanc|loubia'],
    ['Concentré de tomate', 'epicerie', { ml: 1.1, boite: 140 }, 'tomate concentrée'],
    ['Rougag (feuilles de chakhchoukha)', 'epicerie', {}, 'rougag|chakhchoukha|msemmen|feuille rougag'],
    ['Pâtes', 'epicerie'], ['Riz', 'epicerie', { ml: 0.85 }], ['Farine', 'epicerie', { ml: 0.55 }], ['Sucre', 'epicerie', { ml: 0.85 }],
    ['Pain', 'epicerie', {}, 'pain rassis'], ['Miel', 'epicerie'], ['Amandes', 'epicerie'], ['Raisins secs', 'epicerie'],
    ['Tomates pelées', 'epicerie', { boite: 400 }, 'tomate en conserve|tomate concassée'],
    ["Huile d'olive", 'epices', { ml: 0.92 }], ['Huile de tournesol', 'epices', { ml: 0.92 }, 'huile|huile végétale'],
    ['Vinaigre', 'epices', { ml: 1 }], ['Sel', 'epices'], ['Poivre noir', 'epices', {}, 'poivre'],
    ['Cumin', 'epices', {}, 'cumin moulu|cumin en poudre'], ['Paprika', 'epices', {}, 'paprika doux|piment doux|felfel hlou'],
    ['Ras el hanout', 'epices'], ['Curcuma', 'epices'], ['Coriandre moulue', 'epices', {}, 'coriandre en poudre'],
    ['Cannelle', 'epices'], ['Gingembre moulu', 'epices', {}, 'gingembre'], ['Piment fort moulu', 'epices', {}, 'piment en poudre|felfel har|piment de cayenne'],
    ['Harissa', 'epices'], ['Laurier', 'epices', { feuille: 0.2, '': 0.2 }, 'feuille de laurier'], ['Thym', 'epices'], ['Olives noires', 'epices', {}, 'olive'],
    ['Olives vertes', 'epices'], ['Moutarde', 'epices'], ['Câpres', 'epices'], ['Citron confit', 'epices'],
    ['Smen', 'frais', { ml: 0.92 }], ['Beurre', 'frais', { ml: 0.95 }], ['Yaourt', 'frais', { '': 125 }, 'yaourt nature'], ['Fromage', 'frais'],
    ['Lait', 'frais', { ml: 1 }], ['Crème fraîche', 'frais', { ml: 1 }, 'crème'], ['Feta', 'frais'], ['Lben', 'frais', { ml: 1 }, 'leben'],
  ];

  // Mots qui suffisent à deviner un rayon quand l'ingrédient n'est pas connu.
  const INDICES = {
    epices: 'huile|sauce|épice|poivre|sel|vinaigre|olive|piment moulu|sésame|zaatar',
    epicerie: 'bouillon|conserve|boîte|farine|levure|café|thé|biscuit|chocolat|blé|orge|haricot|vermicelle|confiture|eau|jus',
    frais: 'fromage|yaourt|lait|crème|beurre|jambon',
    boucherie: 'viande|escalope|côtelette|steak|gigot|kefta|merguez|cuisse|volaille|lapin',
    poissonnerie: 'poisson|filet de poisson|rouget|sole|loup|bar|saumon|cabillaud|moule|poulpe|sépia|espadon|bonite',
    marche: 'légume|fruit|herbe|chou|betterave|radis|poireau|blette|fraise|raisin|melon|pastèque|poire|pêche|abricot|figue|grenade|avocat|basilic|aneth|romarin',
  };

  // Raccourcis d'écriture : i(quantité, unité, nom, alternatives) et e(texte, minutes du minuteur).
  const i = (q, u, nom, alt) => (alt ? { q, u, nom, alt } : { q, u, nom });
  const e = (texte, min) => ({ texte, min: min || 0 });

  const RECETTES = [
    {
      id: 'chorba-frik', titre: 'Chorba frik', categorie: 'Traditionnel', prep: 25, cuisson: 70, portions: 6,
      note: 'Le poulet marche aussi : réduisez alors la première cuisson à 25 minutes.',
      art: ['#b8502c', ['grain', '#8f9a4e', 34], ['pois', '#e3b565', 8], ['morceau', '#7a3f26', 4], ['feuille', '#56733f', 8]],
      ingredients: [
        i(400, 'g', "Viande d'agneau", ['Poulet']), i(150, 'g', 'Frik'), i(200, 'g', 'Pois chiches cuits'), i(4, '', 'Tomates'), i(1, '', 'Oignons'),
        i(2, 'gousse', 'Ail'), i(1, 'brin', 'Céleri'), i(1, 'botte', 'Coriandre fraîche'), i(0.5, 'botte', 'Menthe'), i(1, '', 'Citrons'),
        i(2, 'cs', 'Concentré de tomate'), i(3, 'cs', "Huile d'olive"), i(1, 'cc', 'Paprika'), i(1, 'cc', 'Ras el hanout'), i(0.5, 'cc', 'Poivre noir'), i(1.5, 'cc', 'Sel'),
      ],
      etapes: [
        e('Coupez la viande en petits dés. Râpez l’oignon et les tomates. Hachez l’ail, le céleri et la moitié de la coriandre. Rincez le frik à l’eau froide.'),
        e('Dans une marmite, faites revenir la viande et l’oignon dans l’huile d’olive avec toutes les épices et le sel.', 8),
        e('Ajoutez les tomates, l’ail, le céleri, la coriandre hachée et le concentré de tomate. Mélangez et laissez réduire.', 7),
        e('Versez de l’eau chaude, environ deux grands verres par personne. Couvrez et laissez mijoter jusqu’à ce que la viande soit tendre.', 30),
        e('Versez le frik en pluie, ajoutez les pois chiches et remuez. Laissez cuire à petit feu en remuant de temps en temps. Rallongez d’eau chaude si la soupe épaissit trop.', 25),
        e('Hors du feu, ajoutez la menthe et le reste de coriandre ciselés. Goûtez, rectifiez le sel et servez avec des quartiers de citron.'),
      ],
    },
    {
      id: 'chakhchoukha', titre: 'Chakhchoukha', categorie: 'Traditionnel', prep: 25, cuisson: 65, portions: 4,
      note: 'Sans rougag, des msemmen déchirés en petits morceaux conviennent très bien.',
      art: ['#b4441f', ['ruban', '#efd9a9', 17], ['morceau', '#a8652f', 4], ['pois', '#e3b565', 9], ['feuille', '#6f8a3e', 3]],
      ingredients: [
        i(500, 'g', 'Rougag (feuilles de chakhchoukha)'), i(1000, 'g', 'Poulet', ["Viande d'agneau"]), i(250, 'g', 'Pois chiches cuits'), i(2, '', 'Oignons'), i(3, '', 'Tomates'),
        i(3, 'gousse', 'Ail'), i(2, '', 'Piments verts'), i(3, 'cs', 'Concentré de tomate'), i(4, 'cs', "Huile d'olive"), i(1, 'cs', 'Smen'),
        i(2, 'cc', 'Ras el hanout'), i(2, 'cc', 'Paprika'), i(0.5, 'cc', 'Piment fort moulu'), i(0.5, 'cc', 'Poivre noir'), i(1.5, 'cc', 'Sel'),
      ],
      etapes: [
        e('Émincez finement les oignons, râpez les tomates et écrasez l’ail. Émiettez le rougag en morceaux de la taille d’un ongle.'),
        e('Faites dorer les morceaux de poulet dans l’huile d’olive avec les oignons, l’ail, les épices et le sel.', 10),
        e('Ajoutez les tomates et le concentré, puis laissez la sauce foncer en remuant.', 5),
        e('Couvrez largement d’eau chaude et laissez mijoter à couvert, jusqu’à ce que la chair se détache de l’os.', 35),
        e('Ajoutez les pois chiches et les piments entiers. Poursuivez la cuisson : la sauce doit rester bien liquide.', 12),
        e('Mettez le rougag dans une grande poêle avec le smen. Arrosez-le de sauce, louche après louche, en remuant à feu doux jusqu’à ce qu’il soit moelleux.', 5),
        e('Dressez le rougag dans un grand plat, puis disposez dessus le poulet, les pois chiches et les piments. Servez le reste de sauce à part.'),
      ],
    },
    {
      id: 'sardines-chermoula', titre: 'Sardines grillées à la chermoula', categorie: 'Poisson & Mer', prep: 30, cuisson: 8, portions: 4,
      note: 'Demandez au poissonnier de vider et d’écailler les sardines.',
      art: ['#e9dcc0', ['poisson', '#7d949c', 4], ['rondelle', '#e8bd3f', 3], ['feuille', '#56733f', 11]],
      ingredients: [
        i(1000, 'g', 'Sardines'), i(5, 'gousse', 'Ail'), i(1, 'botte', 'Persil', ['Coriandre fraîche']), i(2, '', 'Citrons'), i(5, 'cs', "Huile d'olive"),
        i(2, 'cc', 'Cumin'), i(2, 'cc', 'Paprika'), i(1, 'pincee', 'Piment fort moulu'), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Rincez les sardines vidées à l’eau froide et séchez-les soigneusement avec du papier absorbant.'),
        e('Préparez la chermoula : mélangez l’ail écrasé, le persil haché, le cumin, le paprika, le piment, le sel, l’huile d’olive et le jus de la moitié des citrons.'),
        e('Enrobez les sardines de chermoula, à l’intérieur et à l’extérieur. Laissez mariner au réfrigérateur.', 20),
        e('Faites chauffer un gril ou une poêle à feu vif. Saisissez les sardines sur une première face sans les bouger.', 4),
        e('Retournez-les délicatement et terminez la cuisson : la chair doit être blanche et se détacher de l’arête.', 3),
        e('Servez aussitôt avec le reste des citrons en quartiers.'),
      ],
    },
    {
      id: 'crevettes-ail', titre: 'Crevettes sautées à l’ail', categorie: 'Poisson & Mer', prep: 15, cuisson: 6, portions: 2,
      note: '',
      art: ['#edd9ac', ['crevette', '#dd7550', 8], ['feuille', '#56733f', 10], ['rondelle', '#e8bd3f', 2]],
      ingredients: [
        i(400, 'g', 'Crevettes'), i(4, 'gousse', 'Ail'), i(3, 'cs', "Huile d'olive"), i(0.5, 'botte', 'Persil'), i(1, '', 'Citrons'),
        i(1, 'cc', 'Paprika'), i(0.5, 'cc', 'Sel'), i(1, 'pincee', 'Poivre noir'),
      ],
      etapes: [
        e('Décortiquez les crevettes, retirez le boyau noir et séchez-les bien. Émincez l’ail et hachez le persil.'),
        e('Chauffez l’huile d’olive à feu moyen et faites blondir l’ail, sans le laisser brunir.', 1),
        e('Montez le feu. Ajoutez les crevettes, le paprika, le sel et le poivre, en une seule couche.', 2),
        e('Retournez les crevettes et poursuivez jusqu’à ce qu’elles soient roses et opaques.', 2),
        e('Hors du feu, arrosez de jus de citron, parsemez de persil et servez immédiatement.'),
      ],
    },
    {
      id: 'kebda-mchermla', titre: 'Kebda mchermla (foie sauté)', categorie: 'Rapide', prep: 10, cuisson: 18, portions: 4,
      note: 'Le foie de volaille se mange bien cuit : le cœur ne doit plus être rosé.',
      art: ['#a8401f', ['morceau', '#5f3021', 9], ['feuille', '#6b8a45', 9]],
      ingredients: [
        i(600, 'g', 'Foies de volaille'), i(5, 'gousse', 'Ail'), i(4, 'cs', "Huile d'olive"), i(3, 'cs', 'Vinaigre', ['Citrons']), i(1, 'cs', 'Concentré de tomate'),
        i(2, 'cc', 'Cumin'), i(2, 'cc', 'Paprika'), i(0.5, 'botte', 'Coriandre fraîche', ['Persil']), i(0.5, 'cc', 'Poivre noir'), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Retirez les filaments des foies, coupez-les en morceaux réguliers et séchez-les.'),
        e('Faites-les dorer à feu vif dans la moitié de l’huile d’olive, en les retournant une fois.', 6),
        e('Réservez les foies. Dans la même poêle, versez le reste d’huile, l’ail écrasé, le cumin, le paprika, le concentré, le sel et le poivre. Remuez à feu doux.', 2),
        e('Ajoutez un petit verre d’eau et laissez la sauce s’épaissir.', 5),
        e('Remettez les foies, versez le vinaigre et laissez mijoter jusqu’à ce qu’ils soient cuits à cœur.', 5),
        e('Parsemez de coriandre ciselée. Servez chaud ou tiède, avec du pain.'),
      ],
    },
    {
      id: 'chakchouka', titre: 'Chakchouka méditerranéenne', categorie: 'Rapide', prep: 15, cuisson: 32, portions: 4,
      note: '',
      art: ['#c04d28', ['ruban', '#5f8442', 8], ['ruban', '#d8752c', 7], ['oeuf', '#fffaf0', 4], ['feuille', '#56733f', 5]],
      ingredients: [
        i(4, '', 'Poivrons'), i(6, '', 'Tomates'), i(2, '', 'Oignons'), i(3, 'gousse', 'Ail'), i(4, '', 'Œufs'), i(4, 'cs', "Huile d'olive"),
        i(1, 'cc', 'Paprika'), i(1, 'cc', 'Cumin'), i(0.25, 'botte', 'Persil'), i(0.5, 'cc', 'Poivre noir'), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Émincez les oignons, coupez les poivrons en lanières et les tomates en dés. Hachez l’ail.'),
        e('Faites fondre les oignons et les poivrons dans l’huile d’olive, à feu moyen.', 10),
        e('Ajoutez l’ail, les tomates, les épices et le sel. Laissez compoter à découvert jusqu’à ce que le jus soit presque évaporé.', 15),
        e('Creusez un puits par œuf et cassez les œufs dedans. Couvrez et laissez cuire à feu doux : le blanc doit être pris.', 6),
        e('Parsemez de persil et apportez la poêle à table avec du pain.'),
      ],
    },
    {
      id: 'chlada', titre: 'Chlada (salade algérienne)', categorie: 'Salades & Entrées', prep: 15, cuisson: 0, portions: 4,
      note: '',
      art: ['#e6e3bd', ['cube', '#c94a2c', 11], ['cube', '#8fae62', 10], ['rondelle', '#f3e6ea', 4], ['pois', '#3b2f33', 7], ['feuille', '#56733f', 5]],
      ingredients: [
        i(4, '', 'Tomates'), i(1, '', 'Concombre'), i(1, '', 'Oignons'), i(1, '', 'Poivrons'), i(80, 'g', 'Olives noires'), i(3, 'cs', "Huile d'olive"),
        i(1, 'cs', 'Vinaigre', ['Citrons']), i(0.25, 'botte', 'Coriandre fraîche', ['Persil']), i(0.5, 'cc', 'Sel'), i(1, 'pincee', 'Poivre noir'),
      ],
      etapes: [
        e('Coupez les tomates, le concombre et le poivron en petits dés réguliers. Émincez l’oignon très finement.'),
        e('Fouettez l’huile d’olive, le vinaigre, le sel et le poivre dans le fond du saladier.'),
        e('Ajoutez les légumes, les olives et la coriandre ciselée. Mélangez délicatement.'),
        e('Laissez reposer au frais pour que les saveurs se mêlent, puis servez.', 10),
      ],
    },
    {
      id: 'hmiss', titre: 'Hmiss (poivrons grillés)', categorie: 'Salades & Entrées', prep: 20, cuisson: 35, portions: 4,
      note: 'Encore meilleur le lendemain, à température ambiante.',
      art: ['#b23c22', ['ruban', '#d8602c', 9], ['ruban', '#6d8b46', 9], ['pois', '#f1e0b6', 5], ['feuille', '#56733f', 3]],
      ingredients: [
        i(6, '', 'Poivrons'), i(2, '', 'Piments verts'), i(4, '', 'Tomates'), i(4, 'gousse', 'Ail'), i(4, 'cs', "Huile d'olive"), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Faites griller les poivrons et les piments entiers sous le gril du four ou sur la flamme, en les tournant, jusqu’à ce que la peau noircisse.', 20),
        e('Enfermez-les dans un saladier couvert : la vapeur décolle la peau.', 10),
        e('Pelez-les, retirez les graines et coupez-les en lanières. Pelez les tomates et coupez-les en dés.'),
        e('Faites revenir l’ail haché et les tomates dans l’huile d’olive avec le sel, jusqu’à ce que le jus s’évapore.', 10),
        e('Ajoutez les poivrons et les piments, écrasez grossièrement et laissez confire à feu doux.', 5),
        e('Servez tiède ou froid, avec un filet d’huile d’olive et du pain.'),
      ],
    },
    {
      id: 'couscous-poulet', titre: 'Couscous aux légumes et poulet', categorie: 'Plat complet', prep: 40, cuisson: 65, portions: 6,
      note: '',
      art: ['#ecc877', ['grain', '#c9963d', 50], ['baton', '#d8752c', 5], ['baton', '#7f9c52', 5], ['morceau', '#a8652f', 3], ['pois', '#f0d49a', 7]],
      ingredients: [
        i(750, 'g', 'Semoule moyenne'), i(1500, 'g', 'Poulet'), i(4, '', 'Carottes'), i(4, '', 'Navets'), i(4, '', 'Courgettes'), i(250, 'g', 'Pois chiches cuits'),
        i(2, '', 'Oignons'), i(2, '', 'Tomates'), i(2, 'cs', 'Concentré de tomate'), i(5, 'cs', "Huile d'olive"), i(2, 'cs', 'Smen', ['Beurre']),
        i(2, 'cc', 'Ras el hanout'), i(1, 'cc', 'Curcuma'), i(1, 'cc', 'Paprika'), i(0.5, 'cc', 'Poivre noir'), i(2, 'cc', 'Sel'),
      ],
      etapes: [
        e('Épluchez les carottes et les navets, puis coupez tous les légumes en gros bâtons. Émincez les oignons et râpez les tomates.'),
        e('Dans le bas du couscoussier, faites dorer le poulet et les oignons dans un peu plus de la moitié de l’huile, avec les épices et le sel.', 10),
        e('Ajoutez les tomates et le concentré, couvrez largement d’eau chaude et portez à ébullition. Ajoutez les carottes et les navets.', 20),
        e('Pendant ce temps, mélangez la semoule avec le reste d’huile, arrosez-la d’un peu d’eau froide salée et laissez-la gonfler. Égrenez-la à la main.', 10),
        e('Placez la semoule dans le haut du couscoussier. Comptez la cuisson à partir du moment où la vapeur la traverse.', 15),
        e('Versez la semoule dans un grand plat, aspergez-la d’un verre d’eau et égrenez-la. Ajoutez les courgettes et les pois chiches au bouillon.'),
        e('Remettez la semoule à la vapeur pendant que les courgettes cuisent.', 15),
        e('Mélangez la semoule avec le smen. Dressez les légumes et le poulet dessus, puis arrosez de bouillon.'),
      ],
    },
    {
      id: 'loubia', titre: 'Loubia (haricots blancs en sauce rouge)', categorie: 'Traditionnel', prep: 15, cuisson: 100, portions: 4,
      note: 'À anticiper : faites tremper les haricots secs 12 heures dans un grand volume d’eau.',
      art: ['#b5431f', ['haricot', '#f2e1bf', 22], ['feuille', '#56733f', 6]],
      ingredients: [
        i(400, 'g', 'Haricots blancs secs'), i(1, '', 'Oignons'), i(5, 'gousse', 'Ail'), i(2, '', 'Tomates'), i(2, 'cs', 'Concentré de tomate'), i(4, 'cs', "Huile d'olive"),
        i(2, 'cc', 'Paprika'), i(2, 'cc', 'Cumin'), i(2, 'feuille', 'Laurier'), i(0.5, 'botte', 'Coriandre fraîche', ['Persil']), i(1, 'pincee', 'Piment fort moulu'), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Égouttez et rincez les haricots trempés. Couvrez-les d’eau froide, portez à franche ébullition, puis jetez cette eau.', 10),
        e('Faites revenir l’oignon râpé dans l’huile d’olive avec le paprika, la moitié du cumin et le piment.', 5),
        e('Ajoutez les tomates râpées, le concentré et la moitié de l’ail écrasé. Laissez réduire.', 5),
        e('Ajoutez les haricots et le laurier. Couvrez d’eau chaude, deux doigts au-dessus des haricots, et laissez mijoter à couvert.', 65),
        e('Quand les haricots s’écrasent facilement, ajoutez le sel, le reste d’ail et de cumin. Laissez épaissir à découvert.', 15),
        e('Parsemez de coriandre et servez avec un filet d’huile d’olive ou de vinaigre.'),
      ],
    },
    {
      id: 'ads', titre: 'Ads (lentilles aux légumes)', categorie: 'Traditionnel', prep: 15, cuisson: 45, portions: 4,
      note: 'Pas de trempage nécessaire pour les lentilles.',
      art: ['#9c5a2c', ['lentille', '#5f3d20', 42], ['rondelle', '#dd8136', 5], ['feuille', '#56733f', 6]],
      ingredients: [
        i(300, 'g', 'Lentilles'), i(2, '', 'Carottes'), i(1, '', 'Pommes de terre'), i(1, '', 'Oignons'), i(3, 'gousse', 'Ail'), i(1, '', 'Tomates'),
        i(1, 'cs', 'Concentré de tomate'), i(3, 'cs', "Huile d'olive"), i(1, 'cc', 'Cumin'), i(1, 'cc', 'Paprika'), i(0.5, 'cc', 'Ras el hanout'),
        i(1, 'feuille', 'Laurier'), i(0.25, 'botte', 'Coriandre fraîche', ['Persil']), i(1, 'cc', 'Sel'),
      ],
      etapes: [
        e('Triez et rincez les lentilles. Coupez les carottes en rondelles et la pomme de terre en dés. Râpez l’oignon et la tomate, écrasez l’ail.'),
        e('Faites revenir l’oignon et l’ail dans l’huile d’olive avec les épices.', 4),
        e('Ajoutez la tomate, le concentré et les carottes. Mélangez bien.', 5),
        e('Ajoutez les lentilles et le laurier, puis environ trois fois leur volume d’eau. Laissez mijoter à couvert.', 20),
        e('Ajoutez la pomme de terre et le sel. Poursuivez jusqu’à ce que tout soit fondant.', 16),
        e('Parsemez de coriandre et servez avec un trait de citron ou de vinaigre, selon votre goût.'),
      ],
    },
    {
      id: 'daurade-four', titre: 'Daurade au four à la méditerranéenne', categorie: 'Poisson & Mer', prep: 20, cuisson: 50, portions: 4,
      note: 'Un autre poisson entier de même taille convient aussi.',
      art: ['#e9cf93', ['rondelle', '#f3dd9c', 9], ['rondelle', '#cc4e2e', 5], ['grandpoisson', '#8f9da0', 1], ['feuille', '#56733f', 7]],
      ingredients: [
        i(2, '', 'Daurade'), i(6, '', 'Pommes de terre'), i(4, '', 'Tomates'), i(2, '', 'Oignons'), i(2, '', 'Citrons'), i(4, 'gousse', 'Ail'),
        i(0.5, 'botte', 'Persil'), i(1, 'cc', 'Thym'), i(5, 'cs', "Huile d'olive"), i(1, 'cc', 'Cumin'), i(0.5, 'cc', 'Poivre noir'), i(1.5, 'cc', 'Sel'),
      ],
      etapes: [
        e('Préchauffez le four à 200 °C. Coupez les pommes de terre en fines rondelles, les tomates et les oignons en tranches.'),
        e('Étalez les pommes de terre et les oignons dans un grand plat, avec la moitié de l’huile, du sel et le thym. Enfournez.', 25),
        e('Pendant ce temps, mélangez l’ail écrasé, le persil haché, le cumin, le poivre et le reste d’huile. Entaillez les daurades vidées et badigeonnez-les de ce mélange.'),
        e('Disposez les tomates sur les pommes de terre, posez les daurades dessus et couvrez de rondelles de citron. Remettez au four.', 25),
        e('Vérifiez la cuisson : la chair doit être opaque et se détacher de l’arête. Laissez reposer avant de servir.', 3),
      ],
    },
  ];

  const D = { RAYONS, CATEGORIES, UNITES, INGREDIENTS, INDICES, RECETTES };
  if (typeof module !== 'undefined') module.exports = D; else racine.Donnees = D;
})(this);
