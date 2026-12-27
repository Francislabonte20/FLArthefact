/* L'île des lettres : déroulement du jeu, progression et coin parent.
   Rien n'est envoyé nulle part : la progression et le prénom restent sur l'appareil (localStorage). */
(function () {
  'use strict';

  var D = window.ILE_DATA, TR = window.ILE_TRACE, V = window.ILE_VOIX, S = window.ILE_SCENE;
  var M = window.ILE_MONDE, GR = window.ILE_GARDEROBE, P = window.ILE_PERSO;
  var CLE = 'ile-des-lettres-v1';
  var INTERVALLES = [0, 1, 2, 4, 7];          /* en séances, selon la « boîte » de la lettre */
  var ABANDON = { abandon: true };

  /* ===================== Sauvegarde ===================== */
  var memoire = null;
  function etatDefaut() {
    var l = {};
    D.ORDRE.forEach(function (c) { l[c] = { boite: 0, niveau: 1, reussites: 0, difficultes: 0, vues: 0, derniereSeance: -1, acquise: false }; });
    return { version: 2, prenom: '', son: true, pause: 8, qualite: 'auto', voix: '', lettres: l, seances: 0, objets: [], temps: {}, derniereDuree: 0,
      /* le monde libre : pièces d'or, lieux achetés, vêtements achetés et portés, lettres trouvées aujourd'hui */
      pieces: 0, lieux: {}, achats: {}, tenues: {}, faits: { jour: '', cles: {} }, noms: { petite: '', chien: '' } };
  }
  function charger() {
    var e = null;
    try { e = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (err) { e = memoire; }
    var d = etatDefaut();
    if (!e || typeof e !== 'object') return d;
    for (var k in d) if (!(k in e)) e[k] = d[k];
    D.ORDRE.forEach(function (c) { if (!e.lettres[c]) e.lettres[c] = d.lettres[c]; });
    if (e.qualite !== '3d') e.qualite = 'auto';
    e.pieces = Math.max(0, parseInt(e.pieces, 10) || 0);
    if (!e.noms || typeof e.noms !== 'object') e.noms = d.noms;
    if (!e.faits || typeof e.faits !== 'object' || !e.faits.cles) e.faits = d.faits;
    e.objets = (e.objets || []).filter(function (o) { return o === 'iguane' || o === 'voilier' || o === 'yacht'; });
    if (P) Object.keys(e.tenues || {}).forEach(function (q) { e.tenues[q] = P.valider(q, e.tenues[q]); });
    return e;
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (err) { memoire = JSON.parse(JSON.stringify(etat)); }
  }
  var etat = charger();

  /* ===================== Outils ===================== */
  function $(id) { return document.getElementById(id); }
  function hasardDans(liste) { return liste[Math.floor(Math.random() * liste.length)]; }
  function melanger(t) { for (var i = t.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = t[i]; t[i] = t[j]; t[j] = x; } return t; }
  function phrase(cle, valeurs) { return V.remplir(hasardDans(D.COMMUNES[cle]), valeurs); }
  function jourLocal(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function toast(texte) {
    var t = $('toast'); t.textContent = texte; t.classList.add('visible');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('visible'); }, 2600);
  }

  /* Jeton de séance : ouvrir le coin parent arrête proprement ce qui est en cours. */
  var jetonActif = 0, nettoyages = [];
  function verifier(jeton) { if (jeton !== jetonActif) throw ABANDON; }
  function attendre(ms, jeton) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); }).then(function () { if (jeton != null) verifier(jeton); });
  }
  function dire(texte, jeton) { return V.dire(texte).then(function () { if (jeton != null) verifier(jeton); }); }
  function abandonner() {
    jetonActif++;
    V.taire();
    nettoyages.splice(0).forEach(function (f) { try { f(); } catch (e) { /* rien */ } });
  }

  /* ===================== Écrans ===================== */
  function montrerEcran(id) {
    ['ecran-lettre', 'ecran-sieste', 'ecran-boutique'].forEach(function (e) { $(e).classList.toggle('visible', e === id); });
  }
  /* Le X ramène en arrière (lettre → lieu, lieu → carte, boutique → carte). Il n'est pas là à la pause : c'est l'adulte qui décide. */
  function majBoutons() {
    $('btn-menu').classList.toggle('cache', ici === 'carte' || ici === 'sieste');
    $('btn-boutique').classList.toggle('cache', ici !== 'carte');
    $('bourse').classList.toggle('cache', ici === 'lettre' || ici === 'sieste');
  }
  function montrerVue(id) {
    ['vue-ecoute', 'vue-trace', 'vue-choix'].forEach(function (v) { $(v).classList.toggle('visible', v === id); });
  }

  function dessinerPrenom() {
    var zone = $('prenom-tuiles');
    zone.innerHTML = '';
    var p = (etat.prenom || '').toUpperCase().replace(/[^A-ZÀ-ÖØ-Ý]/g, '').slice(0, 10);
    for (var i = 0; i < p.length; i++) {
      var s = document.createElement('span');
      s.textContent = p[i];
      var l = etat.lettres[p[i]];
      if (l && l.acquise) s.className = 'acquise';
      zone.appendChild(s);
    }
  }

  /* ===================== Temps de jeu ===================== */
  var debutSeance = 0, tempsSeance = 0, dernierTic = 0, enJeu = false, derniereActivite = 0;
  function tic() {
    var now = Date.now();
    /* Le temps compte pendant une lettre, ou quand l'enfant a touché l'écran il y a moins de 2 minutes. */
    if (enJeu && !document.hidden && dernierTic && (ici === 'lettre' || now - derniereActivite < 120000)) {
      var dt = Math.min(now - dernierTic, 10000);
      tempsSeance += dt;
      var j = jourLocal();
      etat.temps[j] = (etat.temps[j] || 0) + dt;
    }
    dernierTic = now;
  }
  setInterval(function () { tic(); if (enJeu) { etat.derniereDuree = tempsSeance; sauver(); } }, 5000);
  document.addEventListener('visibilitychange', function () { dernierTic = Date.now(); if (document.hidden) { sauver(); V.taire(); } });

  /* ===================== Tracé sur la toile ===================== */
  var toile = $('toile'), ctx = toile.getContext('2d');
  var T = { S: 0, dpr: 1, pad: 0, k: 0 };

  function preparerToile() {
    var r = toile.getBoundingClientRect();
    T.dpr = Math.min(window.devicePixelRatio || 1, 2);
    T.S = Math.min(r.width, r.height) || 300;
    toile.width = Math.round(r.width * T.dpr);
    toile.height = Math.round(r.height * T.dpr);
    T.ox = (r.width - T.S) / 2;
    T.oy = (r.height - T.S) / 2;
    T.pad = T.S * 0.1;
    T.k = (T.S - 2 * T.pad) / 100;
    ctx.setTransform(T.dpr, 0, 0, T.dpr, 0, 0);
  }
  function versEcran(p) { return [T.ox + T.pad + p[0] * T.k, T.oy + T.pad + p[1] * T.k]; }
  function versLettre(x, y) { return [(x - T.ox - T.pad) / T.k, (y - T.oy - T.pad) / T.k]; }
  function effacer() { ctx.clearRect(0, 0, toile.width, toile.height); }

  function ligne(pts, largeur, couleur, pointilles) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = largeur * T.k; ctx.strokeStyle = couleur;
    if (pointilles) ctx.setLineDash(pointilles.map(function (v) { return v * T.k; }));
    ctx.beginPath();
    var a = versEcran(pts[0]); ctx.moveTo(a[0], a[1]);
    for (var i = 1; i < pts.length; i++) { var b = versEcran(pts[i]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    ctx.restore();
  }
  function rond(p, rayon, couleur, texte) {
    var a = versEcran(p);
    ctx.beginPath(); ctx.arc(a[0], a[1], rayon * T.k, 0, Math.PI * 2); ctx.fillStyle = couleur; ctx.fill();
    if (texte) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(rayon * 1.3 * T.k) + 'px Avenir Next, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(texte, a[0], a[1] + 1);
    }
  }
  function fleches(trait) {
    var L = TR.longueur(trait);
    for (var s = 14; s < L - 8; s += 22) {
      var p = TR.pointA(trait, s), q = TR.pointA(trait, s + 3);
      var ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      var a = versEcran(p), t = 3.4 * T.k;
      ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(t, 0); ctx.lineTo(-t, -t); ctx.lineTo(-t * 0.4, 0); ctx.lineTo(-t, t); ctx.closePath();
      ctx.fillStyle = '#1f4e79'; ctx.fill(); ctx.restore();
    }
  }
  function pointsGuides(trait) {
    var L = TR.longueur(trait);
    for (var s = 0; s <= L; s += 5.5) rond(TR.pointA(trait, s), 1.5, 'rgba(31,78,121,0.45)');
  }

  /* Dessine le modèle selon le niveau : 1 chemin guidé, 2 pointillé, 3 rien. */
  function dessinerModele(lettre, niveau, k, faits, encours, progression) {
    effacer();
    var traits = lettre.traits;
    if (niveau === 1) {
      traits.forEach(function (t) { ligne(t, 17, '#f3e3c0'); });
      traits.forEach(function (t) { ligne(t, 1.2, '#c9a86a', [3, 3]); });
      if (k < traits.length) fleches(traits[k]);
    } else if (niveau === 2) {
      traits.forEach(function (t) { pointsGuides(t); });
    }
    faits.forEach(function (t) { ligne(t, 8, '#23b5d3'); });
    if (encours && encours.length > 1) ligne(encours, 8, '#23b5d3');
    if (niveau < 3 && k < traits.length) {
      if (niveau === 1 && progression != null) {
        var Lk = TR.longueur(traits[k]);
        rond(TR.pointA(traits[k], Math.min(Lk, progression * Lk + 10)), 3.2, '#ff8a3d');
      }
      rond(traits[k][0], 6, '#2e9e4f', String(k + 1));
    }
  }

  /* Animation : le point de départ, l'ordre et le sens des traits. */
  function demontrer(lettre, jeton) {
    var traits = lettre.traits, faits = [];
    var dureeParUnite = 14;
    function animerTrait(i) {
      if (i >= traits.length) return Promise.resolve();
      var t = traits[i], L = TR.longueur(t), duree = Math.max(900, L * dureeParUnite);
      return new Promise(function (resolve) {
        var t0 = 0;
        function im(ts) {
          if (jeton !== jetonActif) { resolve(); return; }
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / duree);
          var sl = p * L, pts = [];
          for (var s = 0; s < sl; s += 2) pts.push(TR.pointA(t, s));
          pts.push(TR.pointA(t, sl));
          dessinerModele(lettre, 1, i, faits, pts, null);
          rond(TR.pointA(t, sl), 4.2, '#ff8a3d');
          if (p < 1) requestAnimationFrame(im); else { faits.push(t); resolve(); }
        }
        requestAnimationFrame(im);
      }).then(function () { return attendre(350, jeton); }).then(function () { return animerTrait(i + 1); });
    }
    dessinerModele(lettre, 1, 0, [], null, null);
    return attendre(500, jeton).then(function () { return animerTrait(0); }).then(function () { return attendre(400, jeton); });
  }

  /* Écoute du doigt (pointer events, ou touch pour les vieux iPad). */
  function ecouterDoigt(surDebut, surMouvement, surFin) {
    var actif = false;
    function pos(e) {
      var r = toile.getBoundingClientRect();
      var src = e.touches ? (e.touches[0] || e.changedTouches[0]) : e;
      return versLettre(src.clientX - r.left, src.clientY - r.top);
    }
    function deb(e) { if (e.preventDefault) e.preventDefault(); actif = true; surDebut(pos(e)); }
    function mvt(e) { if (!actif) return; if (e.preventDefault) e.preventDefault(); surMouvement(pos(e)); }
    function fin(e) { if (!actif) return; actif = false; if (e && e.preventDefault) e.preventDefault(); surFin(); }
    var evts;
    if (window.PointerEvent) {
      evts = [['pointerdown', function (e) { if (!e.isPrimary) return; try { toile.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } deb(e); }],
        ['pointermove', function (e) { if (e.isPrimary) mvt(e); }], ['pointerup', fin], ['pointercancel', fin]];
    } else {
      evts = [['touchstart', deb], ['touchmove', mvt], ['touchend', fin], ['touchcancel', fin], ['mousedown', deb], ['mousemove', mvt], ['mouseup', fin]];
    }
    evts.forEach(function (ev) { toile.addEventListener(ev[0], ev[1], { passive: false }); });
    var retirer = function () { evts.forEach(function (ev) { toile.removeEventListener(ev[0], ev[1]); }); };
    nettoyages.push(retirer);
    return retirer;
  }

  /* Un tracé complet à un niveau donné. Résout { ok: true } ou { ok: false } après 2 essais manqués. */
  function tracer(lettre, niveau, jeton) {
    var traits = lettre.traits;
    var k = 0, faits = [], encours = null, suivi = null, rates = 0, loin = 0, dernierIci = 0, occupe = false;
    var libres = [], minuterie = null;
    var maxTraits = [traits].concat(lettre.variantes || []).reduce(function (m, v) { return Math.max(m, v.length); }, 0);
    $('niveau-points').querySelectorAll('span').forEach(function (s, i) { s.classList.toggle('on', i < niveau); });

    return new Promise(function (resolve, reject) {
      var retirer;
      function finir(res) { retirer(); clearTimeout(minuterie); resolve(res); }
      function redessiner(prog) { dessinerModele(lettre, niveau, k, faits, encours, prog); }

      function manque() {
        rates++;
        occupe = true;
        encours = null;
        if (rates >= 2) { finir({ ok: false }); return; }
        dire(phrase('presque'), jeton).then(function () { occupe = false; libres = []; redessiner(0); }, function () {});
      }

      function evaluerLibre() {
        clearTimeout(minuterie);
        var r = TR.verifierLibre(libres, lettre, 25);
        if (r.ok) { finir({ ok: true }); } else { manque(); }
      }

      retirer = ecouterDoigt(
        function (p) {
          if (occupe) return;
          clearTimeout(minuterie);
          if (niveau === 3) { encours = [p]; return; }
          suivi = new TR.SuiviTrait(traits[k], niveau);
          if (suivi.debut(p) === 'loin') {
            loin++;
            suivi = null;
            var now = Date.now();
            if (now - dernierIci > 3500) { dernierIci = now; V.dire(phrase('ici')); }
            if (loin >= 4) {
              loin = 0; occupe = true;
              dire(phrase('remontre'), jeton).then(function () { return demontrer(lettre, jeton); })
                .then(function () { occupe = false; redessiner(0); }, function () {});
            }
            return;
          }
          encours = [p];
          redessiner(0);
        },
        function (p) {
          if (occupe || !encours) return;
          encours.push(p);
          if (niveau === 3) { dessinerModele(lettre, 3, k, libres, encours, null); return; }
          suivi.bouger(p);
          redessiner(suivi.progression());
        },
        function () {
          if (occupe || !encours) return;
          if (niveau === 3) {
            libres.push(encours); encours = null;
            dessinerModele(lettre, 3, k, libres, null, null);
            if (libres.length >= maxTraits) evaluerLibre();
            else minuterie = setTimeout(evaluerLibre, 1500);
            return;
          }
          var res = suivi.fin();
          if (res === 'ok') {
            faits.push(encours.slice()); encours = null; k++;
            if (k >= traits.length) { redessiner(null); finir({ ok: true }); return; }
            redessiner(0);
            V.dire(phrase('trait'));
          } else {
            manque();
          }
        }
      );
      redessiner(0);
      /* Si l'appel est abandonné (coin parent), on libère la promesse. */
      nettoyages.push(function () { clearTimeout(minuterie); reject(ABANDON); });
    });
  }

  /* ===================== Reconnaître ===================== */
  var POLICES = [
    '"Avenir Next", "Helvetica Neue", Arial, sans-serif',
    'Georgia, "Times New Roman", serif',
    '"Chalkboard SE", "Comic Sans MS", "Marker Felt", cursive',
    '"Courier New", Courier, monospace',
    'Futura, "Century Gothic", "Trebuchet MS", sans-serif',
    '"Marker Felt", "Noteworthy", "Comic Sans MS", cursive',
    'Didot, "Bodoni 72", "Times New Roman", serif'
  ];
  var COULEURS = ['#1f4e79', '#c4621f', '#2e7d32', '#6a1b9a', '#c62828', '#00838f'];

  function choisirLettres(cible, n, avecConfusion) {
    var lettre = D.LETTRES[cible];
    var autres = D.ORDRE.filter(function (c) { return c !== cible && etat.lettres[c].vues > 0; });
    var pool = D.POOL_CHOIX.filter(function (c) { return c !== cible && lettre.confusions.indexOf(c) < 0; });
    var choix = [];
    if (avecConfusion) {
      var conf = lettre.confusions.filter(function (c) { return /^[A-Z]$/.test(c); });
      if (conf.length) choix.push(hasardDans(conf));
    }
    melanger(autres).forEach(function (c) { if (choix.length < n - 1 && choix.indexOf(c) < 0) choix.push(c); });
    melanger(pool).forEach(function (c) { if (choix.length < n - 1 && choix.indexOf(c) < 0) choix.push(c); });
    choix.push(cible);
    return melanger(choix);
  }

  function manche(cible, n, avecConfusion, jeton) {
    var zone = $('choix');
    var lettres = choisirLettres(cible, n, avecConfusion);
    zone.className = 'choix' + (n === 2 ? ' deux' : '');
    zone.innerHTML = '';
    var hauteurBouton = zone.clientHeight * (n === 2 ? 0.6 : 0.42);
    var boutons = lettres.map(function (c) {
      var b = document.createElement('button');
      b.textContent = c;
      b.setAttribute('aria-label', 'Lettre ' + c);
      b.style.fontFamily = hasardDans(POLICES);
      b.style.fontSize = Math.round(hauteurBouton * (0.45 + Math.random() * 0.35)) + 'px';
      b.style.color = hasardDans(COULEURS);
      b.style.fontWeight = Math.random() < 0.5 ? '700' : '400';
      zone.appendChild(b);
      return b;
    });
    var nom = D.LETTRES[cible].nom;
    return new Promise(function (resolve, reject) {
      var erreurs = 0, fini = false;
      nettoyages.push(function () { fini = true; reject(ABANDON); });
      boutons.forEach(function (b, i) {
        b.addEventListener('click', function () {
          if (fini || b.classList.contains('estompe')) return;
          if (lettres[i] === cible) {
            fini = true;
            b.classList.add('bon');
            V.taire();
            dire(phrase('ouiCest', { lettre: nom }), jeton).then(function () { resolve(erreurs); }, function () {});
          } else {
            erreurs++;
            b.classList.add('estompe');
            var bon = boutons[lettres.indexOf(cible)];
            bon.classList.remove('montre'); void bon.offsetWidth; bon.classList.add('montre');
            V.taire();
            V.dire(phrase('nonCest', { lettre: nom }));
          }
        });
      });
      V.dire(phrase('trouve', { lettre: nom }));
    });
  }

  /* ===================== Une lettre (environ 2 minutes) ===================== */
  /* opts : lettre (copie qui parle du mot trouvé), icone (image de l'objet), fete (la célébration dans le lieu). */
  function jouerLettre(c, jeton, opts) {
    opts = opts || {};
    var lettre = opts.lettre || D.LETTRES[c], prog = etat.lettres[c];
    var premiereFois = prog.vues === 0;
    var difficultes = 0;
    var niveau = Math.max(1, Math.min(3, prog.niveau || 1));
    $('btn-reecouter').classList.remove('cache');
    S.pause();
    montrerEcran('ecran-lettre');

    /* 1. Écouter */
    montrerVue('vue-ecoute');
    $('grande-lettre').textContent = c;
    $('grande-lettre').style.animation = 'none'; void $('grande-lettre').offsetWidth; $('grande-lettre').style.animation = '';
    var ic = $('icone-mot');
    ic.innerHTML = '';
    if (opts.icone && opts.icone.nodeType) ic.appendChild(opts.icone);
    else ic.innerHTML = (S.ICONES && S.ICONES[lettre.objet]) || '';
    $('mot').innerHTML = '<b>' + lettre.mot.charAt(0) + '</b>' + lettre.mot.slice(1);
    reecouter = function () { V.taire(); V.dire(lettre.phrases.nom); V.dire(lettre.phrases.son); V.dire(lettre.phrases.mot); };

    return dire(lettre.phrases.nom, jeton)
      .then(function () { return dire(lettre.phrases.son, jeton); })
      .then(function () { return dire(lettre.phrases.mot, jeton); })
      .then(function () { return attendre(600, jeton); })
      .then(function () {
        /* 2. Observer (on saute la démonstration seulement si la lettre est déjà bien tracée sans modèle) */
        montrerVue('vue-trace');
        preparerToile();
        /* la grande et le chien regardent et encouragent, à côté de la carte */
        $('copains').classList.remove('cache');
        M.copains($('copains'), true);
        reecouter = function () { V.taire(); V.dire(lettre.phrases.chemin); };
        if (!premiereFois && niveau === 3) return null;
        V.dire(phrase('regarde'));
        var parole = V.dire(lettre.phrases.chemin);
        return Promise.all([demontrer(lettre, jeton), parole]).then(function () { verifier(jeton); });
      })
      .then(function () {
        /* 3. Tracer : guidé, pointillé, puis sans modèle */
        var essais = 0;
        function boucle() {
          verifier(jeton);
          if (essais >= 6) return dire('On y reviendra une autre fois.', jeton).then(function () { return false; });
          essais++;
          V.dire(niveau === 3 ? phrase('sansModele') : phrase('aToi'));
          return tracer(lettre, niveau, jeton).then(function (r) {
            if (r.ok) {
              M.copainsSautent();
              if (niveau === 3) return dire(phrase('bravo'), jeton).then(function () { return true; });
              niveau++;
              return dire(phrase('bravo'), jeton).then(boucle);
            }
            difficultes++;
            niveau = Math.max(1, niveau - 1);
            return dire(phrase('remontre'), jeton)
              .then(function () { return demontrer(lettre, jeton); })
              .then(boucle);
          });
        }
        return boucle();
      })
      .then(function (traceReussi) {
        prog.niveau = niveau;
        M.copains(null, false); $('copains').classList.add('cache');
        /* 4. Reconnaître */
        montrerVue('vue-choix');
        reecouter = function () { V.taire(); V.dire(phrase('trouve', { lettre: lettre.nom })); };
        var n = premiereFois ? 2 : (prog.boite >= 2 ? 4 : 3);
        return attendre(250, jeton)
          .then(function () { return manche(c, n, false, jeton); })
          .then(function (err1) {
            difficultes += err1;
            return manche(c, Math.min(4, n + 1), prog.boite >= 1, jeton);
          })
          .then(function (err2) { difficultes += err2; return traceReussi; });
      })
      .then(function (traceReussi) {
        /* Mise à jour de la progression (répétition espacée) */
        var memeSeance = prog.derniereSeance === etat.seances;
        prog.vues++;
        prog.derniereSeance = etat.seances;
        /* Une lettre ne monte que d'une boîte par séance : l'acquis se vérifie sur plusieurs jours. */
        if (traceReussi && difficultes === 0) { if (!memeSeance) prog.boite = Math.min(4, prog.boite + 1); prog.reussites++; }
        else if (traceReussi) { prog.reussites++; prog.difficultes++; }
        else { prog.boite = Math.max(0, prog.boite - 1); prog.difficultes++; }
        prog.acquise = prog.boite >= 2;
        sauver();
        dessinerPrenom();
        /* 5. Célébrer */
        $('btn-reecouter').classList.add('cache');
        if (opts.fete) return opts.fete(lettre);
        montrerEcran(null);
        S.reprendre();
        var dejaLa = etat.objets.indexOf(lettre.objet) >= 0;
        if (!dejaLa) { etat.objets.push(lettre.objet); sauver(); }
        V.dire(phrase('reveil'));
        var anim = S.reveiller(lettre.objet);
        var voix = V.dire(lettre.phrases.fait);
        return Promise.all([anim, voix]).then(function () { verifier(jeton); return attendre(700, jeton); });
      });
  }
  var reecouter = function () {};

  /* ===================== Le monde libre ===================== */
  /* ici : 'carte', 'port', 'plage', 'pinel', 'boutique', 'lettre' ou 'sieste'. Les scènes à lettres cachées : port, plage, restaurant, carnaval, hôtel, mangrove, lagon et sommet. */
  var ici = 'carte', retourLieu = 'port', occupe = false, revelees = {}, premierToucher = true;
  var rejouerLibre = false;   /* la flèche de la pause demande toujours un appui long (adulte) */
  var PRIX_LIEUX = { pinel: 4, plage: 6, restaurant: 8, carnaval: 10, hotel: 12, mangrove: 14, lagon: 16, sommet: 18 };
  var NOMS_LIEUX = { pinel: 'l\'île aux trésors', plage: 'la plage', restaurant: 'le restaurant de Grand-Case', carnaval: 'le carnaval', hotel: 'l\'hôtel', mangrove: 'la mangrove', lagon: 'le lagon', sommet: 'le sommet' };
  var SCENES = { port: 'auPort', plage: 'aPlage', restaurant: 'auResto', carnaval: 'auCarnaval', hotel: 'aLHotel', mangrove: 'aLaMangrove', lagon: 'auLagon', sommet: 'auSommet' };   /* lieu : phrase d'arrivée */
  var FINS = { port: 'toutTrouve', plage: 'toutTrouvePlage', restaurant: 'toutTrouveResto', carnaval: 'toutTrouveCarnaval', hotel: 'toutTrouveHotel', mangrove: 'toutTrouveMangrove', lagon: 'toutTrouveLagon', sommet: 'toutTrouveSommet' };   /* lieu : phrase quand tout est trouvé */
  function estScene(id) { return !!SCENES[id]; }
  var TRESORS = { iguane: 'I', voilier: 'V', yacht: 'Y' };   /* ils rejoignent l'île aux trésors une fois leur lettre tracée */
  var CHIFFRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
  var SVG_PIECE = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#e0a526"/><circle cx="20" cy="20" r="14" fill="#ffd34d"/><path d="M14 13 Q20 9 26 13" stroke="#fff6c7" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="20" cy="21" r="5" fill="none" stroke="#e0a526" stroke-width="3"/></svg>';

  function compter(n) { if (n > 10) return String(n); var t = []; for (var i = 1; i <= n; i++) t.push(CHIFFRES[i]); return t.join(', '); }
  function ecranVisible(id) { return $(id).classList.contains('visible'); }

  function etatsLieux() {
    var r = {};
    M.LIEUX.forEach(function (id) {
      if (id === 'port' || etat.lieux[id]) r[id] = { etat: 'ouvert' };
      else if (PRIX_LIEUX[id]) r[id] = { etat: 'prix', prix: PRIX_LIEUX[id] };
      else r[id] = { etat: 'bientot' };
    });
    return r;
  }
  /* Les lettres trouvées et tracées aujourd'hui (clé « P@pelican »). Un nouveau jour, tout se cache de nouveau. */
  function faitsDuJour() {
    var j = jourLocal();
    if (etat.faits.jour !== j) { etat.faits = { jour: j, cles: {} }; revelees = {}; M.oublier(); sauver(); }
    return etat.faits.cles;
  }
  function tenueDe(qui) { if (!etat.tenues[qui]) etat.tenues[qui] = P.tenueDepart(qui); return etat.tenues[qui]; }
  function nomMembre(qui) {
    if (qui === 'papa') return 'Papa';
    if (qui === 'maman') return 'Maman';
    if (qui === 'grande') return etat.prenom || 'Toi';
    if (qui === 'petite') return etat.noms.petite || 'Petite sœur';
    return etat.noms.chien || 'Toutou';
  }

  function debutActivite() {
    var now = Date.now();
    if (!debutSeance || now - derniereActivite > 2 * 3600 * 1000) { etat.seances++; debutSeance = now; tempsSeance = 0; sauver(); }
    derniereActivite = now; enJeu = true;
    if (!dernierTic) dernierTic = now;
  }
  function tempsFini() { return tempsSeance >= etat.pause * 60000; }

  /* ---------- Les pièces d'or ---------- */
  function majBourse(n, bump) {
    $('bourse-n').textContent = String(n);
    if (bump) { var b = $('bourse'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  }
  function centre(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function voler(de, a, delai, auDepart, aLArrivee) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var p = document.createElement('div');
        p.className = 'piece-vol'; p.innerHTML = SVG_PIECE;
        p.style.left = de.x + 'px'; p.style.top = de.y + 'px';
        document.body.appendChild(p);
        if (auDepart) auDepart();
        void p.offsetWidth;
        p.style.left = a.x + 'px'; p.style.top = a.y + 'px';
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); if (aLArrivee) aLArrivee(); resolve(); }, 680);
      }, delai);
    });
  }
  /* Les pièces volent jusqu'à la bourse pendant que la voix compte. La somme est gardée tout de suite. */
  function gagnerPieces(n, de, jeton) {
    var base = etat.pieces, vers = centre($('bourse')), vols = [];
    etat.pieces += n; sauver();
    for (var i = 0; i < n; i++) {
      (function (k) { vols.push(voler(de, vers, 300 + k * 480, null, function () { majBourse(base + k + 1, true); })); })(i);
    }
    var voix = dire(n === 1 ? phrase('gagne1') : phrase('gagne', { n: n, compte: compter(n) }), jeton);
    return Promise.all(vols.concat([voix])).then(function () { majBourse(etat.pieces); });
  }
  /* Payer : les pièces partent de la bourse vers ce qu'on achète. */
  function payer(n, vers, jeton) {
    var base = etat.pieces, de = centre($('bourse')), vols = [];
    etat.pieces = Math.max(0, etat.pieces - n); sauver();
    for (var i = 0; i < n; i++) {
      (function (k) { vols.push(voler(de, vers, 200 + k * 480, function () { majBourse(base - k - 1, true); }, null)); })(i);
    }
    var voix = dire(phrase('achat', { compte: compter(n) }), jeton);
    return Promise.all(vols.concat([voix])).then(function () { majBourse(etat.pieces); });
  }
  function tropCher(n) { V.taire(); V.dire(phrase('tropCher', { n: n, a: etat.pieces })); }

  /* ---------- Se déplacer ---------- */
  function retourCarte() {
    abandonner();
    occupe = false;
    $('btn-reecouter').classList.add('cache');
    $('copains').classList.add('cache'); M.copains(null, false);
    if (ici === 'pinel' || retourLieu === 'pinel') { S.pause(); S.inviter(false); $('scene').classList.add('cache-scene'); }
    ici = 'carte';
    montrerEcran(null);
    M.lieux(etatsLieux());
    M.montrer('carte');
    majBoutons();
  }
  function aller(id) {
    occupe = true;
    V.taire();
    M.allerVers(id).then(function () {
      occupe = false;
      if (ici !== 'carte') return;
      if (id === 'pinel') entrerPinel(); else entrerScene(estScene(id) ? id : 'port');
    });
  }
  function entrerScene(lieu) {
    ici = lieu;
    M.lettresFaites(faitsDuJour());
    M.montrer(lieu);
    majBoutons();
    V.taire(); V.dire(phrase(SCENES[lieu]));
  }
  function entrerPinel() {
    ici = 'pinel';
    M.cacher();
    $('scene').classList.remove('cache-scene');
    S.reprendre();
    S.inviter(etat.objets.length > 0);
    majBoutons();
    V.taire(); V.dire(phrase(etat.objets.length ? 'aPinel' : 'pinelVide'));
  }
  /* Le X */
  function surX() {
    if (ici === 'lettre') {
      abandonner();
      enJeu = true;
      $('btn-reecouter').classList.add('cache');
      $('copains').classList.add('cache'); M.copains(null, false);
      montrerEcran(null);
      if (retourLieu === 'pinel') { ici = 'pinel'; S.reprendre(); S.inviter(true); }
      else { ici = estScene(retourLieu) ? retourLieu : 'port'; M.montrer(ici, true); }
      majBoutons();
      return;
    }
    if (ici === 'boutique') { fermerBoutique(); return; }
    retourCarte();
  }

  /* ---------- Toucher la carte ---------- */
  function toucherCarte(t) {
    if (t.type === 'famille') { M.reagir('grande'); V.taire(); V.dire(etat.prenom ? phrase('bienvenuePrenom', { prenom: etat.prenom }) : phrase('bienvenue')); return; }
    if (t.type !== 'lieu') return;
    var el = etatsLieux()[t.id];
    if (el.etat === 'bientot') { V.taire(); V.dire(phrase('bientot')); return; }
    if (el.etat === 'prix') {
      if (etat.pieces < el.prix) { tropCher(el.prix); return; }
      occupe = true; V.taire();
      payer(el.prix, { x: t.x, y: t.y }, null).then(function () {
        etat.lieux[t.id] = true; sauver();
        M.lieux(etatsLieux()); M.etincelles(t.x, t.y);
        return dire(phrase('nouveauLieu', { lieu: NOMS_LIEUX[t.id] || '' }));
      }).then(function () { occupe = false; aller(t.id); }, function () { occupe = false; });
      return;
    }
    aller(t.id);
  }

  /* ---------- Toucher le port ou la plage ---------- */
  function toucherScene(t) {
    var cache = M.cachettes(ici), faits = faitsDuJour();
    if (t.type === 'lettre') { jouerCachette(t.id, t.objet); return; }
    if (t.type === 'perso') { M.reagir(t.id); V.taire(); V.dire(phrase('membre_' + t.id, { nom: nomMembre(t.id) })); return; }
    if (t.type !== 'objet') return;
    M.action(t.id, false);
    var c = cache[t.id];
    V.taire();
    if (!c) { V.dire(phrase('rien')); return; }
    if (!revelees[t.id] && !faits[c + '@' + t.id]) {
      revelees[t.id] = true;
      M.reveler(t.id);
      M.etincelles(t.x, t.y);
      var w = D.motPour(c, ici, t.id);
      V.dire(phrase(w.dans ? 'trouveeDans' : 'trouvee', { lettre: D.LETTRES[c].dit, mot: w.mot }));
    } else {
      M.reveler(t.id);
      V.dire(phrase('toucheLettre'));
    }
  }

  function erreurJeu(e) {
    if (e !== ABANDON) { console.error(e); toast('Petit pépin, on recommence.'); retourCarte(); }
  }
  function apresLettre(jeton) {
    enJeu = true;
    derniereActivite = Date.now();
    if (tempsFini()) return sieste(jeton);
    return null;
  }

  /* Une lettre cachée dans une scène : on la trace, puis l'objet fait son action et on gagne des pièces. */
  function jouerCachette(c, objet) {
    abandonner();
    var jeton = jetonActif, lieu = estScene(ici) ? ici : 'port';
    debutActivite();
    var w = D.motPour(c, lieu, objet), L = D.avecMot(c, w);
    var icone = M.vignette(objet);
    ici = 'lettre'; retourLieu = lieu;
    M.cacher();
    majBoutons();
    jouerLettre(c, jeton, { lettre: L, icone: icone, fete: function () { return feteCachette(c, objet, L, jeton); } })
      .then(function () { return apresLettre(jeton); })
      .catch(erreurJeu);
  }
  function feteCachette(c, objet, L, jeton) {
    montrerEcran(null);
    var lieu = estScene(retourLieu) ? retourLieu : 'port';
    ici = lieu;
    M.montrer(lieu, true);
    majBoutons();
    var faits = faitsDuJour(), cleF = c + '@' + objet, premiere = !faits[cleF];
    faits[cleF] = true; M.lettresFaites(faits);
    if (TRESORS[objet] && etat.objets.indexOf(objet) < 0) { etat.objets.push(objet); S.placerAcquis([objet]); }
    sauver();
    return attendre(260, jeton).then(function () {
      var pos = M.position('objet', objet) || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      M.etincelles(pos.x, pos.y);
      return Promise.all([M.action(objet, true), dire(L.phrases.fait || phrase('bravo'), jeton)])
        .then(function () { verifier(jeton); return gagnerPieces(premiere ? 3 : 1, pos, jeton); });
    }).then(function () {
      var cache = M.cachettes(lieu);
      var tous = Object.keys(cache).every(function (o) { return faits[cache[o] + '@' + o]; });
      if (tous && premiere) { M.feter(); return dire(phrase(FINS[lieu] || 'toutTrouve'), jeton); }
      return null;
    });
  }

  /* ---------- L'île aux trésors : on rejoue avec un trésor gagné ---------- */
  function pratiquer(c, nom) {
    abandonner();
    var jeton = jetonActif;
    debutActivite();
    var w = D.motPour(c, 'port', nom), L = D.avecMot(c, w);
    ici = 'lettre'; retourLieu = 'pinel';
    majBoutons();
    S.inviter(false);
    S.saluer(nom);
    dire(phrase('pratique', { objet: L.avecObjet }), jeton)
      .then(function () { return attendre(300, jeton); })
      .then(function () { return jouerLettre(c, jeton, { lettre: L, fete: function () { return fetePinel(c, nom, L, jeton); } }); })
      .then(function () { return apresLettre(jeton); })
      .catch(erreurJeu);
  }
  function fetePinel(c, nom, L, jeton) {
    montrerEcran(null);
    ici = 'pinel';
    majBoutons();
    S.reprendre();
    S.inviter(true);
    var faits = faitsDuJour(), k = c + '@pinel-' + nom, premiere = !faits[k];
    faits[k] = true; sauver();
    var pos = (window.ILE_DECOR && window.ILE_DECOR.position && window.ILE_DECOR.position(nom)) || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    S.saluer(nom);
    return dire(L.phrases.fait || phrase('bravo'), jeton).then(function () { return gagnerPieces(premiere ? 2 : 1, pos, jeton); });
  }

  /* ---------- La boutique de vêtements ---------- */
  function ouvrirBoutique() {
    ici = 'boutique';
    montrerEcran('ecran-boutique');
    majBoutons();
    GR.ouvrir('grande');
    V.taire(); V.dire(phrase('garde'));
  }
  function fermerBoutique() {
    ici = 'carte';
    montrerEcran(null);
    majBoutons();
    M.montrer('carte');
  }

  /* ---------- Un toucher dans le monde ---------- */
  function surToucher(e) {
    if (occupe || ecranVisible('ecran-parent')) return;
    if (ici !== 'carte' && ici !== 'pinel' && !estScene(ici)) return;
    var t = e.target;
    while (t && t !== document.body) { if (t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'SELECT') return; t = t.parentNode; }
    V.deverrouiller();
    var r = null;
    if (ici === 'pinel') { var nom = S.toucher(e.clientX, e.clientY); if (nom && TRESORS[nom]) r = nom; }
    else r = M.toucher(e.clientX, e.clientY);
    if (!r) {
      if (premierToucher && ici === 'carte') { premierToucher = false; V.dire(etat.prenom ? phrase('bienvenuePrenom', { prenom: etat.prenom }) : phrase('bienvenue')); }
      return;
    }
    premierToucher = false;
    debutActivite();
    if (tempsFini()) { abandonner(); sieste(jetonActif); return; }
    if (ici === 'carte') toucherCarte(r);
    else if (estScene(ici)) toucherScene(r);
    else pratiquer(TRESORS[r], r);
  }

  /* ---------- La pause naturelle ---------- */
  function sieste(jeton) {
    enJeu = false;
    etat.derniereDuree = tempsSeance;
    sauver();
    ici = 'sieste';
    $('btn-rejouer').classList.toggle('libre', rejouerLibre);
    $('btn-reecouter').classList.add('cache');
    montrerEcran('ecran-sieste');
    S.sieste(true);
    majBoutons();
    return dire(phrase('sieste'), jeton);
  }
  function rejouer() {
    V.deverrouiller();
    tempsSeance = 0;
    S.sieste(false);
    retourCarte();
  }

  /* ===================== Appui long ===================== */
  function appuiLong(el, ms, surFin, surProgres) {
    var t0 = 0, raf = 0;
    function tour() {
      var p = Math.min(1, (Date.now() - t0) / ms);
      if (surProgres) surProgres(p);
      if (p >= 1) { arreter(); surFin(); return; }
      raf = requestAnimationFrame(tour);
    }
    function demarrer(e) { if (e.preventDefault) e.preventDefault(); t0 = Date.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tour); }
    function arreter() { cancelAnimationFrame(raf); t0 = 0; if (surProgres) surProgres(0); }
    var deb = window.PointerEvent ? ['pointerdown'] : ['touchstart', 'mousedown'];
    var fin = window.PointerEvent ? ['pointerup', 'pointerleave', 'pointercancel'] : ['touchend', 'touchcancel', 'mouseup', 'mouseleave'];
    deb.forEach(function (n) { el.addEventListener(n, demarrer, { passive: false }); });
    fin.forEach(function (n) { el.addEventListener(n, function () { if (t0) arreter(); }); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ===================== Coin parent ===================== */
  function minutes(ms) { var m = Math.round(ms / 60000); return m < 1 ? 'moins d\'une minute' : m + ' min'; }

  function remplirParent() {
    $('champ-prenom').value = etat.prenom || '';
    $('champ-petite').value = etat.noms.petite || '';
    $('champ-chien').value = etat.noms.chien || '';
    $('btn-son').setAttribute('aria-pressed', etat.son ? 'true' : 'false');
    $('btn-son').textContent = etat.son ? 'Activé' : 'Coupé';
    $('choix-pause').value = String(etat.pause);
    $('choix-qualite').value = etat.qualite;
    var sel = $('choix-voix');
    sel.innerHTML = '';
    var auto = document.createElement('option'); auto.value = ''; auto.textContent = 'Automatique (français du Canada si possible)'; sel.appendChild(auto);
    V.voixFrancaises().forEach(function (v) {
      var o = document.createElement('option'); o.value = v.nom; o.textContent = v.nom + ' (' + v.langue + ')'; sel.appendChild(o);
    });
    sel.value = etat.voix || '';

    var lignes = D.ORDRE.map(function (c) {
      var l = etat.lettres[c];
      var etatTxt = l.vues === 0 ? 'Pas encore vue' : (l.acquise ? 'Acquise' : 'À revoir');
      var niv = ['', 'guidé', 'pointillé', 'sans modèle'][l.niveau] || '';
      return '<tr><td><b>' + c + '</b></td><td>' + etatTxt + '</td><td>' + (l.vues ? niv : '') + '</td><td>' + l.vues + '</td></tr>';
    }).join('');
    $('tableau-progres').innerHTML = '<table class="progres"><tr><th>Lettre</th><th>État</th><th>Tracé</th><th>Vue</th></tr>' + lignes + '</table>';

    var auj = etat.temps[jourLocal()] || 0, sem = 0, total = 0;
    var limite = new Date(); limite.setDate(limite.getDate() - 6);
    var limiteTxt = jourLocal(limite);
    Object.keys(etat.temps).forEach(function (j) { total += etat.temps[j]; if (j >= limiteTxt) sem += etat.temps[j]; });
    $('temps-jeu').innerHTML = 'Aujourd\'hui : ' + minutes(auj) + '<br>7 derniers jours : ' + minutes(sem) +
      '<br>Dernière séance : ' + minutes(etat.derniereDuree || 0) + '<br>Séances : ' + etat.seances +
      '<br>Pièces d\'or : ' + etat.pieces + '<br>Lettres trouvées aujourd\'hui : ' + Object.keys(faitsDuJour()).length;

    var horsLigne = !('serviceWorker' in navigator) ? 'non offert sur cet appareil ou dans cet aperçu' :
      (navigator.serviceWorker.controller ? 'prêt, le jeu fonctionne sans Internet' : 'pas encore prêt (ouvre le jeu une fois avec Internet, puis recharge)');
    $('infos-appareil').innerHTML = 'Affichage : ' + S.infos() + '<br>Voix : ' + V.voixActuelle() + '<br>Hors ligne : ' + horsLigne;
  }

  function ouvrirParent() {
    abandonner();
    enJeu = false;
    $('btn-reecouter').classList.add('cache');
    $('btn-menu').classList.add('cache');
    remplirParent();
    $('ecran-parent').classList.add('visible');
  }
  /* Fermer le coin parent ramène à la carte. « Reprendre le jeu » remet aussi le temps de jeu à zéro et enlève la pause. */
  function fermerParent(reprendre) {
    $('ecran-parent').classList.remove('visible');
    dessinerPrenom();
    if (reprendre || ici !== 'sieste') {
      if (reprendre) { tempsSeance = 0; S.sieste(false); }
      retourCarte();
    } else majBoutons();
  }

  /* ===================== Démarrage ===================== */
  function demarrer() {
    V.activer(etat.son);
    V.preferer(etat.voix);
    S.init($('scene'), {
      qualite: etat.qualite,
      surChangementMode: function (mode, raison) {
        if (raison === 'lent') toast('Affichage allégé pour garder le jeu fluide.');
      }
    });
    S.placerAcquis(etat.objets.slice());
    S.pause();
    $('scene').classList.add('cache-scene');

    /* Le monde libre : la carte de Saint-Martin est l'accueil. */
    M.init($('monde'), { tenue: tenueDe });
    M.lieux(etatsLieux());
    M.famille('port');
    M.lettresFaites(faitsDuJour());
    GR.init($('ecran-boutique'), {
      tenue: tenueDe,
      changer: function (qui, t) { etat.tenues[qui] = P.valider(qui, t); sauver(); },
      achats: function () { return etat.achats; },
      pieces: function () { return etat.pieces; },
      payer: function (n, vers) { var r = payer(n, vers, null); sauver(); return r; },
      tropCher: tropCher,
      dire: function (t) { V.deverrouiller(); V.taire(); V.dire(t); },
      nomMembre: nomMembre,
      bravo: function () { V.taire(); V.dire(phrase('beau')); }
    });
    dessinerPrenom();
    majBourse(etat.pieces);
    montrerEcran(null);
    M.montrer('carte');
    majBoutons();

    /* Un toucher court (pas un glissement). pointerup plutôt que click : Safari sur iPad
       n'envoie pas toujours click sur une zone qui n'est pas un bouton. */
    (function () {
      var x0 = 0, y0 = 0, actif = false, dernier = 0;
      function deb(x, y) { x0 = x; y0 = y; actif = true; }
      function fin(x, y, e) { if (!actif) return; actif = false; if (Date.now() - dernier < 450) return; dernier = Date.now(); if (Math.abs(x - x0) + Math.abs(y - y0) < 20) surToucher({ clientX: x, clientY: y, target: e.target }); }
      if (window.PointerEvent) {
        document.addEventListener('pointerdown', function (e) { deb(e.clientX, e.clientY); });
        document.addEventListener('pointerup', function (e) { fin(e.clientX, e.clientY, e); });
      } else {
        document.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; deb(t.clientX, t.clientY); });
        document.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; fin(t.clientX, t.clientY, e); });
        document.addEventListener('mousedown', function (e) { deb(e.clientX, e.clientY); });
        document.addEventListener('mouseup', function (e) { fin(e.clientX, e.clientY, e); });
      }
    })();
    $('btn-boutique').addEventListener('click', function (e) { e.preventDefault(); V.deverrouiller(); if (!occupe && ici === 'carte') ouvrirBoutique(); });
    $('btn-reecouter').addEventListener('click', function () { reecouter(); });
    $('btn-menu').addEventListener('click', function (e) { e.preventDefault(); V.deverrouiller(); if (!occupe) surX(); });
    var anneauRejouer = document.getElementById('anneau-rejouer');
    $('btn-rejouer').addEventListener('click', function (e) { e.preventDefault(); if (rejouerLibre) rejouer(); });
    appuiLong($('btn-rejouer'), 2000, function () { if (!rejouerLibre) rejouer(); }, function (p) {
      if (!rejouerLibre) anneauRejouer.setAttribute('stroke-dashoffset', String(289 * (1 - p)));
    });

    var anneau = document.getElementById('anneau-parent');
    appuiLong($('btn-parent'), 2000, ouvrirParent, function (p) { anneau.setAttribute('stroke-dashoffset', String(289 * (1 - p))); });
    $('btn-parent').addEventListener('click', function (e) { e.preventDefault(); });

    $('btn-fermer-parent').addEventListener('click', function () { fermerParent(false); });
    $('btn-continuer').addEventListener('click', function () { V.deverrouiller(); fermerParent(true); });
    function nomPropre(v) { return v.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ' -]/g, '').slice(0, 20); }
    $('champ-prenom').addEventListener('input', function () { etat.prenom = nomPropre(this.value); sauver(); });
    $('champ-petite').addEventListener('input', function () { etat.noms.petite = nomPropre(this.value); sauver(); });
    $('champ-chien').addEventListener('input', function () { etat.noms.chien = nomPropre(this.value); sauver(); });
    $('btn-son').addEventListener('click', function () {
      etat.son = !etat.son; V.activer(etat.son); sauver(); remplirParent();
    });
    $('choix-pause').addEventListener('change', function () { etat.pause = parseInt(this.value, 10) || 8; sauver(); });
    $('choix-qualite').addEventListener('change', function () {
      etat.qualite = this.value; sauver();
      if (etat.qualite !== '3d' && S.mode() === 'webgl') { S.forcerAllege(); remplirParent(); }
      else if (etat.qualite === '3d' && S.mode() !== 'webgl') { toast('L\'île en 3D s\'affichera au prochain lancement.'); }
    });
    $('choix-voix').addEventListener('change', function () { etat.voix = this.value; V.preferer(etat.voix); sauver(); remplirParent(); });
    $('btn-test-voix').addEventListener('click', function () { V.deverrouiller(); V.taire(); V.dire('Bonjour! Voici la lettre V. Elle fait vvvv. V, comme voilier.'); });

    var btnZero = $('btn-zero'), jauge = document.createElement('span');
    jauge.className = 'jauge'; btnZero.appendChild(jauge);
    appuiLong(btnZero, 2000, function () {
      var garder = { prenom: etat.prenom, son: etat.son, pause: etat.pause, qualite: etat.qualite, voix: etat.voix, noms: etat.noms };
      etat = etatDefaut();
      for (var k in garder) etat[k] = garder[k];
      sauver();
      debutSeance = 0;
      revelees = {}; M.oublier(); M.lettresFaites(faitsDuJour()); M.lieux(etatsLieux()); majBourse(etat.pieces);
      toast('Progression remise à zéro. Les récompenses disparaîtront au prochain lancement.');
      remplirParent();
      dessinerPrenom();
    }, function (p) { jauge.style.width = (p * 100) + '%'; });

    /* Hors ligne : seulement ce dossier (portée « ./ »). L'aperçu privé n'en a pas besoin. */
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      try {
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* aperçu : pas de hors-ligne */ });
      } catch (e) { /* rien */ }
    }
  }

  demarrer();
})();
