/* L'île des lettres : données des 26 lettres majuscules.
   Coordonnées dans une boîte de 0 à 100 (y vers le bas). Les majuscules vont de y=10 à y=90.
   Chaque trait est une liste de points, dans l'ordre et le sens du tracé.
   "variantes" : autres façons acceptées en tracé libre seulement.
   "mots" : chaque lettre est cachée à plusieurs endroits de l'île, avec un mot différent à chaque fois. */
(function () {
  'use strict';

  /* ---------- Outils pour les courbes ---------- */
  /* Arc d'ellipse (angles en degrés, y vers le bas : 90 = en bas, -90 = en haut). */
  function arc(cx, cy, rx, ry, de, a, n) {
    var pts = [], k, t;
    n = n || Math.max(8, Math.round(Math.abs(a - de) / 12));
    for (k = 0; k <= n; k++) {
      t = (de + (a - de) * k / n) * Math.PI / 180;
      pts.push([Math.round((cx + rx * Math.cos(t)) * 10) / 10, Math.round((cy + ry * Math.sin(t)) * 10) / 10]);
    }
    return pts;
  }
  /* Met des morceaux bout à bout (sans répéter le point commun). */
  function suite() {
    var res = [], i, j, m;
    for (i = 0; i < arguments.length; i++) {
      m = arguments[i];
      for (j = 0; j < m.length; j++) {
        var p = m[j], d = res[res.length - 1];
        if (!d || Math.abs(d[0] - p[0]) > 0.05 || Math.abs(d[1] - p[1]) > 0.05) res.push(p);
      }
    }
    return res;
  }

  /* Formes communes */
  var O_ROND = arc(50, 50, 30, 40, -90, -425);                       /* part du haut, tourne vers la gauche */
  var C_ROND = arc(52, 50, 28, 40, -40, -320);
  var P_BOSSE = suite([[28, 10], [48, 10]], arc(48, 31, 22, 21, -90, 90), [[28, 52]]);
  var B_HAUT = suite([[28, 10], [46, 10]], arc(46, 30, 20, 20, -90, 90), [[28, 50]]);
  var B_BAS = suite([[28, 50], [50, 50]], arc(50, 70, 23, 20, -90, 90), [[28, 90]]);
  var G_ROND = suite(arc(52, 50, 28, 40, -40, -348.5), [[58, 58]]);
  var J_TRAIT = suite([[64, 10], [64, 68]], arc(44, 68, 20, 20, 0, 180));
  var S_TRAIT = suite(arc(50, 30, 23, 20, -25, -270), arc(50, 70, 25, 20, -90, 155));
  var U_TRAIT = suite([[22, 10], [22, 60]], arc(50, 60, 28, 30, 180, 0), [[78, 10]]);
  var D_BOSSE = suite([[28, 10], [44, 10]], arc(44, 50, 30, 40, -90, 90), [[28, 90]]);

  /* Un mot : où il est caché, ce qu'on touche pour le trouver, et une petite phrase vraie.
     dans : true si la lettre est dans le mot sans être la première (« X, comme dans taxi »). */
  function m(mot, lieu, objet, avec, fait, dans) {
    return { mot: mot, lieu: lieu, objet: objet, avec: avec, fait: fait, dans: !!dans };
  }

  /* dit : comment la voix nomme la lettre. */
  function lettre(c, dit, traits, variantes, confusions, son, chemin, mots) {
    var premier = mots[0];
    return {
      nom: c,
      dit: dit,
      traits: traits,
      variantes: variantes,
      mot: premier.mot.charAt(0).toUpperCase() + premier.mot.slice(1),
      objet: premier.objet,
      avecObjet: premier.avec,
      confusions: confusions,
      mots: mots,
      phrases: {
        nom: 'Voici la lettre ' + dit + '.',
        son: son,
        mot: dit + (premier.dans ? ', comme dans ' : ', comme ') + premier.mot + '.',
        chemin: chemin,
        fait: premier.fait
      }
    };
  }

  var LETTRES = {
    A: lettre('A', 'A',
      [[[50, 10], [20, 90]], [[50, 10], [80, 90]], [[32, 62], [68, 62]]],
      [[[[20, 90], [50, 10], [80, 90]], [[32, 62], [68, 62]]]],
      ['H', 'V', 'M', 'N'], 'Elle fait aaa.',
      'Je pars en haut et je descends en penchant de ce côté. Je repars du haut et je descends de l\'autre côté. Puis je fais un petit pont au milieu.',
      [m('ancre', 'port', 'ancre', 'l\'ancre', 'L\'ancre tient le bateau pour qu\'il reste à sa place.'),
        m('ananas', 'restaurant', 'ananas', 'l\'ananas', 'L\'ananas est un fruit sucré, avec une couronne de feuilles.'),
        m('avion', 'lagon', 'avion', 'l\'avion', 'Les avions se posent tout près du grand lagon.'),
        m('arc-en-ciel', 'sommet', 'arc', 'l\'arc-en-ciel', 'Après la pluie, un arc-en-ciel peut briller au-dessus de l\'île.')]),

    B: lettre('B', 'B',
      [[[28, 10], [28, 90]], B_HAUT, B_BAS],
      [],
      ['D', 'P', 'R', 'E'], 'Elle fait bbb, comme dans bouée.',
      'Je descends tout droit. Je reviens en haut et je fais un petit ventre. Puis je fais un deuxième ventre en bas.',
      [m('bouée', 'port', 'bouee', 'la bouée', 'La bouée aide à flotter dans l\'eau.'),
        m('ballon', 'plage', 'ballon', 'le ballon', 'Sur la plage, on joue au ballon dans le sable.'),
        m('banane', 'restaurant', 'banane', 'la banane', 'Aux Antilles, il pousse de bonnes bananes.'),
        m('bateau', 'lagon', 'bateau', 'le bateau', 'Les petits bateaux traversent le lagon.')]),

    C: lettre('C', 'C',
      [C_ROND], [],
      ['G', 'O', 'Q', 'U'], 'Elle fait souvent k, comme dans crabe.',
      'Je pars en haut, je tourne de ce côté, et je fais un grand rond ouvert.',
      [m('corde', 'port', 'corde', 'la corde', 'Avec la corde, on attache le bateau au quai.'),
        m('crabe', 'plage', 'crabe', 'le crabe', 'Le crabe marche de côté sur le sable.'),
        m('coquillage', 'pinel', 'coquillage', 'le coquillage', 'On trouve de jolis coquillages au bord de la mer.'),
        m('carnaval', 'carnaval', 'char', 'le char du carnaval', 'Au carnaval, on danse avec de beaux costumes.'),
        m('corail', 'lagon', 'corail', 'le corail', 'Le corail est vivant. C\'est la maison de plein de petits poissons.')]),

    D: lettre('D', 'D',
      [[[28, 10], [28, 90]], D_BOSSE], [],
      ['B', 'P', 'O', 'Q'], 'Elle fait ddd.',
      'Je descends tout droit. Je reviens en haut et je fais un grand ventre jusqu\'en bas.',
      [m('drapeau', 'port', 'drapeau', 'le drapeau', 'Le drapeau flotte au vent en haut du bateau.'),
        m('dauphin', 'lagon', 'dauphin', 'le dauphin', 'Les dauphins nagent dans la mer autour de Saint-Martin.'),
        m('dessert', 'restaurant', 'dessert', 'le dessert', 'Après le repas, on mange un bon dessert.')]),

    E: lettre('E', 'E',
      [[[30, 10], [30, 90]], [[30, 10], [72, 10]], [[30, 50], [64, 50]], [[30, 90], [72, 90]]],
      [[[[72, 10], [30, 10], [30, 90], [72, 90]], [[30, 50], [64, 50]]]],
      ['F', 'B', 'L', 'H'], 'Elle fait eu, ou é, comme dans étoile.',
      'Je descends tout droit. Puis je fais trois petits traits : en haut, au milieu, et en bas.',
      [m('étoile de mer', 'plage', 'etoile', 'l\'étoile de mer', 'L\'étoile de mer a cinq bras.'),
        m('éponge', 'lagon', 'eponge', 'l\'éponge', 'L\'éponge de mer vit au fond de l\'eau.'),
        m('échelle', 'hotel', 'echelle', 'l\'échelle', 'On sort de la piscine par la petite échelle.'),
        m('épuisette', 'mangrove', 'epuisette', 'l\'épuisette', 'Avec l\'épuisette, on attrape des petits poissons, puis on les remet dans l\'eau.')]),

    F: lettre('F', 'F',
      [[[30, 10], [30, 90]], [[30, 10], [72, 10]], [[30, 50], [62, 50]]],
      [[[[72, 10], [30, 10], [30, 90]], [[30, 50], [62, 50]]]],
      ['E', 'T', 'P', 'L'], 'Elle fait fff.',
      'Je descends tout droit. Puis je fais un trait en haut, et un plus petit au milieu.',
      [m('fort', 'port', 'fort', 'le fort', 'Le fort Louis est tout en haut de la colline, au-dessus de Marigot.'),
        m('frégate', 'mangrove', 'fregate', 'la frégate', 'La frégate est un grand oiseau noir qui plane très haut.'),
        m('fleur', 'hotel', 'fleur', 'la fleur', 'Les fleurs de l\'hôtel sont roses, rouges et jaunes.'),
        m('fourchette', 'restaurant', 'fourchette', 'la fourchette', 'On mange avec une fourchette.')]),

    G: lettre('G', 'G',
      [G_ROND],
      [[arc(52, 50, 28, 40, -40, -348.5), [[60, 58], [80, 58]]]],
      ['C', 'O', 'Q', 'S'], 'Elle fait gu, comme dans gâteau.',
      'Je pars en haut, je fais un grand rond ouvert, puis je rentre un petit trait au milieu.',
      [m('goéland', 'port', 'goeland', 'le goéland', 'Le goéland plane au-dessus de la mer.'),
        m('gâteau', 'restaurant', 'gateau', 'le gâteau', 'Un gâteau à la noix de coco, miam!'),
        m('guitare', 'carnaval', 'guitare', 'la guitare', 'Au carnaval, on fait de la musique.'),
        m('glace', 'plage', 'glace', 'la glace', 'Une glace, ça rafraîchit quand il fait chaud.')]),

    H: lettre('H', 'H',
      [[[24, 10], [24, 90]], [[76, 10], [76, 90]], [[24, 50], [76, 50]]],
      [[[[24, 10], [24, 90]], [[24, 50], [76, 50]], [[76, 10], [76, 90]]]],
      ['A', 'N', 'M', 'K'], 'Elle ne fait pas de son. Elle est muette!',
      'Je descends tout droit de ce côté. Je descends tout droit de l\'autre côté. Puis je fais un pont au milieu.',
      [m('hublot', 'port', 'hublot', 'le hublot', 'Le hublot, c\'est la petite fenêtre ronde du bateau.'),
        m('hamac', 'hotel', 'hamac', 'le hamac', 'Dans le hamac, on se balance doucement.'),
        m('homard', 'restaurant', 'homard', 'le homard', 'Le homard a de grosses pinces.'),
        m('huître', 'mangrove', 'huitre', 'l\'huître', 'Dans la mangrove, les huîtres s\'accrochent aux racines des arbres.'),
        m('hélicoptère', 'sommet', 'helico', 'l\'hélicoptère', 'L\'hélicoptère vole au-dessus des collines.'),
        m('hippocampe', 'lagon', 'hippocampe', 'l\'hippocampe', 'L\'hippocampe est un tout petit cheval de mer. Il s\'accroche aux algues avec sa queue.')]),

    I: lettre('I', 'I',
      [[[50, 10], [50, 90]]], [],
      ['L', 'T', 'J'], 'Elle fait iii.',
      'Je pars en haut, et je descends tout droit.',
      [m('iguane', 'port', 'iguane', 'l\'iguane', 'À Saint-Martin, on voit souvent des iguanes verts qui se chauffent au soleil.'),
        m('île', 'pinel', 'ile', 'l\'île', 'L\'îlet Pinel est une petite île, tout près de Saint-Martin.'),
        m('igloo', 'restaurant', 'glacon', 'l\'igloo de glaçons', 'Un igloo, c\'est une maison de glace. Ici, il fond vite!')]),

    J: lettre('J', 'J',
      [J_TRAIT], [],
      ['U', 'I', 'L'], 'Elle fait jjj.',
      'Je pars en haut, je descends tout droit, puis je tourne pour faire un crochet.',
      [m('jus', 'restaurant', 'jus', 'le jus', 'Un jus de mangue bien frais!'),
        m('jumelles', 'sommet', 'jumelles', 'les jumelles', 'Avec les jumelles, on voit très loin, jusqu\'aux autres îles.'),
        m('jardin', 'hotel', 'jardin', 'le jardin', 'Dans le jardin de l\'hôtel, il y a des palmiers.')]),

    K: lettre('K', 'K',
      [[[28, 10], [28, 90]], [[72, 10], [30, 54], [74, 90]]],
      [[[[28, 10], [28, 90]], [[72, 10], [30, 54]], [[30, 54], [74, 90]]]],
      ['X', 'R', 'H', 'Y'], 'Elle fait k.',
      'Je descends tout droit. Puis je pars en haut de l\'autre côté, je viens toucher le milieu, et je repars en bas.',
      [m('kayak', 'mangrove', 'kayak', 'le kayak', 'En kayak, on se promène doucement entre les arbres de la mangrove.'),
        m('kiwi', 'restaurant', 'kiwi', 'le kiwi', 'Le kiwi est un fruit vert dedans, avec des petits points noirs.')]),

    L: lettre('L', 'L',
      [[[30, 10], [30, 90], [72, 90]]],
      [[[[30, 10], [30, 90]], [[30, 90], [72, 90]]]],
      ['I', 'J', 'E', 'T'], 'Elle fait lll.',
      'Je pars en haut, je descends tout droit, puis je tourne et je glisse au bout.',
      [m('langouste', 'restaurant', 'langouste', 'la langouste', 'La langouste a de très longues antennes.'),
        m('lunettes', 'plage', 'lunettes', 'les lunettes', 'Les lunettes de soleil protègent les yeux.'),
        m('lézard', 'sommet', 'lezard', 'le lézard', 'Le petit lézard court vite sur les roches.'),
        m('lune', 'hotel', 'lune', 'la lune', 'Le soir, la lune brille au-dessus de la mer.')]),

    M: lettre('M', 'M',
      [[[20, 10], [20, 90]], [[20, 10], [50, 62], [80, 10], [80, 90]]],
      [[[[20, 90], [20, 10], [50, 62], [80, 10], [80, 90]]],
        [[[20, 10], [20, 90]], [[20, 10], [50, 62]], [[50, 62], [80, 10]], [[80, 10], [80, 90]]]],
      ['N', 'W', 'A', 'H'], 'Elle fait mmm.',
      'Je descends tout droit. Je reviens en haut, je descends jusqu\'au milieu, je remonte, et je redescends tout droit.',
      [m('maison', 'port', 'maison', 'la maison', 'À Marigot, les maisons créoles sont peintes de belles couleurs.'),
        m('mangue', 'restaurant', 'mangue', 'la mangue', 'La mangue est un fruit orange, très juteux.'),
        m('masque', 'carnaval', 'masque', 'le masque', 'Au carnaval, on porte des masques de toutes les couleurs.'),
        m('mangrove', 'mangrove', 'racines', 'la mangrove', 'Dans la mangrove, les arbres ont les pieds dans l\'eau.')]),

    N: lettre('N', 'N',
      [[[24, 10], [24, 90]], [[24, 10], [76, 90], [76, 10]]],
      [[[[24, 90], [24, 10], [76, 90], [76, 10]]],
        [[[24, 10], [24, 90]], [[24, 10], [76, 90]], [[76, 10], [76, 90]]]],
      ['M', 'Z', 'H', 'U'], 'Elle fait nnn.',
      'Je descends tout droit. Je reviens en haut, je descends en penchant jusqu\'en bas, et je remonte tout droit.',
      [m('nuage', 'port', 'nuage', 'le nuage', 'Le nuage blanc se promène dans le ciel.'),
        m('noix de coco', 'plage', 'coco', 'la noix de coco', 'La noix de coco pousse en haut du cocotier.'),
        m('nid', 'mangrove', 'nid', 'le nid', 'Les oiseaux font leur nid dans les arbres de la mangrove.')]),

    O: lettre('O', 'O',
      [O_ROND], [],
      ['Q', 'C', 'D', 'G'], 'Elle fait ooo.',
      'Je pars en haut, je tourne de ce côté, et je fais un grand rond jusqu\'en haut.',
      [m('oiseau', 'mangrove', 'oiseau', 'l\'oiseau', 'Beaucoup d\'oiseaux vivent dans la mangrove.'),
        m('oursin', 'plage', 'oursin', 'l\'oursin', 'L\'oursin a des piquants : on le regarde sans le toucher!'),
        m('orange', 'restaurant', 'orange', 'l\'orange', 'Un jus d\'orange pour le déjeuner!')]),

    P: lettre('P', 'P',
      [[[28, 10], [28, 90]], P_BOSSE], [],
      ['B', 'R', 'D', 'F'], 'Elle fait ppp.',
      'Je descends tout droit. Je reviens en haut et je fais un petit ventre jusqu\'au milieu.',
      [m('pélican', 'port', 'pelican', 'le pélican', 'Le pélican brun pêche des poissons avec son grand bec.'),
        m('palmier', 'plage', 'palmier', 'le palmier', 'Le palmier danse avec le vent sur la plage.'),
        m('poisson', 'lagon', 'banc', 'le poisson', 'Des poissons de toutes les couleurs nagent dans le lagon.'),
        m('parasol', 'plage', 'parasol', 'le parasol', 'Sous le parasol, on est à l\'ombre.')]),

    Q: lettre('Q', 'Q',
      [O_ROND, [[56, 68], [80, 92]]], [],
      ['O', 'G', 'C', 'D'], 'Elle fait k, comme dans quai.',
      'Je fais un grand rond, comme le O. Puis je fais une petite queue en bas.',
      [m('quai', 'port', 'quai', 'le quai', 'Sur le quai en bois, on attend les bateaux.'),
        m('quiche', 'restaurant', 'quiche', 'la quiche', 'Une part de quiche bien chaude!'),
        m('quiscale', 'sommet', 'quiscale', 'le quiscale', 'Le quiscale est un oiseau tout noir avec des yeux jaunes.')]),

    R: lettre('R', 'R',
      [[[28, 10], [28, 90]], P_BOSSE, [[44, 52], [76, 90]]], [],
      ['P', 'B', 'K', 'A'], 'Elle fait rrr.',
      'Je descends tout droit. Je reviens en haut et je fais un petit ventre. Puis je fais une jambe en bas.',
      [m('rocher', 'port', 'rocher', 'le rocher', 'Le rocher est chaud au soleil. L\'iguane adore ça.'),
        m('rainette', 'mangrove', 'rainette', 'la rainette', 'La rainette est une toute petite grenouille. Elle chante le soir.'),
        m('raie', 'pinel', 'raie', 'la raie', 'Près de l\'îlet Pinel, on peut voir des raies glisser dans l\'eau.'),
        m('requin', 'lagon', 'requin', 'le requin', 'Le petit requin passe loin, il est timide.')]),

    S: lettre('S', 'S',
      [S_TRAIT], [],
      ['Z', '5', '2', 'G'], 'Elle fait sss, comme un serpent.',
      'Je pars en haut, je tourne de ce côté, puis de l\'autre côté. Ça fait comme un serpent.',
      [m('soleil', 'port', 'soleil', 'le soleil', 'Le soleil des Caraïbes réchauffe la mer.'),
        m('sable', 'plage', 'sable', 'le sable', 'Avec le sable, on fait des châteaux.'),
        m('serviette', 'hotel', 'serviette', 'la serviette', 'Après la baignade, on se sèche avec une serviette.'),
        m('singe', 'sommet', 'singe', 'le petit singe', 'Le petit singe vert grimpe dans les arbres de la montagne.')]),

    T: lettre('T', 'T',
      [[[20, 10], [80, 10]], [[50, 10], [50, 90]]],
      [[[[50, 10], [50, 90]], [[20, 10], [80, 10]]]],
      ['I', 'L', 'F', 'Y'], 'Elle fait ttt.',
      'Je fais un trait en haut. Puis je pars du milieu et je descends tout droit.',
      [m('tortue', 'pinel', 'tortue', 'la tortue', 'Des tortues de mer nagent près de l\'îlet Pinel.'),
        m('trésor', 'pinel', 'tresor', 'le trésor', 'Un coffre au trésor plein de pièces d\'or!'),
        m('tambour', 'carnaval', 'tambour', 'le tambour', 'Boum boum! Le tambour fait danser tout le monde.'),
        m('table', 'restaurant', 'table', 'la table', 'À table! Le repas est prêt.'),
        m('tuba', 'lagon', 'tuba', 'le tuba', 'Avec le masque et le tuba, on regarde les poissons sous l\'eau.'),
        m('tyrolienne', 'sommet', 'tyrolienne', 'la tyrolienne', 'Sur la tyrolienne, on glisse au-dessus des arbres. Wiii!')]),

    U: lettre('U', 'U',
      [U_TRAIT], [],
      ['V', 'J', 'O', 'N'], 'Elle fait uuu.',
      'Je pars en haut, je descends, je fais un creux en bas, et je remonte de l\'autre côté.',
      [m('ukulélé', 'carnaval', 'ukulele', 'le ukulélé', 'Le ukulélé est une toute petite guitare.'),
        m('uniforme', 'hotel', 'uniforme', 'l\'uniforme', 'À l\'hôtel, le portier porte un bel uniforme.')]),

    V: lettre('V', 'V',
      [[[22, 10], [50, 90], [78, 10]]],
      [[[[22, 10], [50, 90]], [[78, 10], [50, 90]]]],
      ['Y', 'U', 'W', 'N', 'A'], 'Elle fait vvvv.',
      'Je pars en haut. Je descends en penchant jusqu\'en bas, puis je remonte de l\'autre côté.',
      [m('voilier', 'port', 'voilier', 'le voilier', 'Autour de Saint-Martin, les voiliers glissent sur la mer turquoise.'),
        m('vague', 'plage', 'vague', 'la vague', 'La vague arrive, et elle repart.'),
        m('vélo', 'hotel', 'velo', 'le vélo', 'À vélo, on se promène sous les palmiers.')]),

    W: lettre('W', 'double vé',
      [[[12, 10], [31, 90], [50, 32], [69, 90], [88, 10]]],
      [[[[12, 10], [31, 90], [50, 32]], [[50, 32], [69, 90], [88, 10]]]],
      ['M', 'V', 'N'], 'Elle fait souvent ou, comme dans windsurf.',
      'Je pars en haut et je fais deux V collés : je descends, je remonte, je redescends et je remonte.',
      [m('windsurf', 'plage', 'windsurf', 'le windsurf', 'Avec le windsurf, on glisse sur l\'eau grâce au vent.'),
        m('wagon', 'sommet', 'wagon', 'le petit wagon', 'Dans le petit wagon rouge, on transporte des mangues.')]),

    X: lettre('X', 'X',
      [[[24, 10], [76, 90]], [[76, 10], [24, 90]]],
      [[[[24, 10], [76, 90]], [[24, 90], [76, 10]]], [[[76, 10], [24, 90]], [[24, 10], [76, 90]]]],
      ['K', 'Y', 'V'], 'Elle fait ks, comme dans taxi.',
      'Je fais un trait en penchant d\'un côté. Puis un autre trait qui le croise, comme une croix.',
      [m('xylophone', 'carnaval', 'xylophone', 'le xylophone', 'Ding ding! Le xylophone fait de la musique.'),
        m('taxi', 'port', 'taxi', 'le taxi', 'Le taxi attend les gens qui descendent des bateaux.', true)]),

    Y: lettre('Y', 'i grec',
      [[[24, 10], [50, 50]], [[76, 10], [50, 50], [50, 90]]],
      [[[[24, 10], [50, 50]], [[76, 10], [50, 50]], [[50, 50], [50, 90]]]],
      ['V', 'X', 'T', 'K'], 'Elle fait iii, comme le I.',
      'Je pars en haut et je descends en penchant jusqu\'au milieu. Je reprends en haut de l\'autre côté, je descends jusqu\'au milieu, puis tout droit jusqu\'en bas.',
      [m('yacht', 'port', 'yacht', 'le yacht', 'Dans le grand lagon de Saint-Martin, de gros yachts se reposent au port.'),
        m('yoyo', 'plage', 'yoyo', 'le yoyo', 'Le yoyo monte et descend au bout de sa ficelle.'),
        m('yaourt', 'restaurant', 'yaourt', 'le yaourt', 'Un yaourt à la mangue pour le dessert!'),
        m('yoga', 'hotel', 'yoga', 'le yoga', 'Le matin, on fait du yoga face à la mer.')]),

    Z: lettre('Z', 'Z',
      [[[24, 10], [76, 10], [24, 90], [76, 90]]],
      [[[[24, 10], [76, 10]], [[76, 10], [24, 90], [76, 90]]]],
      ['S', 'N', '2', '7'], 'Elle fait zzz, comme une abeille.',
      'Je fais un trait en haut. Je descends en penchant jusqu\'en bas, puis je fais un trait en bas.',
      [m('zigzag', 'sommet', 'sentier', 'le sentier en zigzag', 'Pour monter au pic Paradis, le sentier fait des zigzags.'),
        m('zouk', 'carnaval', 'zouk', 'la musique zouk', 'Le zouk est une musique des Antilles qui fait danser.'),
        m('zéro', 'restaurant', 'zero', 'le zéro', 'Zéro, c\'est quand il n\'y a plus rien dans l\'assiette!')])
  };

  /* Ordre d'apprentissage proposé : les lettres du prénom d'abord, puis des formes simples et bien différentes. */
  var ORDRE = ['I', 'V', 'Y', 'L', 'T', 'O', 'A', 'E', 'H', 'P', 'M', 'S', 'C', 'B', 'F', 'D', 'N', 'U', 'R', 'K', 'G', 'J', 'Z', 'W', 'X', 'Q'];

  /* Pour le tracé libre : les formes des lettres voisines, pour ne pas valider un V à la place d'un U. */
  Object.keys(LETTRES).forEach(function (c) {
    var r = [];
    LETTRES[c].confusions.forEach(function (d) {
      if (!LETTRES[d] || d === c) return;
      r.push(LETTRES[d].traits);
      (LETTRES[d].variantes || []).forEach(function (v) { r.push(v); });
    });
    LETTRES[c].rivales = r;
  });

  /* Le mot à utiliser pour une lettre trouvée à un endroit (lieu + objet), ou le premier. */
  function motPour(c, lieu, objet) {
    var L = LETTRES[c], i;
    if (!L) return null;
    for (i = 0; i < L.mots.length; i++) if (L.mots[i].lieu === lieu && (!objet || L.mots[i].objet === objet)) return L.mots[i];
    return L.mots[0];
  }
  /* Ce qui est caché dans un lieu : { objet: 'pelican', lettre: 'P', mot: {...} } */
  function cachettes(lieu) {
    var res = [];
    ORDRE.forEach(function (c) {
      LETTRES[c].mots.forEach(function (w) { if (w.lieu === lieu) res.push({ objet: w.objet, lettre: c, mot: w }); });
    });
    return res;
  }
  /* Une copie de la lettre qui parle du mot trouvé (pour l'écoute et la fête). */
  function avecMot(c, w) {
    var L = LETTRES[c], k, r = {}, ph = {};
    for (k in L) if (Object.prototype.hasOwnProperty.call(L, k)) r[k] = L[k];
    for (k in L.phrases) if (Object.prototype.hasOwnProperty.call(L.phrases, k)) ph[k] = L.phrases[k];
    if (w) {
      r.mot = w.mot.charAt(0).toUpperCase() + w.mot.slice(1);
      r.objet = w.objet; r.avecObjet = w.avec; r.lieu = w.lieu; r.dans = w.dans;
      ph.mot = L.dit + (w.dans ? ', comme dans ' : ', comme ') + w.mot + '.';
      ph.fait = w.fait;
    }
    r.phrases = ph;
    return r;
  }

  /* Phrases communes. Plusieurs versions pour ne pas toujours dire la même chose. */
  var COMMUNES = {
    accueil: ['On va réveiller l\'île!'],
    accueilPrenom: ['Bonjour {prenom}! On va réveiller l\'île!'],
    regarde: ['Regarde bien.', 'Regarde, je te montre.'],
    aToi: ['À toi! Trace avec ton doigt.', 'À ton tour!'],
    ici: ['On commence ici, sur le point vert.', 'Mets ton doigt sur le point vert.'],
    presque: ['Presque! On le refait ensemble.', 'Bien essayé! Encore une fois.', 'On recommence, tu y es presque.'],
    remontre: ['Je te remontre le chemin.', 'Regarde encore, c\'est par ici.'],
    trait: ['Super, l\'autre trait maintenant!', 'Bravo, et maintenant l\'autre trait.'],
    bravo: ['Bravo!', 'Super!', 'Wow, tu l\'as!', 'Excellent!', 'Bien joué!'],
    sansModele: ['Maintenant, sans modèle. Trace la lettre toute seule.'],
    trouve: ['Touche la lettre {lettre}.', 'Où est la lettre {lettre}?'],
    ouiCest: ['Oui! C\'est la lettre {lettre}!'],
    nonCest: ['Ça, c\'est une autre lettre. La lettre {lettre}, c\'est celle-ci.'],
    reveil: ['Regarde qui se réveille!'],
    sieste: ['L\'île fait la sieste. Bravo pour aujourd\'hui! On revient plus tard.'],
    fini: ['Tu as réveillé toute l\'île! Bravo!'],
    rejouer: ['Pour rejouer, touche la grosse flèche.'],
    pratique: ['On joue avec {objet}!'],
    finPratique: ['Bravo! Touche un autre objet de l\'île pour jouer encore.'],
    /* le monde libre */
    bienvenue: ['Où veux-tu aller?', 'On part à l\'aventure! Touche un endroit sur la carte.'],
    bienvenuePrenom: ['Bonjour {prenom}! Où veux-tu aller?', 'Allô {prenom}! On part à l\'aventure!'],
    auPort: ['On est au port de Marigot! Des lettres sont cachées partout. Touche ce que tu vois!', 'Le port! Cherche les lettres cachées.'],
    trouvee: ['Regarde! Une lettre {lettre}, comme {mot}!', 'Tu as trouvé la lettre {lettre}! {lettre}, comme {mot}.'],
    trouveeDans: ['Regarde! Une lettre {lettre}, comme dans {mot}!'],
    toucheLettre: ['Touche la lettre dorée pour la tracer.', 'Touche la lettre qui brille!'],
    gagne1: ['Tu gagnes une pièce d\'or!'],
    gagne: ['Tu gagnes {n} pièces d\'or! On compte : {compte}.'],
    tropCher: ['Il faut {n} pièces. Tu en as {a}. Trouve encore des lettres!'],
    achat: ['On paie : {compte}. C\'est à toi!'],
    nouveauLieu: ['Bravo! On peut aller à {lieu} maintenant!'],
    bientot: ['Cet endroit n\'est pas encore prêt. Bientôt!'],
    garde: ['Choisis des vêtements!', 'On s\'habille comment?'],
    rien: ['Il n\'y a pas de lettre ici. Cherche ailleurs!', 'Pas de lettre ici. Essaie autre chose!'],
    toutTrouve: ['Tu as trouvé toutes les lettres du port aujourd\'hui! Bravo!'],
    aPlage: ['On est à la plage de la Baie Orientale! Des lettres sont cachées dans le sable et dans l\'eau. Touche ce que tu vois!', 'La plage! Cherche les lettres cachées.'],
    toutTrouvePlage: ['Tu as trouvé toutes les lettres de la plage aujourd\'hui! Bravo!'],
    auResto: ['On est au restaurant de Grand-Case! Des lettres sont cachées dans les fruits et sur la table. Touche ce que tu vois!', 'Le restaurant! Cherche les lettres cachées.'],
    toutTrouveResto: ['Tu as trouvé toutes les lettres du restaurant aujourd\'hui! Bravo!'],
    auCarnaval: ['C\'est le carnaval! Écoute la musique! Des lettres sont cachées partout. Touche ce que tu vois!', 'Le carnaval! Cherche les lettres cachées.'],
    toutTrouveCarnaval: ['Tu as trouvé toutes les lettres du carnaval aujourd\'hui! Bravo!'],
    aLHotel: ['On est à l\'hôtel de la Baie Longue! Le soleil se couche. Des lettres sont cachées autour de la piscine. Touche ce que tu vois!', 'L\'hôtel! Cherche les lettres cachées.'],
    toutTrouveHotel: ['Tu as trouvé toutes les lettres de l\'hôtel aujourd\'hui! Bravo!'],
    aLaMangrove: ['On est dans la mangrove! Chut, écoute les oiseaux. Des lettres sont cachées dans l\'eau et dans les arbres. Touche ce que tu vois!', 'La mangrove! Cherche les lettres cachées.'],
    toutTrouveMangrove: ['Tu as trouvé toutes les lettres de la mangrove aujourd\'hui! Bravo!'],
    auLagon: ['On est dans le grand lagon! On voit dessus et dessous l\'eau. Des lettres sont cachées avec les poissons. Touche ce que tu vois!', 'Le lagon! Cherche les lettres cachées.'],
    toutTrouveLagon: ['Tu as trouvé toutes les lettres du lagon aujourd\'hui! Bravo!'],
    auSommet: ['On est tout en haut du pic Paradis! Regarde, on voit la mer. Des lettres sont cachées dans la montagne. Touche ce que tu vois!', 'Le sommet! Cherche les lettres cachées.'],
    toutTrouveSommet: ['Tu as trouvé toutes les lettres du sommet aujourd\'hui! Bravo!'],
    aPinel: ['L\'île aux trésors! Touche un trésor pour jouer avec sa lettre.'],
    pinelVide: ['L\'île aux trésors est encore vide. Trace l\'iguane, le voilier ou le yacht au port, et ils viendront ici!'],
    beau: ['Oh, c\'est beau!', 'Wow, quel style!', 'Ça te va bien!', 'Super choix!'],
    membre_papa: ['Salut! C\'est papa. On cherche des lettres?', 'Papa est prêt pour l\'aventure!'],
    membre_maman: ['Coucou! C\'est maman. Bravo, tu explores bien!', 'Maman t\'aide à chercher les lettres!'],
    membre_grande: ['{nom}, tu es prête pour l\'aventure?', 'C\'est toi, {nom}! La chercheuse de lettres!'],
    membre_petite: ['{nom} veut chercher des lettres aussi!', '{nom} dit : moi aussi, je cherche!'],
    membre_chien: ['Wouf wouf! {nom} est content!', 'Wouf! {nom} cherche avec son nez!']
  };

  /* Lettres pour les choix de reconnaissance. */
  var POOL_CHOIX = ['O', 'S', 'B', 'M', 'A', 'E', 'C', 'D', 'R', 'P', 'H', 'Z', 'G', 'L', 'T', 'U', 'N', 'K', 'F', 'J', 'W', 'X', 'Q', 'I', 'V', 'Y'];

  window.ILE_DATA = {
    LETTRES: LETTRES, ORDRE: ORDRE, COMMUNES: COMMUNES, POOL_CHOIX: POOL_CHOIX,
    motPour: motPour, cachettes: cachettes, avecMot: avecMot
  };
})();
