/* L'île des lettres : la garde-robe de la famille.
   On choisit un membre, une partie (chapeau, haut, bas, souliers, accessoire, cheveux), puis un vêtement et sa couleur.
   Les vêtements neufs coûtent des pièces d'or : le prix est un chiffre et autant de pièces dessinées.
   Aucun mot écrit pour l'enfant. Le jeu (jeu.js) fournit les pièces, la voix et la sauvegarde. */
(function () {
  'use strict';

  var P = window.ILE_PERSO;
  var o = {}, racine = null, qui = 'grande', cat = 'haut';
  var apercu = null, zoneMembres, zoneCats, zoneChoix, zoneCouleurs, occupe = false;

  /* Prix en pièces d'or (1 à 10). Ce qu'on porte au départ et « aucun » sont gratuits. Les cheveux aussi. */
  var PRIX = { chapeau: 2, haut: 3, bas: 2, souliers: 2, accessoire: 2, cheveux: 0 };
  var PRIX_SPECIAUX = { couronne: 5, hawai: 4, bouee: 3, bottes: 3, robe: 4, bandana: 3, gilet: 3, bottillons: 3 };
  function prix(q, c, v) {
    if (c === 'cheveux' || v === 'aucun' || v === 'nus') return 0;
    if (P.tenueDepart(q)[c] === v) return 0;
    return PRIX_SPECIAUX[v] || PRIX[c] || 2;
  }
  function cle(q, c, v) { return q + '|' + c + '|' + v; }
  function possede(q, c, v) { return prix(q, c, v) === 0 || !!o.achats()[cle(q, c, v)]; }

  function svgPiece(t) {
    return '<svg viewBox="0 0 40 40" width="' + t + '" height="' + t + '" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#e0a526"/><circle cx="20" cy="20" r="14" fill="#ffd34d"/><path d="M14 13 Q20 9 26 13" stroke="#fff6c7" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="20" cy="21" r="5" fill="none" stroke="#e0a526" stroke-width="3"/></svg>';
  }
  /* Étiquette de prix : le chiffre en gros, puis autant de petites pièces. */
  function etiquette(n) {
    var e = document.createElement('span'); e.className = 'prix';
    var h = '<b>' + n + '</b><span class="prix-pieces">';
    for (var i = 0; i < n; i++) h += svgPiece(12);
    e.innerHTML = h + '</span>';
    return e;
  }

  function toileCarree(taille) {
    var c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(taille * d); c.height = Math.round(taille * d);
    c.style.width = taille + 'px'; c.style.height = taille + 'px';
    var x = c.getContext('2d'); if (x && x.setTransform) x.setTransform(d, 0, 0, d, 0, 0);
    return { c: c, x: x, t: taille };
  }

  function tenue(q) { return o.tenue(q); }

  /* ---------- Le grand aperçu ---------- */
  function dessinerApercu() {
    if (!apercu || !apercu.x) return;
    var x = apercu.x, w = apercu.w, h = apercu.h;
    x.clearRect(0, 0, w, h);
    var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dff4fb'); g.addColorStop(0.78, '#f8fdff'); g.addColorStop(0.78, '#f3d9a4'); g.addColorStop(1, '#e6c58a');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.beginPath();
    if (x.ellipse) x.ellipse(w / 2, h * 0.86, w * 0.22, h * 0.03, 0, 0, Math.PI * 2); else x.arc(w / 2, h * 0.86, w * 0.2, 0, Math.PI * 2);
    x.fill();
    if (qui === 'chien') {
      var sc = Math.min(w * 0.85 / 130, h * 0.6 / 80);
      P.dessiner(x, qui, w / 2 - 6 * sc, h * 0.86, sc / 0.0042, tenue(qui), { langue: true });
    } else P.dessiner(x, qui, w / 2, h * 0.86, h * 0.74 / P.hauteur(qui), tenue(qui), { bras: 0.2, bouche: 'sourire' });
  }
  function preparerApercu() {
    var zone = racine.querySelector('.gr-apercu');
    var b = zone.getBoundingClientRect(), w = Math.max(120, Math.round(b.width || 260)), h = Math.max(160, Math.round(b.height || 360));
    var d = Math.min(window.devicePixelRatio || 1, 2);
    if (!apercu) { apercu = { c: document.createElement('canvas') }; zone.appendChild(apercu.c); apercu.x = apercu.c.getContext('2d'); }
    apercu.c.width = Math.round(w * d); apercu.c.height = Math.round(h * d);
    apercu.c.style.width = w + 'px'; apercu.c.style.height = h + 'px';
    if (apercu.x && apercu.x.setTransform) apercu.x.setTransform(d, 0, 0, d, 0, 0);
    apercu.w = w; apercu.h = h;
    dessinerApercu();
  }

  /* ---------- Les rangées de boutons ---------- */
  function bouton(classe, etiquetteAria) {
    var b = document.createElement('button'); b.className = classe; b.setAttribute('aria-label', etiquetteAria); b.type = 'button';
    return b;
  }
  function remplirMembres() {
    zoneMembres.innerHTML = '';
    P.MEMBRES.forEach(function (m) {
      var b = bouton('gr-membre' + (m === qui ? ' choisi' : ''), m);
      var t = toileCarree(64);
      if (t.x) {
        if (m === 'chien') { var sc = 58 / 130; P.dessiner(t.x, m, 32 - 6 * sc, 58, sc / 0.0042, tenue(m), { langue: true }); }
        else P.dessiner(t.x, m, 32, 61, 58 / P.hauteur(m), tenue(m), { bouche: 'sourire' });
      }
      b.appendChild(t.c);
      b.addEventListener('click', function () { if (occupe) return; qui = m; if (P.choix(qui)[cat].length < 2) cat = 'chapeau'; o.dire(o.nomMembre(m)); tout(); });
      zoneMembres.appendChild(b);
    });
  }
  function remplirCats() {
    zoneCats.innerHTML = '';
    P.CATEGORIES.forEach(function (c) {
      var vals = P.choix(qui)[c];
      if (vals.length < 2) return;     /* le chien n'a qu'un collier : rien à choisir */
      var b = bouton('gr-cat' + (c === cat ? ' choisi' : ''), c);
      var t = toileCarree(52), tn = tenue(qui);
      if (t.x) P.iconeChoix(t.x, qui, c, tn[c] === 'aucun' ? vals[1] : tn[c], tn[c + 'C'], 52, tn);
      b.appendChild(t.c);
      b.addEventListener('click', function () { if (occupe) return; cat = c; tout(); });
      zoneCats.appendChild(b);
    });
  }
  function remplirChoix() {
    zoneChoix.innerHTML = '';
    var tn = tenue(qui);
    P.choix(qui)[cat].forEach(function (v) {
      var porte = tn[cat] === v, a = possede(qui, cat, v);
      var b = bouton('gr-choix' + (porte ? ' choisi' : '') + (a ? '' : ' a-acheter'), v);
      var t = toileCarree(76);
      if (t.x) P.iconeChoix(t.x, qui, cat, v, tn[cat + 'C'], 76, tn);
      b.appendChild(t.c);
      if (!a) b.appendChild(etiquette(prix(qui, cat, v)));
      b.addEventListener('click', function () { choisir(v, b); });
      zoneChoix.appendChild(b);
    });
  }
  function remplirCouleurs() {
    zoneCouleurs.innerHTML = '';
    var tn = tenue(qui);
    if (cat === 'cheveux' || tn[cat] === 'aucun' || tn[cat] === 'nus') { zoneCouleurs.classList.add('cache'); return; }
    zoneCouleurs.classList.remove('cache');
    P.COULEURS.forEach(function (coul, i) {
      var b = bouton('gr-couleur' + (tn[cat + 'C'] === i ? ' choisi' : ''), 'couleur ' + (i + 1));
      b.style.background = coul;
      b.addEventListener('click', function () {
        if (occupe) return;
        var t = tenue(qui); t[cat + 'C'] = i; o.changer(qui, t); tout();
      });
      zoneCouleurs.appendChild(b);
    });
  }
  function tout() { remplirMembres(); remplirCats(); remplirChoix(); remplirCouleurs(); dessinerApercu(); }

  function porter(v) {
    var t = tenue(qui); t[cat] = v;
    if (cat === 'haut' && v === 'robe' && qui !== 'chien') { /* la robe va avec n'importe quel bas */ }
    o.changer(qui, t);
    o.bravo();
    tout();
  }
  function choisir(v, el) {
    if (occupe) return;
    if (possede(qui, cat, v)) { porter(v); return; }
    var n = prix(qui, cat, v);
    if (o.pieces() < n) { o.tropCher(n); return; }
    occupe = true;
    var r = el.getBoundingClientRect();
    o.payer(n, { x: r.left + r.width / 2, y: r.top + r.height / 2 }).then(function () {
      o.achats()[cle(qui, cat, v)] = true;
      occupe = false;
      porter(v);
    }, function () { occupe = false; });
  }

  window.ILE_GARDEROBE = {
    PRIX: PRIX,
    prix: prix,
    /* el : la section de l'écran. opts : tenue(qui), changer(qui, t), achats(), pieces(), payer(n, {x,y}) → promesse,
       tropCher(n), dire(texte), nomMembre(qui), bravo() */
    init: function (el, opts) {
      racine = el; o = opts || {};
      racine.innerHTML =
        '<div class="gr-panneau">' +
        '<div class="gr-membres"></div>' +
        '<div class="gr-corps"><div class="gr-apercu"></div>' +
        '<div class="gr-droite"><div class="gr-cats"></div><div class="gr-choix-zone"></div><div class="gr-couleurs"></div></div></div>' +
        '</div>';
      zoneMembres = racine.querySelector('.gr-membres');
      zoneCats = racine.querySelector('.gr-cats');
      zoneChoix = racine.querySelector('.gr-choix-zone');
      zoneCouleurs = racine.querySelector('.gr-couleurs');
      window.addEventListener('resize', function () { if (racine.classList.contains('visible')) setTimeout(preparerApercu, 250); });
    },
    ouvrir: function (membre) {
      if (membre) qui = membre;
      occupe = false;
      tout();
      /* l'écran vient d'apparaître : on mesure l'aperçu à la prochaine image */
      setTimeout(preparerApercu, 30);
    },
    rafraichir: function () { if (racine) tout(); }
  };
})();
