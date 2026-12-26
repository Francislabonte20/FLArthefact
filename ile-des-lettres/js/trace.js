/* L'île des lettres : vérification du tracé (aucune dépendance, testable).
   Toutes les distances sont dans la boîte de 0 à 100 de la lettre. */
(function (racine) {
  'use strict';

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1];
    return Math.sqrt(dx * dx + dy * dy);
  }

  function longueur(pts) {
    var L = 0;
    for (var i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
    return L;
  }

  /* Projette p sur la ligne brisée : distance au trait et position (abscisse) le long du trait. */
  function projeter(pts, p) {
    var meilleur = { d: Infinity, s: 0, pt: pts[0] };
    var cumul = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var vx = b[0] - a[0], vy = b[1] - a[1];
      var l2 = vx * vx + vy * vy;
      var t = l2 > 0 ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2 : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var q = [a[0] + t * vx, a[1] + t * vy];
      var d = dist(p, q);
      var seg = Math.sqrt(l2);
      if (d < meilleur.d) meilleur = { d: d, s: cumul + t * seg, pt: q };
      cumul += seg;
    }
    return meilleur;
  }

  /* Point situé à l'abscisse s le long du trait. */
  function pointA(pts, s) {
    var cumul = 0;
    for (var i = 1; i < pts.length; i++) {
      var seg = dist(pts[i - 1], pts[i]);
      if (cumul + seg >= s) {
        var t = seg > 0 ? (s - cumul) / seg : 0;
        return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])];
      }
      cumul += seg;
    }
    return pts[pts.length - 1].slice();
  }

  function reechantillonner(pts, n) {
    var L = longueur(pts);
    var res = [];
    if (L === 0) { for (var k = 0; k < n; k++) res.push(pts[0].slice()); return res; }
    for (var i = 0; i < n; i++) res.push(pointA(pts, (L * i) / (n - 1)));
    return res;
  }

  /* Tolérances selon le niveau d'aide (1 = chemin guidé, 2 = pointillé). Larges pour un doigt de 4 ans. */
  var TOL = {
    1: { depart: 14, chemin: 13, hors: 0.35, fin: 0.82, saut: 22 },
    2: { depart: 15, chemin: 15, hors: 0.35, fin: 0.82, saut: 22 },
    3: { debut: 24, fin: 24, moyenne: 13, couverture: 17, ratioCouv: 0.75 }
  };

  /* ===== Suivi d'un trait en direct (niveaux 1 et 2) ===== */
  function SuiviTrait(trait, niveau) {
    this.trait = trait;
    this.tol = TOL[niveau] || TOL[2];
    this.L = longueur(trait);
    this.reset();
  }
  SuiviTrait.prototype.reset = function () {
    this.actif = false;
    this.sMax = 0;
    this.n = 0;
    this.nHors = 0;
    this.points = [];
  };
  /* Renvoie 'ok' si le doigt part du bon endroit, sinon 'loin'. */
  SuiviTrait.prototype.debut = function (p) {
    this.reset();
    if (dist(p, this.trait[0]) > this.tol.depart) return 'loin';
    this.actif = true;
    this.points.push(p);
    return 'ok';
  };
  SuiviTrait.prototype.bouger = function (p) {
    if (!this.actif) return;
    this.points.push(p);
    var pr = projeter(this.trait, p);
    this.n++;
    if (pr.d > this.tol.chemin) { this.nHors++; return; }
    /* On n'avance que de proche en proche : un bond vers l'avant ne compte pas, revenir en arrière non plus. */
    if (pr.s > this.sMax && pr.s - this.sMax <= this.tol.saut) this.sMax = pr.s;
  };
  SuiviTrait.prototype.progression = function () {
    return this.L > 0 ? this.sMax / this.L : 0;
  };
  /* Bilan au lever du doigt : 'ok', 'court' (pas fini) ou 'hors' (trop à côté). */
  SuiviTrait.prototype.fin = function () {
    if (!this.actif) return 'loin';
    this.actif = false;
    var ratioHors = this.n > 0 ? this.nHors / this.n : 1;
    if (ratioHors > this.tol.hors) return 'hors';
    if (this.progression() < this.tol.fin) return 'court';
    return 'ok';
  };

  /* ===== Tracé libre (niveau 3) : on compare la forme, le départ, le sens et l'ordre ===== */
  function boite(listeTraits) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    listeTraits.forEach(function (t) {
      t.forEach(function (p) {
        if (p[0] < x0) x0 = p[0];
        if (p[1] < y0) y0 = p[1];
        if (p[0] > x1) x1 = p[0];
        if (p[1] > y1) y1 = p[1];
      });
    });
    return { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  /* Ramène le dessin de l'enfant à la taille et à la place du modèle. */
  function normaliser(traitsEnfant, modele) {
    var be = boite(traitsEnfant), bm = boite(modele);
    var ech;
    if (bm.w < 5) ech = bm.h / Math.max(be.h, 1e-6);           /* lettre étroite (I) : on se fie à la hauteur */
    else ech = Math.min(bm.h / Math.max(be.h, 1e-6), bm.w / Math.max(be.w, 1e-6));
    if (!isFinite(ech)) ech = 1;
    return traitsEnfant.map(function (t) {
      return t.map(function (p) {
        return [bm.cx + (p[0] - be.cx) * ech, bm.cy + (p[1] - be.cy) * ech];
      });
    });
  }

  function comparerModele(traitsEnfant, modele) {
    var T = TOL[3];
    if (traitsEnfant.length !== modele.length) return { ok: false, raison: 'nombre' };
    var norm = normaliser(traitsEnfant, modele), total = 0;
    for (var i = 0; i < modele.length; i++) {
      var m = modele[i], e = norm[i];
      if (e.length < 2) return { ok: false, raison: 'court', trait: i };
      if (dist(e[0], m[0]) > T.debut) return { ok: false, raison: 'depart', trait: i };
      if (dist(e[e.length - 1], m[m.length - 1]) > T.fin) return { ok: false, raison: 'fin', trait: i };
      var echE = reechantillonner(e, 24);
      var somme = 0, sPrec = -Infinity, reculs = 0;
      var Lm = longueur(m);
      for (var k = 0; k < echE.length; k++) {
        var pr = projeter(m, echE[k]);
        somme += pr.d;
        if (pr.s < sPrec - Lm * 0.12) reculs++;
        if (pr.s > sPrec) sPrec = pr.s;
      }
      if (somme / echE.length > T.moyenne) return { ok: false, raison: 'forme', trait: i };
      total += somme / echE.length;
      if (reculs > 2) return { ok: false, raison: 'sens', trait: i };
      var echM = reechantillonner(m, 20), couverts = 0;
      for (var j = 0; j < echM.length; j++) if (projeter(e, echM[j]).d <= T.couverture) couverts++;
      if (couverts / echM.length < T.ratioCouv) return { ok: false, raison: 'forme', trait: i };
    }
    return { ok: true, score: total / modele.length };
  }

  /* hauteurMin : le dessin doit occuper au moins ce pourcentage de la hauteur de la zone. */
  function verifierLibre(traitsEnfant, lettre, hauteurMin) {
    var propres = traitsEnfant.filter(function (t) { return t.length >= 2 && longueur(t) >= 4; });
    if (!propres.length) return { ok: false, raison: 'vide' };
    var b = boite(propres);
    if (b.h < (hauteurMin || 25)) return { ok: false, raison: 'petit' };
    var modeles = [lettre.traits].concat(lettre.variantes || []);
    var dernier = null, meilleur = null;
    for (var i = 0; i < modeles.length; i++) {
      var r = comparerModele(propres, modeles[i]);
      if (r.ok && (!meilleur || r.score < meilleur.score)) meilleur = { ok: true, variante: i, score: r.score };
      if (!r.ok && (!dernier || (modeles[i].length === propres.length))) dernier = r;
    }
    if (!meilleur) return dernier;
    /* Une lettre voisine (ex. un V pour un U) ressemble beaucoup plus au dessin : on ne valide pas. */
    var rivales = lettre.rivales || [];
    for (var j = 0; j < rivales.length; j++) {
      var rr = comparerModele(propres, rivales[j]);
      if (rr.ok && rr.score < meilleur.score * 0.7) return { ok: false, raison: 'autre' };
    }
    return meilleur;
  }

  var API = {
    dist: dist, longueur: longueur, projeter: projeter, pointA: pointA,
    reechantillonner: reechantillonner, SuiviTrait: SuiviTrait,
    verifierLibre: verifierLibre, TOL: TOL
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else racine.ILE_TRACE = API;
})(this);
