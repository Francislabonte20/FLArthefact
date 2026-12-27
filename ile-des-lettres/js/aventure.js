/* L'île des lettres : le monde libre. La vraie carte de Saint-Martin, la famille qui s'y promène,
   et les lieux à explorer (le port de Marigot, la Baie Orientale, un restaurant de Grand-Case, le carnaval, l'hôtel de la Baie Longue, la mangrove, le grand lagon et le sommet du pic Paradis). Canvas 2D, parties fixes en cache.
   Le jeu (jeu.js) décide quoi faire d'un toucher ; ce fichier dessine et anime. */
(function () {
  'use strict';

  var P = window.ILE_PERSO, GEO = window.ILE_GEO;
  var cv, ctx, W = 0, H = 0, dpr = 1, conteneur, opts = {};
  var mode = 'cache', visible = false, raf = 0, dernier = 0, temps = 0;
  var caches = {}, C = {}, cibles = [];
  var famille = { lieu: 'port', x: 0, y: 0, de: null, vers: null, t0: 0, duree: 0 };
  var zoom = null, effets = [], reactions = {}, anims = {};
  var etatLieux = {}, lettresFaites = {}, revelees = {}, cachePort = null;
  var SCENES_M = { port: 1, plage: 1, restaurant: 1, carnaval: 1, hotel: 1, mangrove: 1, lagon: 1, sommet: 1 };   /* les lieux à lettres cachées */
  var PW = 0, pan = { x: 0, max: 0, glisse: false, de: null, x0: 0, anim: null };   /* au port, sur un téléphone en hauteur, on glisse le décor */

  /* Les lieux de l'île. Coordonnées tirées de la carte (vrais endroits). */
  var LIEUX = [
    { id: 'port', geo: 'port', icone: 'ancre', couleur: '#1f6fb5' },
    { id: 'pinel', geo: 'recif', icone: 'tresor', couleur: '#e39b2b', etiquette: 'droite' },
    { id: 'plage', geo: 'plage', icone: 'parasol', couleur: '#f07a5a' },
    { id: 'lagon', geo: null, icone: 'poisson', couleur: '#18a7b8' },
    { id: 'restaurant', geo: 'restaurant', icone: 'assiette', couleur: '#d4513f' },
    { id: 'hotel', geo: 'hotel', icone: 'hotel', couleur: '#7d5bb0' },
    { id: 'mangrove', geo: 'mangrove', icone: 'arbre', couleur: '#3f8f44' },
    { id: 'carnaval', geo: 'carnaval', icone: 'masque', couleur: '#d94c8c' },
    { id: 'sommet', geo: 'sommet', icone: 'montagne', couleur: '#6b7a3a' }
  ];

  /* ---------- Outils ---------- */
  function hasard(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function adoucir(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function ovale(x, cx, cy, rx, ry, a) {
    x.beginPath();
    if (x.ellipse) x.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), a || 0, 0, Math.PI * 2);
    else { x.save(); x.translate(cx, cy); x.rotate(a || 0); x.scale(Math.abs(rx) || 0.01, Math.abs(ry) || 0.01); x.arc(0, 0, 1, 0, Math.PI * 2); x.restore(); }
  }
  function rr(x, x0, y0, w, h, r) {
    x.beginPath(); x.moveTo(x0 + r, y0); x.lineTo(x0 + w - r, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    x.lineTo(x0 + w, y0 + h - r); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); x.lineTo(x0 + r, y0 + h);
    x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); x.lineTo(x0, y0 + r); x.quadraticCurveTo(x0, y0, x0 + r, y0); x.closePath();
  }
  function toile(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, x: x };
  }
  function graine(n) { var s = n; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function tenue(qui) { return opts.tenue ? opts.tenue(qui) : P.tenueDepart(qui); }

  /* ===================== La carte ===================== */
  function geometrie() {
    var portrait = H > W;
    var marge = portrait ? 0.06 : 0.08;
    var s = Math.min(W * (1 - 2 * marge), (H - 150) / (GEO.rapport + 0.08));
    C.s = s; C.ox = (W - s) / 2; C.oy = Math.max(80, (H - s * GEO.rapport) / 2 + 10);
    C.r = Math.max(24, Math.min(40, s * 0.048));
  }
  function versEcran(p) { return [C.ox + p[0] * C.s, C.oy + p[1] * C.s]; }
  function positionLieu(l) {
    if (l.id === 'lagon') { var c = centreLagon(); return [c[0], c[1]]; }
    return versEcran(GEO.lieux[l.geo]);
  }
  function centreLagon() {
    var sx = 0, sy = 0; GEO.lagon.forEach(function (p) { sx += p[0]; sy += p[1]; });
    return versEcran([sx / GEO.lagon.length, sy / GEO.lagon.length]);
  }
  function chemin(x, anneaux) {
    x.beginPath();
    anneaux.forEach(function (r) {
      r.forEach(function (p, i) { var e = versEcran(p); if (i) x.lineTo(e[0], e[1]); else x.moveTo(e[0], e[1]); });
      x.closePath();
    });
  }
  function tousAnneaux() { return GEO.terre.concat(GEO.ilots).concat([GEO.pinel]); }

  function construireCarte() {
    var t = toile(W, H), x = t.x, s = C.s, i, rnd = graine(7);
    /* mer : du large au bleu clair près de l'île */
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d6fa5'); g.addColorStop(1, '#155a8c');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var cx = C.ox + s * 0.5, cy = C.oy + s * GEO.rapport * 0.5;
    var gr = x.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.9);
    gr.addColorStop(0, 'rgba(60,190,215,0.55)'); gr.addColorStop(1, 'rgba(60,190,215,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* petites vagues */
    x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 1.2;
    for (i = 0; i < 160; i++) { var wx = rnd() * W, wy = rnd() * H, wl = 6 + rnd() * 10; x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + wl / 2, wy - 3, wx + wl, wy); x.stroke(); }
    /* hauts-fonds turquoise autour des côtes */
    x.lineJoin = 'round'; x.lineCap = 'round';
    var an = tousAnneaux();
    [[0.075, 'rgba(110,220,225,0.22)'], [0.045, 'rgba(120,228,222,0.35)'], [0.022, 'rgba(150,238,222,0.55)'], [0.010, 'rgba(190,245,225,0.8)']].forEach(function (c) {
      chemin(x, an); x.strokeStyle = c[1]; x.lineWidth = s * c[0]; x.stroke();
    });
    /* récifs (petits points clairs au large de la côte est) */
    x.fillStyle = 'rgba(200,250,235,0.35)';
    for (i = 0; i < 60; i++) { var rp = versEcran([0.78 + rnd() * 0.2, 0.08 + rnd() * 0.4]); ovale(x, rp[0], rp[1], 1.5 + rnd() * 2, 1 + rnd()); x.fill(); }
    /* ombre portée de la terre puis sable */
    x.save(); x.translate(s * 0.004, s * 0.007); chemin(x, an); x.fillStyle = 'rgba(10,60,80,0.35)'; x.fill(); x.restore();
    chemin(x, an); x.strokeStyle = '#f1dca6'; x.lineWidth = s * 0.011; x.stroke();
    /* terre : dégradé, collines et forêt */
    var gt = x.createLinearGradient(0, C.oy, 0, C.oy + s * GEO.rapport);
    gt.addColorStop(0, '#79b85a'); gt.addColorStop(1, '#5d9c47');
    chemin(x, an); x.fillStyle = gt; x.fill();
    x.strokeStyle = '#6fae52'; x.lineWidth = 1; x.stroke();   /* cache la couture entre les deux côtés */
    x.save(); chemin(x, an); x.clip();
    function colline(p, r, fonce) {
      var e = versEcran(p), gc = x.createRadialGradient(e[0] - r * 0.25, e[1] - r * 0.3, r * 0.05, e[0], e[1], r);
      gc.addColorStop(0, fonce ? 'rgba(130,120,70,0.55)' : 'rgba(170,215,120,0.5)');
      gc.addColorStop(0.35, 'rgba(60,120,50,0.45)'); gc.addColorStop(1, 'rgba(40,100,40,0)');
      x.fillStyle = gc; x.fillRect(e[0] - r, e[1] - r, r * 2, r * 2);
    }
    colline(GEO.lieux.sommet, s * 0.16, true);               /* Pic Paradis, le plus haut sommet */
    colline([0.52, 0.22], s * 0.1); colline([0.42, 0.38], s * 0.09); colline([0.6, 0.47], s * 0.11, true);
    colline([0.72, 0.52], s * 0.08); colline([0.33, 0.48], s * 0.06); colline([0.68, 0.33], s * 0.07);
    /* lumière du soleil en haut à gauche, ombre en bas à droite */
    var gl = x.createLinearGradient(C.ox, C.oy, C.ox + s, C.oy + s * GEO.rapport);
    gl.addColorStop(0, 'rgba(255,250,210,0.18)'); gl.addColorStop(1, 'rgba(0,40,30,0.18)');
    x.fillStyle = gl; x.fillRect(0, 0, W, H);
    x.restore();
    /* arbres (petites touffes) */
    for (i = 0; i < 900; i++) {
      var tp = [rnd(), rnd() * GEO.rapport], te = versEcran(tp);
      chemin(x, GEO.terre);
      if (!x.isPointInPath(te[0] * dpr, te[1] * dpr)) continue;
      var tr = s * (0.004 + rnd() * 0.004);
      x.fillStyle = 'rgba(35,90,40,0.55)'; ovale(x, te[0] + tr * 0.3, te[1] + tr * 0.4, tr, tr * 0.8); x.fill();
      x.fillStyle = rnd() < 0.5 ? '#4f9a43' : '#5aa84a'; ovale(x, te[0], te[1], tr, tr * 0.85); x.fill();
    }
    /* lagon de Simpson Bay (le plus grand plan d'eau fermé des Caraïbes) */
    chemin(x, [GEO.lagon]); x.strokeStyle = '#f1dca6'; x.lineWidth = s * 0.008; x.stroke();
    var lc = centreLagon(), gla = x.createRadialGradient(lc[0], lc[1], 2, lc[0], lc[1], s * 0.12);
    gla.addColorStop(0, '#8fe8e0'); gla.addColorStop(1, '#3fbfd0');
    chemin(x, [GEO.lagon]); x.fillStyle = gla; x.fill();
    /* piste de l'aéroport */
    var a1 = versEcran([0.19, 0.468]), a2 = versEcran([0.30, 0.478]);
    x.save(); x.translate(a1[0], a1[1]); x.rotate(Math.atan2(a2[1] - a1[1], a2[0] - a1[0]));
    var al = Math.sqrt(Math.pow(a2[0] - a1[0], 2) + Math.pow(a2[1] - a1[1], 2));
    x.fillStyle = '#6d7175'; rr(x, 0, -s * 0.006, al, s * 0.012, 2); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 1; if (x.setLineDash) x.setLineDash([4, 4]);
    x.beginPath(); x.moveTo(4, 0); x.lineTo(al - 4, 0); x.stroke(); if (x.setLineDash) x.setLineDash([]);
    x.restore();
    /* villages : petites maisons colorées */
    function village(p, n, rayon) {
      var e = versEcran(p), couleurs = ['#f6e7c8', '#f39c34', '#f07aa8', '#7fd1d8', '#f6cf3f', '#ffffff'];
      for (var k = 0; k < n; k++) {
        var hx = e[0] + (rnd() - 0.5) * s * rayon, hy = e[1] + (rnd() - 0.5) * s * rayon * 0.6, hw = s * 0.008;
        chemin(x, GEO.terre); if (!x.isPointInPath(hx * dpr, hy * dpr)) continue;
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(hx + 1, hy + 1, hw, hw * 0.8);
        x.fillStyle = couleurs[k % couleurs.length]; x.fillRect(hx, hy, hw, hw * 0.8);
        x.fillStyle = '#c4523c'; x.fillRect(hx, hy, hw, hw * 0.3);
      }
    }
    village([0.37, 0.33], 26, 0.07); village([0.55, 0.15], 18, 0.06); village([0.56, 0.585], 30, 0.09);
    village([0.73, 0.23], 12, 0.05); village([0.25, 0.47], 14, 0.06); village([0.68, 0.43], 8, 0.04);
    /* rose des vents */
    var rx = C.ox + s * 0.07, ry = C.oy + s * GEO.rapport * 0.9, rv = Math.max(14, s * 0.035);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    [0, 1, 2, 3].forEach(function (q) {
      x.save(); x.translate(rx, ry); x.rotate(q * Math.PI / 2);
      x.beginPath(); x.moveTo(0, -rv); x.lineTo(rv * 0.22, 0); x.lineTo(-rv * 0.22, 0); x.closePath();
      x.fillStyle = q === 0 ? '#ff6b6b' : 'rgba(255,255,255,0.85)'; x.fill(); x.restore();
    });
    x.fillStyle = '#ffffff'; ovale(x, rx, ry, rv * 0.15, rv * 0.15); x.fill();
    caches.carte = t.c;
  }

  /* Icônes des lieux */
  function icone(x, nom, cx, cy, r, couleur) {
    x.save(); x.translate(cx, cy); x.scale(r / 30, r / 30);
    x.lineCap = 'round'; x.lineJoin = 'round';
    if (nom === 'ancre') {
      x.strokeStyle = couleur; x.lineWidth = 4.5;
      x.beginPath(); x.arc(0, -13, 4, 0, Math.PI * 2); x.moveTo(0, -9); x.lineTo(0, 15); x.moveTo(-8, -3); x.lineTo(8, -3);
      x.moveTo(-14, 5); x.quadraticCurveTo(-12, 15, 0, 15); x.quadraticCurveTo(12, 15, 14, 5); x.stroke();
    } else if (nom === 'tresor') {
      x.fillStyle = '#9b5b2a'; rr(x, -16, -4, 32, 18, 3); x.fill();
      x.fillStyle = '#b8743a'; x.beginPath(); x.moveTo(-16, -4); x.quadraticCurveTo(0, -20, 16, -4); x.closePath(); x.fill();
      x.fillStyle = '#f6cf3f'; x.fillRect(-16, -2, 32, 3); x.fillRect(-3, -6, 6, 9);
      x.fillStyle = '#ffe680'; ovale(x, -8, -10, 3, 3); x.fill(); ovale(x, 6, -11, 3, 3); x.fill();
    } else if (nom === 'parasol') {
      x.strokeStyle = '#7a5530'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -8); x.lineTo(4, 16); x.stroke();
      x.fillStyle = couleur; x.beginPath(); x.moveTo(-17, -4); x.quadraticCurveTo(0, -24, 17, -4); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-6, -3); x.quadraticCurveTo(0, -22, 6, -3); x.closePath(); x.fill();
      x.fillStyle = '#f1dca6'; ovale(x, 0, 16, 16, 4); x.fill();
    } else if (nom === 'poisson') {
      x.fillStyle = couleur; ovale(x, -2, 0, 13, 8); x.fill();
      x.beginPath(); x.moveTo(9, 0); x.lineTo(18, -8); x.lineTo(18, 8); x.closePath(); x.fill();
      x.fillStyle = '#fff'; ovale(x, -8, -2, 2.6, 2.6); x.fill(); x.fillStyle = '#111'; ovale(x, -8, -2, 1.3, 1.3); x.fill();
      x.strokeStyle = '#ffd34d'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-1, -7); x.lineTo(-1, 7); x.stroke();
    } else if (nom === 'assiette') {
      x.fillStyle = '#ffffff'; ovale(x, 0, 2, 15, 15); x.fill(); x.strokeStyle = '#d7dde2'; x.lineWidth = 2; ovale(x, 0, 2, 10, 10); x.stroke();
      x.fillStyle = '#f39c34'; ovale(x, -3, 0, 5, 4); x.fill(); x.fillStyle = '#3fa34d'; ovale(x, 4, 4, 4, 3); x.fill();
      x.strokeStyle = '#9aa3ab'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-20, -10); x.lineTo(-20, 14); x.moveTo(20, -10); x.lineTo(20, 14); x.stroke();
    } else if (nom === 'hotel') {
      x.fillStyle = '#ffffff'; rr(x, -12, -16, 24, 32, 2); x.fill();
      x.fillStyle = couleur; for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) x.fillRect(-8 + j * 10, -12 + i * 9, 6, 5);
      x.fillStyle = '#3fa34d'; ovale(x, 15, 10, 5, 7); x.fill();
    } else if (nom === 'arbre') {
      x.strokeStyle = '#6b4a2b'; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(0, 2); x.lineTo(-8, 14); x.moveTo(0, 2); x.lineTo(0, 15); x.moveTo(0, 2); x.lineTo(8, 14); x.stroke();
      x.fillStyle = couleur; ovale(x, 0, -6, 15, 10); x.fill(); x.fillStyle = '#5bb35e'; ovale(x, -5, -9, 7, 5); x.fill();
      x.fillStyle = '#5fc6d6'; rr(x, -16, 12, 32, 5, 2); x.fill();
    } else if (nom === 'masque') {
      x.fillStyle = couleur; x.beginPath(); x.moveTo(-17, -6); x.quadraticCurveTo(0, -14, 17, -6); x.quadraticCurveTo(14, 10, 0, 6); x.quadraticCurveTo(-14, 10, -17, -6); x.fill();
      x.fillStyle = '#fff'; ovale(x, -7, -3, 4, 3); x.fill(); ovale(x, 7, -3, 4, 3); x.fill();
      x.fillStyle = '#f6cf3f'; x.beginPath(); x.moveTo(-10, -11); x.lineTo(-14, -22); x.lineTo(-4, -12); x.fill(); x.fillStyle = '#3fb4c9'; x.beginPath(); x.moveTo(10, -11); x.lineTo(14, -22); x.lineTo(4, -12); x.fill();
    } else if (nom === 'montagne') {
      x.fillStyle = '#5d8f46'; x.beginPath(); x.moveTo(-18, 14); x.lineTo(-2, -14); x.lineTo(18, 14); x.closePath(); x.fill();
      x.fillStyle = '#8bbf62'; x.beginPath(); x.moveTo(-2, -14); x.lineTo(4, -2); x.lineTo(-1, -4); x.lineTo(-6, 0); x.closePath(); x.fill();
      x.strokeStyle = '#7a5530'; x.lineWidth = 2; x.beginPath(); x.moveTo(-2, -14); x.lineTo(-2, -24); x.stroke();
      x.fillStyle = '#ff6b6b'; x.beginPath(); x.moveTo(-2, -24); x.lineTo(8, -21); x.lineTo(-2, -18); x.fill();
    }
    x.restore();
  }
  function piece(x, cx, cy, r) {
    var g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#fff3a6'); g.addColorStop(0.6, '#f6c83a'); g.addColorStop(1, '#c98f12');
    x.fillStyle = g; ovale(x, cx, cy, r, r); x.fill();
    x.strokeStyle = 'rgba(160,100,10,0.6)'; x.lineWidth = Math.max(1, r * 0.12); ovale(x, cx, cy, r * 0.68, r * 0.68); x.stroke();
  }

  function dessinerPin(x, l, p, t) {
    var e = etatLieux[l.id] || { etat: 'bientot' }, r = C.r, ouvert = e.etat === 'ouvert';
    var puls = ouvert ? 1 + Math.sin(t * 3 + p[0]) * 0.04 : 1;
    /* tige et ombre */
    x.fillStyle = 'rgba(0,0,0,0.25)'; ovale(x, p[0] + 3, p[1] + r * 0.15 + 4, r * 0.55, r * 0.18); x.fill();
    x.save(); x.translate(p[0], p[1] - r * 0.9); x.scale(puls, puls);
    if (e.etat === 'bientot') x.globalAlpha = 0.72;
    x.fillStyle = ouvert ? l.couleur : '#8d99a3';
    x.beginPath(); x.moveTo(-r * 0.45, r * 0.7); x.lineTo(0, r * 1.05); x.lineTo(r * 0.45, r * 0.7); x.closePath(); x.fill();
    ovale(x, 0, 0, r, r); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, 0, 0, r * 0.82, r * 0.82); x.fill();
    if (!ouvert) { x.globalAlpha *= 0.55; }
    icone(x, l.icone, 0, 0, r * 0.75, l.couleur);
    x.globalAlpha = 1;
    if (e.etat === 'prix') {
      /* cadenas */
      x.fillStyle = '#5a6670'; rr(x, r * 0.25, r * 0.15, r * 0.6, r * 0.5, r * 0.1); x.fill();
      x.strokeStyle = '#5a6670'; x.lineWidth = r * 0.1; x.beginPath(); x.arc(r * 0.55, r * 0.15, r * 0.18, Math.PI, 0); x.stroke();
    }
    if (e.etat === 'bientot') {
      /* petit cône de chantier : pas encore prêt */
      x.globalAlpha = 1;
      x.fillStyle = '#f39c34'; x.beginPath(); x.moveTo(r * 0.35, r * 0.75); x.lineTo(r * 0.62, r * 0.05); x.lineTo(r * 0.9, r * 0.75); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; x.fillRect(r * 0.47, r * 0.38, r * 0.3, r * 0.1);
    }
    x.restore();
    if (e.etat === 'prix') {
      /* prix : le chiffre et autant de pièces */
      var n = e.prix, pr = Math.max(7, r * 0.22);
      x.font = 'bold ' + Math.round(pr * 2.2) + 'px "Avenir Next", Arial, sans-serif';
      var dx0 = pr * 0.6 + Math.max(r * 0.3, x.measureText(String(n)).width) + pr * 0.9, lw = pr * 2.2 * Math.min(n, 5) + dx0;
      var bx = p[0] - lw / 2, by = p[1] + r * 0.35;
      if (l.etiquette === 'droite') { bx = Math.min(p[0] + r * 0.95, W - lw - 4); by = p[1] - r * 1.25; }   /* sinon elle cacherait la plage */
      x.fillStyle = 'rgba(255,255,255,0.92)'; rr(x, bx, by, lw, pr * 2.6 + (n > 5 ? pr * 2.2 : 0), pr * 1.2); x.fill();
      x.fillStyle = '#1d2b3a'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(String(n), bx + pr * 0.6, by + pr * 1.35);
      for (var i = 0; i < n; i++) piece(x, bx + dx0 + (i % 5) * pr * 2.2 + pr * 0.2, by + pr * 1.3 + Math.floor(i / 5) * pr * 2.2, pr * 0.85);
    }
    cibles.push({ type: 'lieu', id: l.id, x: p[0], y: p[1] - r * 0.8, r: r * 1.3 });
  }

  /* Bateaux et avion qui bougent sur la carte */
  var bateauxCarte = [], avion = { t: -1 }, eclatsCarte = [];
  function preparerAnimCarte() {
    bateauxCarte = [
      { a: 0, v: 0.05, cx: 0.5, cy: -0.02, rx: 0.45, ry: 0.05, voile: true },
      { a: 2, v: -0.035, cx: 0.62, cy: 0.78, rx: 0.35, ry: 0.06, voile: false },
      { a: 4, v: 0.04, cx: 0.2, cy: 0.62, rx: 0.15, ry: 0.06, voile: true }
    ];
    eclatsCarte = [];
    var rnd = graine(3);
    for (var i = 0; i < 40; i++) eclatsCarte.push({ x: rnd() * W, y: rnd() * H, p: rnd() * 6 });
  }
  function dessinerBateauCarte(x, b, dt) {
    b.a += b.v * dt;
    var p = versEcran([b.cx + Math.cos(b.a) * b.rx, b.cy + Math.sin(b.a) * b.ry]), dir = -Math.sin(b.a) * b.v > 0 ? 1 : -1, k = C.s * 0.012;
    x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p[0] - dir * k * 1.2, p[1] + k * 0.4); x.lineTo(p[0] - dir * k * 3, p[1] + k * 0.5); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(p[0] - k, p[1]); x.lineTo(p[0] + k, p[1]); x.lineTo(p[0] + k * 0.7, p[1] + k * 0.5); x.lineTo(p[0] - k * 0.7, p[1] + k * 0.5); x.closePath(); x.fill();
    if (b.voile) { x.fillStyle = '#f4f1ea'; x.beginPath(); x.moveTo(p[0], p[1] - k * 1.8); x.lineTo(p[0], p[1]); x.lineTo(p[0] + dir * k, p[1]); x.closePath(); x.fill(); }
    else { x.fillStyle = '#2f5fa8'; x.fillRect(p[0] - k * 0.4, p[1] - k * 0.5, k * 0.8, k * 0.5); }
  }
  function dessinerAvion(x, dt) {
    if (avion.t < 0) { if (Math.random() < dt * 0.06) avion.t = 0; return; }
    avion.t += dt / 6;
    if (avion.t > 1) { avion.t = -1; return; }
    /* atterrit sur la piste en venant de l'ouest, au-dessus de la mer */
    var d = versEcran([-0.15, 0.40]), f = versEcran([0.24, 0.473]);
    var k = adoucir(Math.min(1, avion.t * 1.15)), px = lerp(d[0], f[0], k), py = lerp(d[1], f[1], k), e = C.s * 0.02 * (1.4 - k * 0.4);
    x.fillStyle = 'rgba(0,0,0,0.15)'; ovale(x, px + e * (1 - k) * 2, py + e * (1 - k) * 2.5 + e * 0.3, e, e * 0.25); x.fill();
    x.save(); x.translate(px, py); x.rotate(0.18);
    x.fillStyle = '#ffffff'; rr(x, -e, -e * 0.16, e * 2, e * 0.32, e * 0.16); x.fill();
    x.beginPath(); x.moveTo(-e * 0.1, 0); x.lineTo(-e * 0.45, -e * 0.85); x.lineTo(-e * 0.2, -e * 0.85); x.lineTo(e * 0.35, 0); x.lineTo(-e * 0.2, e * 0.85); x.lineTo(-e * 0.45, e * 0.85); x.closePath(); x.fill();
    x.fillStyle = '#1fb5c9'; x.beginPath(); x.moveTo(-e * 0.8, 0); x.lineTo(-e * 1.05, -e * 0.4); x.lineTo(-e * 0.9, 0); x.fill();
    x.restore();
  }

  function groupeFamille(x, px, py, h, t, marche) {
    var ph = marche ? t * 9 : 0, b = function (k) { return marche ? Math.abs(Math.sin(ph + k)) * h * 0.04 : 0; };
    var sw = function (k) { return marche ? Math.sin(ph + k) : 0; };
    P.dessiner(x, 'papa', px - h * 0.42, py - b(0), h, tenue('papa'), { pas: sw(0) });
    P.dessiner(x, 'maman', px - h * 0.2, py - b(1), h, tenue('maman'), { pas: sw(1) });
    P.dessiner(x, 'petite', px + h * 0.02, py - b(2), h, tenue('petite'), { pas: sw(2) });
    P.dessiner(x, 'grande', px + h * 0.2, py - b(3), h, tenue('grande'), { pas: sw(3), bras: marche ? 0 : 0.3 });
    P.dessiner(x, 'chien', px + h * 0.5, py - b(4) * 1.5, h, tenue('chien'), { pas: sw(4), queue: t * 12 });
  }

  function dessinerCarte(dt) {
    cibles = [];
    ctx.drawImage(caches.carte, 0, 0, W, H);
    var i;
    /* scintillements */
    for (i = 0; i < eclatsCarte.length; i++) {
      var e = eclatsCarte[i], a = Math.max(0, Math.sin(temps * 1.6 + e.p));
      if (a < 0.6) continue;
      ctx.fillStyle = 'rgba(255,255,255,' + ((a - 0.6) * 1.5) + ')'; ctx.fillRect(e.x, e.y, 3, 1.2);
    }
    bateauxCarte.forEach(function (b) { dessinerBateauCarte(ctx, b, dt); });
    dessinerAvion(ctx, dt);
    /* les lieux à acheter en dernier : leur prix reste lisible par-dessus les autres */
    LIEUX.forEach(function (l) { if ((etatLieux[l.id] || {}).etat !== 'prix') dessinerPin(ctx, l, positionLieu(l), temps); });
    LIEUX.forEach(function (l) { if ((etatLieux[l.id] || {}).etat === 'prix') dessinerPin(ctx, l, positionLieu(l), temps); });
    /* la famille */
    var h = C.r * 2.2, fx, fy, marche = false;
    if (famille.vers) {
      var k = Math.min(1, (Date.now() - famille.t0) / famille.duree), kk = adoucir(k);
      fx = lerp(famille.de[0], famille.vers[0], kk); fy = lerp(famille.de[1], famille.vers[1], kk); marche = k < 1;
      /* traces de pas en pointillé */
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; if (ctx.setLineDash) ctx.setLineDash([2, 8]);
      ctx.beginPath(); ctx.moveTo(famille.de[0], famille.de[1]); ctx.lineTo(fx, fy); ctx.stroke(); if (ctx.setLineDash) ctx.setLineDash([]);
    } else { var pl = positionLieu(lieuParId(famille.lieu)); fx = pl[0] + C.r * 1.4; fy = pl[1] + C.r * 0.15; }
    groupeFamille(ctx, fx, fy, h, temps, marche);
    cibles.push({ type: 'famille', id: 'famille', x: fx, y: fy - h * 0.3, r: h * 0.55 });
  }
  function lieuParId(id) { for (var i = 0; i < LIEUX.length; i++) if (LIEUX[i].id === id) return LIEUX[i]; return LIEUX[0]; }

  /* ===================== Le port de Marigot ===================== */
  /* Vue de côté : collines et fort Louis au fond, maisons créoles, mer, bateaux, quai en bois devant. */
  function geomPort() {
    PW = Math.max(W, Math.round(H * 0.95)); pan.max = PW - W; pan.x = Math.min(pan.x, pan.max);
    C.hz = H * 0.44; C.quai = H * 0.74; C.u = Math.min(PW, H * 1.4) / 100;
    var u = C.u;
    var hz = C.hz, qd = C.quai - u * 2;               /* le quai est dessiné à partir de qd */
    C.objets = {
      iguane: { x: PW * 0.11, y: lerp(C.hz, C.quai, 0.5), s: u },
      voilier: { x: PW * 0.47, y: H * 0.62, s: u },
      yacht: { x: PW * 0.78, y: H * 0.66, s: u },
      pelican: { x: PW * 0.32, y: C.quai - u * 0.5, s: u },
      poisson: { x: PW * 0.62, y: H * 0.70, s: u },
      fort: { x: PW * 0.2, y: hz - u * 12.5, s: u },
      soleil: { x: PW * 0.42, y: hz * 0.26, s: u },
      nuage: { x: PW * 0.62, y: hz * 0.18, s: u },
      maison: { x: PW * 0.47, y: hz - u * 3, s: u },
      taxi: { x: PW * 0.68, y: hz - u * 0.3, s: u },
      goeland: { x: PW * 0.8, y: hz * 0.55, s: u },
      corde: { x: PW * 0.665, y: qd + u * 2.2, s: u },
      ancre: { x: PW * 0.565, y: qd + u * 7.5, s: u },
      bouee: { x: PW * 0.88, y: qd + u * 5, s: u },
      rocher: { x: PW * 0.11 - u * 3.5, y: lerp(C.hz, C.quai, 0.5) - u * 1.2, s: u },
      quai: { x: PW * 0.78, y: C.quai + (H - C.quai) * 0.62, s: u }
    };
  }
  /* Ce qui est caché au port, d'après les mots des lettres : { pelican: 'P', ... } */
  function cachettesPort() {
    if (cachePort) return cachePort;
    cachePort = {};
    var D = window.ILE_DATA;
    if (D && D.cachettes) D.cachettes('port').forEach(function (c) { cachePort[c.objet] = c.lettre; });
    return cachePort;
  }
  function construirePort() {
    var t = toile(PW, H), x = t.x, u = C.u, hz = C.hz, i, rnd = graine(11);
    /* ciel */
    var g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#5fb4ea'); g.addColorStop(0.7, '#b9e4f7'); g.addColorStop(1, '#eaf7fb');
    x.fillStyle = g; x.fillRect(0, 0, PW, hz + 2);
    /* nuages doux */
    function nuage(cx, cy, k) {
      x.fillStyle = 'rgba(255,255,255,0.9)';
      [[0, 0, 1], [-0.9, 0.2, 0.7], [0.9, 0.2, 0.75], [0.4, -0.35, 0.65], [-0.4, -0.3, 0.6]].forEach(function (b) { ovale(x, cx + b[0] * k, cy + b[1] * k, b[2] * k * 1.1, b[2] * k * 0.75); x.fill(); });
      x.fillStyle = 'rgba(190,215,235,0.45)'; ovale(x, cx, cy + k * 0.45, k * 1.6, k * 0.2); x.fill();
    }
    nuage(PW * 0.18, hz * 0.25, u * 4); nuage(PW * 0.62, hz * 0.18, u * 5); nuage(PW * 0.9, hz * 0.35, u * 3);
    /* collines au fond, en couches (plus pâles au loin) */
    function colline(couleur, base, haut, f, ph, de, a) {
      x.beginPath(); x.moveTo(PW * de, hz + 2);
      for (var k = 0; k <= 60; k++) {
        var px = PW * lerp(de, a, k / 60), q = k / 60, bord = Math.pow(Math.sin(q * Math.PI), 0.7);
        x.lineTo(px, hz - bord * (base + haut * (0.6 + 0.4 * Math.sin(q * f + ph))));
      }
      x.lineTo(PW * a, hz + 2); x.closePath(); x.fillStyle = couleur; x.fill();
    }
    colline('#a9cfa6', u * 6, u * 10, 7, 1.1, 0.3, 1.1);
    colline('#86b97a', u * 4, u * 9, 5, 2.3, -0.1, 0.55);
    colline('#6aa75d', u * 2, u * 5, 9, 0.4, 0.5, 1.05);
    /* le fort Louis sur sa colline, au-dessus de Marigot */
    var fx = PW * 0.2, fy = hz - u * 12.5;
    x.fillStyle = '#86b97a'; ovale(x, fx, fy + u * 3, u * 9, u * 4); x.fill();
    x.fillStyle = '#c9b48e'; x.beginPath(); x.moveTo(fx - u * 6, fy + u * 1.5); x.lineTo(fx - u * 5, fy - u * 1.5); x.lineTo(fx + u * 5, fy - u * 1.5); x.lineTo(fx + u * 6, fy + u * 1.5); x.closePath(); x.fill();
    x.fillStyle = '#a8946e'; for (i = -5; i <= 4; i += 2) x.fillRect(fx + i * u, fy - u * 2.3, u * 1, u * 0.9);
    x.fillStyle = '#8a7756'; x.fillRect(fx - u * 6, fy + u * 1.2, u * 12, u * 0.4);
    x.strokeStyle = '#555'; x.lineWidth = Math.max(1, u * 0.15); x.beginPath(); x.moveTo(fx + u * 3, fy - u * 1.5); x.lineTo(fx + u * 3, fy - u * 5); x.stroke();
    /* palmiers et maisons créoles le long de la baie */
    var couleurs = ['#f6e7c8', '#f39c34', '#f07aa8', '#7fd1d8', '#f6cf3f', '#ffffff', '#9ad37a', '#e8574a'];
    for (i = 0; i < 26; i++) {
      var hx = PW * (0.02 + i * 0.038 + rnd() * 0.01), hw = u * (2.6 + rnd() * 1.6), hh = u * (2 + rnd() * 1.8), hy = hz - u * 0.4 - rnd() * u * 1.2;
      if (i === 12) { hw = u * 4.2; hh = u * 3.6; hx = C.objets.maison.x - hw / 2; hy = hz - u * 0.6; C.objets.maison.y = hy - hh * 0.6; }
      x.fillStyle = couleurs[i % couleurs.length]; x.fillRect(hx, hy - hh, hw, hh);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(hx + hw * 0.65, hy - hh, hw * 0.35, hh);
      x.fillStyle = i % 3 ? '#c4523c' : '#5a7d8c'; x.beginPath(); x.moveTo(hx - u * 0.4, hy - hh); x.lineTo(hx + hw / 2, hy - hh - u * 1.4); x.lineTo(hx + hw + u * 0.4, hy - hh); x.closePath(); x.fill();
      x.fillStyle = 'rgba(40,60,80,0.55)'; x.fillRect(hx + hw * 0.2, hy - hh * 0.6, hw * 0.22, hh * 0.3); x.fillRect(hx + hw * 0.58, hy - hh * 0.6, hw * 0.22, hh * 0.3);
    }
    function palmier(px, py, k, pen) {
      x.strokeStyle = '#8a6a44'; x.lineWidth = k * 0.5; x.lineCap = 'round';
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + pen * k * 2, py - k * 4, px + pen * k * 3, py - k * 8); x.stroke();
      var tx = px + pen * k * 3, ty = py - k * 8;
      x.strokeStyle = '#2f8a3f'; x.lineWidth = k * 0.7;
      for (var f = 0; f < 7; f++) { var a = -Math.PI * 0.95 + f * Math.PI * 0.32; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + Math.cos(a) * k * 2.5, ty + Math.sin(a) * k * 2.5 - k, tx + Math.cos(a) * k * 4, ty + Math.sin(a) * k * 4 + k * 0.8); x.stroke(); }
    }
    for (i = 0; i < 9; i++) palmier(PW * (0.05 + i * 0.115 + rnd() * 0.03), hz + u * 0.2, u * (0.6 + rnd() * 0.3), rnd() < 0.5 ? -0.4 : 0.4);
    /* mer */
    var gm = x.createLinearGradient(0, hz, 0, C.quai); gm.addColorStop(0, '#5cc7d6'); gm.addColorStop(0.35, '#2aa5c4'); gm.addColorStop(1, '#1a7fa8');
    x.fillStyle = gm; x.fillRect(0, hz, PW, C.quai - hz + 2);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, hz, PW, Math.max(1, u * 0.25));
    x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 1.2;
    for (i = 0; i < 120; i++) { var wy = lerp(hz + u, C.quai, Math.pow(rnd(), 0.8)), wl = u * (0.6 + (wy - hz) / (C.quai - hz) * 3); var wx = rnd() * PW; x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + wl / 2, wy - wl * 0.2, wx + wl, wy); x.stroke(); }
    /* rocher près du quai (pour l'iguane) */
    var ig = C.objets.iguane;
    var gr2 = x.createLinearGradient(ig.x - u * 6, 0, ig.x + u * 6, 0); gr2.addColorStop(0, '#9a8f84'); gr2.addColorStop(1, '#5e554d');
    var rb = ig.y + u * 1.2;                         /* le rocher sort de l'eau */
    x.fillStyle = 'rgba(15,60,90,0.3)'; ovale(x, ig.x, rb, u * 8.5, u * 1.1); x.fill();
    x.fillStyle = gr2; x.beginPath(); x.moveTo(ig.x - u * 7, rb); x.quadraticCurveTo(ig.x - u * 6, ig.y - u * 4, ig.x - u * 1, ig.y - u * 4.5); x.quadraticCurveTo(ig.x + u * 5, ig.y - u * 4, ig.x + u * 7, rb); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.15)'; ovale(x, ig.x - u * 2.5, ig.y - u * 3.4, u * 2.5, u * 0.8, -0.2); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = Math.max(1, u * 0.25); ovale(x, ig.x, rb, u * 7.6, u * 0.7); x.stroke();
    caches.portFond = t.c;

    /* quai en bois au premier plan (dessiné par-dessus les bateaux) */
    var q = toile(PW, H - C.quai + u * 2), y = q.x, qh = H - C.quai;
    var gq = y.createLinearGradient(0, 0, 0, qh); gq.addColorStop(0, '#b98a5a'); gq.addColorStop(1, '#8d6440');
    y.fillStyle = gq; y.fillRect(0, u * 1.5, PW, qh);
    y.fillStyle = '#6e4c2f'; y.fillRect(0, u * 1.5, PW, u * 1.2);
    y.fillStyle = '#c99a68'; y.fillRect(0, u * 0.8, PW, u * 0.9);
    y.strokeStyle = 'rgba(70,45,25,0.45)'; y.lineWidth = 1;
    for (i = 1; i < 7; i++) { var py2 = u * 2.7 + (qh - u * 2.7) * Math.pow(i / 7, 1.4); y.beginPath(); y.moveTo(0, py2); y.lineTo(PW, py2); y.stroke(); }
    for (i = 0; i < 40; i++) { var px2 = rnd() * PW, py3 = u * 2.7 + rnd() * (qh - u * 3); y.beginPath(); y.moveTo(px2, py3); y.lineTo(px2, py3 + u * 1.5); y.stroke(); }
    /* bittes d'amarrage et cordage */
    [0.06, 0.58, 0.94].forEach(function (k) {
      var bx = PW * k; y.fillStyle = '#3c3f44'; rr(y, bx - u * 1.1, -u * 0.2, u * 2.2, u * 2.6, u * 0.5); y.fill();
      y.fillStyle = '#5b6068'; ovale(y, bx, -u * 0.2, u * 1.4, u * 0.5); y.fill();
    });
    y.strokeStyle = '#d9c59a'; y.lineWidth = u * 0.4; y.beginPath(); y.moveTo(PW * 0.58, u * 0.6); y.quadraticCurveTo(PW * 0.68, u * 3.4, PW * 0.75, -u * 2); y.stroke();
    /* bouée sur le quai */
    var bx2 = PW * 0.88, by2 = u * 5;
    y.lineWidth = u * 1.4; y.strokeStyle = '#ffffff'; ovale(y, bx2, by2, u * 2.2, u * 1.1); y.stroke();
    y.strokeStyle = '#e8574a'; if (y.setLineDash) y.setLineDash([u * 1.4, u * 1.4]); ovale(y, bx2, by2, u * 2.2, u * 1.1); y.stroke(); if (y.setLineDash) y.setLineDash([]);
    caches.portQuai = q.c;
  }

  function voilier(x, o, t, etatV) {
    var u = o.s, b = Math.sin(t * 1.3) * u * 0.25, dx = etatV.dx || 0;
    x.save(); x.translate(o.x + dx, o.y + b);
    x.fillStyle = 'rgba(20,70,100,0.25)'; ovale(x, 0, u * 1.6, u * 9, u * 0.9); x.fill();
    /* coque */
    var gc = x.createLinearGradient(0, -u, 0, u * 1.5); gc.addColorStop(0, '#ffffff'); gc.addColorStop(1, '#cfd8de');
    x.fillStyle = gc; x.beginPath(); x.moveTo(-u * 8, -u * 0.5); x.lineTo(u * 9, -u * 0.8); x.quadraticCurveTo(u * 7, u * 1.6, u * 4, u * 1.6); x.lineTo(-u * 6, u * 1.6); x.closePath(); x.fill();
    x.fillStyle = '#1f6fb5'; x.fillRect(-u * 7.4, u * 0.2, u * 15, u * 0.35);
    /* mât et voiles (la grande voile monte avec la lettre V) */
    var hv = lerp(0.25, 1, etatV.voile == null ? 0.25 : etatV.voile);
    x.strokeStyle = '#6b6f75'; x.lineWidth = u * 0.35; x.beginPath(); x.moveTo(0, -u * 0.6); x.lineTo(0, -u * 15); x.stroke();
    x.beginPath(); x.moveTo(0, -u * 1.6); x.lineTo(-u * 7, -u * 1.4); x.stroke();
    var gv = x.createLinearGradient(-u * 7, 0, 0, 0); gv.addColorStop(0, '#e9e4d8'); gv.addColorStop(1, '#ffffff');
    x.fillStyle = gv; x.beginPath(); x.moveTo(-u * 0.3, -u * 1.7); x.lineTo(-u * 0.3, -u * (1.7 + 13 * hv)); x.quadraticCurveTo(-u * 4, -u * (1.7 + 6 * hv), -u * 6.8, -u * 1.6); x.closePath(); x.fill();
    x.fillStyle = '#f4f1ea'; x.beginPath(); x.moveTo(u * 0.3, -u * 14.5); x.lineTo(u * 8.6, -u * 1); x.lineTo(u * 0.3, -u * 1.2); x.closePath(); x.fill();
    x.restore();
    return { x: o.x + dx - u * 4, y: o.y - u * 8, r: u * 9 };
  }
  function yacht(x, o, t, etatY) {
    var u = o.s, b = Math.sin(t * 1.1 + 1) * u * 0.2, dx = etatY.dx || 0;
    x.save(); x.translate(o.x + dx, o.y + b);
    x.fillStyle = 'rgba(20,70,100,0.25)'; ovale(x, 0, u * 2.6, u * 15, u * 1.2); x.fill();
    var gc = x.createLinearGradient(0, -u * 2, 0, u * 2.6); gc.addColorStop(0, '#ffffff'); gc.addColorStop(1, '#c9d3da');
    x.fillStyle = gc; x.beginPath(); x.moveTo(-u * 14, -u * 1.5); x.lineTo(u * 15, -u * 2.2); x.quadraticCurveTo(u * 12, u * 2.6, u * 8, u * 2.6); x.lineTo(-u * 12, u * 2.6); x.lineTo(-u * 14, -u * 1.5); x.closePath(); x.fill();
    x.fillStyle = '#1d2b3a'; x.fillRect(-u * 12.5, u * 0.6, u * 23, u * 0.45);
    for (var hb = 0; hb < 3; hb++) {                /* les hublots */
      x.fillStyle = '#9aa6ae'; ovale(x, u * (2.6 + hb * 2.2), -u * 0.5, u * 0.62, u * 0.62); x.fill();
      x.fillStyle = '#28465e'; ovale(x, u * (2.6 + hb * 2.2), -u * 0.5, u * 0.44, u * 0.44); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)'; ovale(x, u * (2.45 + hb * 2.2), -u * 0.65, u * 0.14, u * 0.12); x.fill();
    }
    x.fillStyle = '#f4f7f9'; x.beginPath(); x.moveTo(-u * 9, -u * 1.6); x.lineTo(-u * 8, -u * 5); x.lineTo(u * 6, -u * 5); x.lineTo(u * 9, -u * 1.9); x.closePath(); x.fill();
    x.fillStyle = '#2b4a63'; x.beginPath(); x.moveTo(-u * 7.5, -u * 2.4); x.lineTo(-u * 7, -u * 4.3); x.lineTo(u * 5.5, -u * 4.3); x.lineTo(u * 7.5, -u * 2.5); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(-u * 6, -u * 4, u * 3, u * 0.5);
    x.fillStyle = '#f4f7f9'; x.beginPath(); x.moveTo(-u * 5, -u * 5); x.lineTo(-u * 4.4, -u * 7.3); x.lineTo(u * 3, -u * 7.3); x.lineTo(u * 4.5, -u * 5); x.closePath(); x.fill();
    x.fillStyle = '#2b4a63'; x.fillRect(-u * 3.6, -u * 6.8, u * 6.2, u * 1.2);
    x.strokeStyle = '#8b939b'; x.lineWidth = u * 0.25; x.beginPath(); x.moveTo(0, -u * 7.3); x.lineTo(0, -u * 10.5); x.stroke();
    var fl = Math.sin(t * 8) * u * 0.4;
    x.fillStyle = '#e8574a'; x.beginPath(); x.moveTo(0, -u * 10.5); x.quadraticCurveTo(u * 1.5, -u * 10.2 + fl, u * 3, -u * 10); x.lineTo(0, -u * 9.2); x.fill();
    x.restore();
    return { x: o.x + dx, y: o.y - u * 3, r: u * 13 };
  }
  function iguane(x, o, t, etatI) {
    var u = o.s, k = etatI.marche || 0, px = o.x + (etatI.dx || 0), py = o.y - u * 4.5 + (etatI.dy || 0), dort = !etatI.reveil;
    var resp = dort ? Math.sin(t * 2) * u * 0.08 : 0, pas = k ? Math.sin(t * 14) * u * 0.3 : 0;
    x.save(); x.translate(px, py);
    var g = x.createLinearGradient(0, -u * 1.5, 0, u * 0.5); g.addColorStop(0, '#7cc95a'); g.addColorStop(1, '#3f8f3a');
    /* queue rayée */
    x.strokeStyle = '#4f9a43'; x.lineWidth = u * 0.7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 2, 0); x.quadraticCurveTo(-u * 5, u * 0.6, -u * 7, -u * 0.2); x.stroke();
    x.strokeStyle = '#2f6a2a'; x.lineWidth = u * 0.72; if (x.setLineDash) x.setLineDash([u * 0.4, u * 0.8]);
    x.beginPath(); x.moveTo(-u * 3, u * 0.25); x.quadraticCurveTo(-u * 5, u * 0.6, -u * 7, -u * 0.2); x.stroke(); if (x.setLineDash) x.setLineDash([]);
    /* pattes */
    x.strokeStyle = '#3f8f3a'; x.lineWidth = u * 0.45;
    x.beginPath(); x.moveTo(-u * 1.2, u * 0.2); x.lineTo(-u * 1.6 + pas, u * 0.9); x.moveTo(u * 1.4, u * 0.2); x.lineTo(u * 1.8 - pas, u * 0.9); x.stroke();
    /* corps et crête */
    x.fillStyle = g; ovale(x, 0, -resp, u * 2.6, u * 1.0); x.fill();
    x.fillStyle = '#9ad37a'; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-u * 1.8 + i * u * 0.7, -u * 0.8 - resp); x.lineTo(-u * 1.5 + i * u * 0.7, -u * 1.5 - resp); x.lineTo(-u * 1.2 + i * u * 0.7, -u * 0.8 - resp); x.fill(); }
    /* tête */
    x.fillStyle = '#6ab94e'; ovale(x, u * 2.8, -u * 0.6 - resp, u * 1.3, u * 0.8); x.fill();
    x.fillStyle = '#c9e89a'; ovale(x, u * 2.4, u * 0.1 - resp, u * 0.6, u * 0.5); x.fill();
    if (dort) { x.strokeStyle = '#1d2b3a'; x.lineWidth = u * 0.15; x.beginPath(); x.moveTo(u * 2.9, -u * 0.8); x.quadraticCurveTo(u * 3.2, -u * 0.6, u * 3.5, -u * 0.8); x.stroke(); }
    else { x.fillStyle = '#f6cf3f'; ovale(x, u * 3.2, -u * 0.8, u * 0.32, u * 0.32); x.fill(); x.fillStyle = '#111'; ovale(x, u * 3.25, -u * 0.8, u * 0.14, u * 0.2); x.fill(); }
    x.restore();
    if (dort) {                                     /* petits « z » qui montent */
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.font = 'bold ' + Math.round(u * 1.4) + 'px Arial'; x.textAlign = 'center';
      for (var z = 0; z < 2; z++) { var zt = (t * 0.5 + z * 0.5) % 1; x.globalAlpha = 1 - zt; x.fillText('z', px + u * 3.5 + zt * u * 2, py - u * 2 - zt * u * 3); }
      x.globalAlpha = 1;
    }
    return { x: px, y: py - u, r: u * 5 };
  }
  function pelican(x, o, t, e) {
    var u = o.s, vol = e.vol || 0, px = o.x, py = o.y;
    /* poteau */
    x.fillStyle = '#7a5530'; x.fillRect(px - u * 0.7, py - u * 7, u * 1.4, u * 7);
    x.fillStyle = '#8f6a42'; ovale(x, px, py - u * 7, u * 0.7, u * 0.3); x.fill();
    if (vol > 0) { var a = vol * Math.PI * 2; px += Math.sin(a) * u * 14; py -= u * 7 + Math.sin(a * 0.5) * u * 12; }
    else py -= u * 7;
    x.save(); x.translate(px, py);
    var aile = vol > 0 ? Math.sin(t * 16) * u * 2 : 0;
    x.fillStyle = '#8a7a6a'; ovale(x, 0, -u * 2, u * 2, u * 1.4); x.fill();
    x.fillStyle = '#6d5f51'; x.beginPath(); x.moveTo(-u * 1, -u * 2.5); x.quadraticCurveTo(-u * 3.5, -u * 3 - aile, -u * 4, -u * 1.5 - aile); x.quadraticCurveTo(-u * 2, -u * 1.5, -u * 0.5, -u * 1.6); x.fill();
    x.fillStyle = '#f4f1ea'; ovale(x, u * 1.2, -u * 4.3, u * 0.9, u * 0.9); x.fill();
    x.strokeStyle = '#f4f1ea'; x.lineWidth = u * 0.6; x.beginPath(); x.moveTo(u * 0.9, -u * 3.3); x.lineTo(u * 0.9, -u * 2.4); x.stroke();
    x.fillStyle = '#e9b44c'; x.beginPath(); x.moveTo(u * 1.8, -u * 4.4); x.lineTo(u * 4.6, -u * 3.6); x.lineTo(u * 1.8, -u * 3.6); x.closePath(); x.fill();
    x.fillStyle = '#d99a7a'; ovale(x, u * 2.6, -u * 3.3, u * 0.9, u * 0.4); x.fill();
    x.fillStyle = '#111'; ovale(x, u * 1.4, -u * 4.5, u * 0.16, u * 0.16); x.fill();
    if (!vol) { x.strokeStyle = '#d6a050'; x.lineWidth = u * 0.25; x.beginPath(); x.moveTo(-u * 0.4, -u * 0.8); x.lineTo(-u * 0.4, 0); x.moveTo(u * 0.4, -u * 0.8); x.lineTo(u * 0.4, 0); x.stroke(); }
    x.restore();
    return { x: px, y: py - u * 2.5, r: u * 4 };
  }
  function poissonSaute(x, o, t, e) {
    if (!e.t0) return { x: o.x, y: o.y, r: o.s * 4 };
    var k = (Date.now() - e.t0) / 900;
    if (k > 1) { e.t0 = 0; return { x: o.x, y: o.y, r: o.s * 4 }; }
    var u = o.s, px = o.x + (k - 0.5) * u * 8, py = o.y - Math.sin(k * Math.PI) * u * 10;
    x.save(); x.translate(px, py); x.rotate((k - 0.5) * 2.4);
    x.fillStyle = '#ffb347'; ovale(x, 0, 0, u * 1.6, u * 0.8); x.fill();
    x.beginPath(); x.moveTo(-u * 1.3, 0); x.lineTo(-u * 2.3, -u * 0.8); x.lineTo(-u * 2.3, u * 0.8); x.closePath(); x.fill();
    x.fillStyle = '#111'; ovale(x, u * 0.8, -u * 0.15, u * 0.15, u * 0.15); x.fill();
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 2; ovale(x, o.x - u * 4, o.y, u * (1 + k * 2), u * 0.3 * (1 + k)); x.stroke(); ovale(x, o.x + u * 4, o.y, u * (2 - k), u * 0.3 * (2 - k)); x.stroke();
    return { x: o.x, y: o.y, r: u * 4 };
  }

  function soleil(x, o, t, e) {
    var u = o.s, k = e.t0 ? Math.max(0, 1 - (Date.now() - e.t0) / 1200) : 0, r = u * (3.2 + k * 0.8);
    x.save(); x.translate(o.x, o.y); x.rotate(t * 0.15);
    x.fillStyle = 'rgba(255,220,90,0.35)'; ovale(x, 0, 0, r * 1.9, r * 1.9); x.fill();
    x.strokeStyle = '#ffd34d'; x.lineWidth = u * 0.5; x.lineCap = 'round';
    for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5; x.beginPath(); x.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); x.lineTo(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7); x.stroke(); }
    var g = x.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#fff6b8'); g.addColorStop(1, '#ffc928');
    x.fillStyle = g; ovale(x, 0, 0, r, r); x.fill();
    x.restore();
    return { x: o.x, y: o.y, r: u * 5 };
  }
  function taxi(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 900 : 1, saut = k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) * u * 0.5 : 0;
    x.save(); x.translate(o.x, o.y - saut);
    x.fillStyle = 'rgba(0,0,0,0.2)'; ovale(x, 0, saut, u * 3.2, u * 0.4); x.fill();
    x.fillStyle = '#f6c21c'; rr(x, -u * 3, -u * 1.9, u * 6, u * 1.5, u * 0.4); x.fill();
    x.beginPath(); x.moveTo(-u * 1.8, -u * 1.9); x.lineTo(-u * 1.2, -u * 3); x.lineTo(u * 1.3, -u * 3); x.lineTo(u * 2, -u * 1.9); x.closePath(); x.fill();
    x.fillStyle = '#bfe3f2'; x.fillRect(-u * 1.1, -u * 2.8, u * 1, u * 0.85); x.fillRect(u * 0.1, -u * 2.8, u * 1.05, u * 0.85);
    x.fillStyle = '#1d2b3a'; x.fillRect(-u * 0.6, -u * 3.6, u * 1.2, u * 0.6);
    x.fillStyle = '#ffffff'; x.fillRect(-u * 0.5, -u * 3.5, u * 1, u * 0.4);
    x.fillStyle = '#222'; ovale(x, -u * 1.8, -u * 0.35, u * 0.6, u * 0.6); x.fill(); ovale(x, u * 1.8, -u * 0.35, u * 0.6, u * 0.6); x.fill();
    x.fillStyle = '#999'; ovale(x, -u * 1.8, -u * 0.35, u * 0.25, u * 0.25); x.fill(); ovale(x, u * 1.8, -u * 0.35, u * 0.25, u * 0.25); x.fill();
    x.fillStyle = '#fff4b0'; ovale(x, u * 2.8, -u * 1.3, u * 0.25, u * 0.2); x.fill();
    x.restore();
    return { x: o.x, y: o.y - u * 2, r: u * 3.6 };
  }
  function goeland(x, o, t, e) {
    var u = o.s, k = e.t0 ? Math.min(1, (Date.now() - e.t0) / 1600) : 0, rayon = u * (6 + Math.sin(k * Math.PI) * 6);
    var a = t * 0.35 + (e.t0 ? k * Math.PI * 2 : 0), px = o.x + Math.cos(a) * rayon * 1.6, py = o.y + Math.sin(a) * rayon * 0.5;
    var aile = Math.sin(t * (e.t0 && k < 1 ? 14 : 5)) * u * 0.9, sens = Math.sin(a) > 0 ? -1 : 1;
    x.save(); x.translate(px, py); x.scale(sens, 1);
    x.strokeStyle = '#4a4f55'; x.lineWidth = u * 0.42; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(-u * 2.6, -aile); x.quadraticCurveTo(-u * 1.2, -u * 0.9 - aile * 0.5, 0, 0); x.quadraticCurveTo(u * 1.2, -u * 0.9 - aile * 0.5, u * 2.6, -aile); x.stroke();
    x.fillStyle = '#f4f6f8'; ovale(x, 0, u * 0.15, u * 0.95, u * 0.42); x.fill();
    x.fillStyle = '#2b2f33'; ovale(x, u * 0.85, -u * 0.05, u * 0.38, u * 0.32); x.fill();
    x.fillStyle = '#d33'; x.fillRect(u * 1.15, -u * 0.05, u * 0.45, u * 0.16);
    x.restore();
    return { x: px, y: py, r: u * 3.5 };
  }
  function ancre(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 900 : 1, rot = k < 1 ? Math.sin(k * Math.PI * 4) * 0.25 * (1 - k) : 0;
    x.save(); x.translate(o.x, o.y); x.rotate(-0.35 + rot);
    x.strokeStyle = '#3f4a54'; x.fillStyle = '#3f4a54'; x.lineWidth = u * 0.6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(0, -u * 3); x.lineTo(0, u * 2.6); x.stroke();
    x.beginPath(); x.moveTo(-u * 1.4, -u * 1.8); x.lineTo(u * 1.4, -u * 1.8); x.stroke();
    x.beginPath(); x.arc(0, u * 0.4, u * 2.3, Math.PI * 0.15, Math.PI * 0.85); x.stroke();
    x.beginPath(); x.moveTo(u * 2.4, u * 0.6); x.lineTo(u * 1.6, u * 1.6); x.lineTo(u * 2.6, u * 1.9); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-u * 2.4, u * 0.6); x.lineTo(-u * 1.6, u * 1.6); x.lineTo(-u * 2.6, u * 1.9); x.closePath(); x.fill();
    x.lineWidth = u * 0.35; x.beginPath(); x.arc(0, -u * 3.6, u * 0.6, 0, Math.PI * 2); x.stroke();
    x.restore();
    return { x: o.x, y: o.y, r: u * 3.5 };
  }
  /* Une petite étoile qui scintille : il y a quelque chose à découvrir ici. */
  function scintille(x, cx, cy, u, k) {
    var sr = u * 0.5 * Math.sin(k * Math.PI);
    if (sr <= 0) return;
    x.save(); x.globalAlpha = 0.9; x.fillStyle = '#fff8d0';
    x.beginPath(); x.moveTo(cx, cy - sr * 2.4); x.lineTo(cx + sr * 0.5, cy); x.lineTo(cx, cy + sr * 2.4); x.lineTo(cx - sr * 0.5, cy); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(cx - sr * 2.4, cy); x.lineTo(cx, cy + sr * 0.5); x.lineTo(cx + sr * 2.4, cy); x.lineTo(cx, cy - sr * 0.5); x.closePath(); x.fill();
    x.restore();
  }

  /* Lettre dorée cachée dans le décor */
  function lettreDoree(x, c, cx, cy, taille, t, faite) {
    var puls = faite ? 0.5 : 0.75 + Math.sin(t * 3 + cx) * 0.25;
    x.save();
    x.font = '800 ' + Math.round(taille) + 'px "Avenir Next", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (!faite) { x.fillStyle = 'rgba(255,230,120,' + (0.35 * puls) + ')'; ovale(x, cx, cy, taille * 0.75, taille * 0.75); x.fill(); }
    x.lineWidth = taille * 0.12; x.strokeStyle = faite ? 'rgba(150,110,20,0.6)' : '#a8740c'; x.strokeText(c, cx, cy);
    var g = x.createLinearGradient(0, cy - taille / 2, 0, cy + taille / 2); g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#f6c83a'); g.addColorStop(1, '#d49a12');
    x.globalAlpha = faite ? 0.55 : 1; x.fillStyle = g; x.fillText(c, cx, cy);
    if (!faite) {
      for (var i = 0; i < 3; i++) {
        var a = t * 2 + i * 2.1, sx = cx + Math.cos(a) * taille * 0.7, sy = cy + Math.sin(a) * taille * 0.6, sr = taille * 0.09 * (0.6 + 0.4 * Math.sin(t * 6 + i));
        x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(sx, sy - sr * 2); x.lineTo(sx + sr * 0.5, sy); x.lineTo(sx, sy + sr * 2); x.lineTo(sx - sr * 0.5, sy); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(sx - sr * 2, sy); x.lineTo(sx, sy + sr * 0.5); x.lineTo(sx + sr * 2, sy); x.lineTo(sx, sy - sr * 0.5); x.closePath(); x.fill();
      }
    }
    x.restore();
  }

  var POS_FAMILLE = { papa: 0.30, maman: 0.38, grande: 0.55, petite: 0.47, chien: 0.64 };
  /* Où se montre la lettre de chaque objet, une fois trouvée (b = ce que la fonction de dessin a renvoyé). */
  function placeLettre(id, b, u) {
    var o = C.objets[id];
    switch (id) {
      case 'iguane': return [b.x + u * 6.5, o.y - u * 5.5, 1];
      case 'voilier': return [b.x + u * 1.2, o.y - u * 7.5, 0.9];
      case 'yacht': return [b.x - u * 5, b.y + u * 2.8, 0.8];
      case 'hublot': return [b.x, b.y - u * 3.2, 0.7];
      case 'drapeau': return [b.x + u * 3.5, b.y - u * 1, 0.7];
      case 'pelican': return [b.x, b.y - u * 6, 0.8];
      case 'goeland': return [b.x, b.y - u * 4, 0.7];
      case 'soleil': return [b.x, b.y, 0.9];
      case 'nuage': return [o.x, o.y, 0.8];
      case 'fort': return [o.x, o.y - u * 6.5, 0.8];
      case 'maison': return [o.x, o.y - u * 4.5, 0.7];
      case 'taxi': return [b.x, b.y - u * 4.2, 0.7];
      case 'corde': return [PW * 0.735, o.y + u * 2.6, 0.6];
      case 'ancre': return [o.x - u * 2.5, o.y - u * 6, 0.7];
      case 'bouee': return [o.x, o.y, 0.6];
      case 'rocher': return [o.x - u * 1, o.y - u * 1.4, 0.7];
      case 'quai': return [o.x + u * 6, o.y, 0.8];
    }
    return [b.x, b.y - u * 4, 0.7];
  }
  /* Les lettres cachées d'un lieu : une étoile scintille de temps en temps, la lettre dorée apparaît quand on a trouvé. */
  function lettresCachees(cache, bo, place, u, t) {
    var tl = u * 6, lettres = [];
    Object.keys(cache).forEach(function (id, n) {
      var b = bo[id]; if (!b) return;
      var c = cache[id], faite = lettresFaites[c + '@' + id];
      var pl = place(id, b, u);
      if (revelees[id] || faite) lettres.push({ c: c, id: id, x: pl[0], y: pl[1], taille: tl * pl[2], faite: faite });
      else { var k = ((t + n * 1.37) % 7) / 0.9; if (k < 1) scintille(ctx, b.x + b.r * 0.35, b.y - b.r * 0.35, u, k); }
    });
    lettres.forEach(function (l) { lettreDoree(ctx, l.c, l.x, l.y, l.taille, t, l.faite); });
    return lettres;
  }
  /* La famille devant, dans chaque lieu */
  function familleScene(u, t) {
    var h = Math.min(H * 0.34, PW * 0.3), py = H - u * 2.5;
    ['papa', 'maman', 'petite', 'grande', 'chien'].forEach(function (qui) {
      var r = reactions[qui], saut = 0, bras = 0, bouche = 'sourire';
      if (r) { var k = (Date.now() - r) / 900; if (k < 1) { saut = Math.sin(k * Math.PI); bras = 1; bouche = 'ouverte'; } else delete reactions[qui]; }
      if (anims.fete) { var kf = (Date.now() - anims.fete) / 2400; if (kf < 1) { saut = Math.abs(Math.sin(kf * Math.PI * 4 + POS_FAMILLE[qui] * 5)) * 0.8; bras = 1; bouche = 'ouverte'; } else anims.fete = 0; }
      var px = PW * POS_FAMILLE[qui] - PW * 0.2;
      var pose = qui === 'chien' ? { saut: saut, queue: t * 14, langue: true, miroir: false } : { saut: saut, bras: bras, bouche: bouche, regard: 0.5 };
      P.dessiner(ctx, qui, px, py, h, tenue(qui), pose);
      var hq = h * P.hauteur(qui);
      cibles.push({ type: 'perso', id: qui, x: px + (qui === 'chien' ? h * 0.05 : 0), y: py - hq * 0.5 - saut * h * 0.1, r: Math.max(hq * 0.45, u * 4) });
    });
  }
  function dessinerPort(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.objets, bo = {};
    if (pan.anim) { var kp = Math.min(1, (Date.now() - pan.anim.t0) / pan.anim.duree); pan.x = lerp(pan.anim.de, pan.anim.a, adoucir(kp)); if (kp >= 1) pan.anim = null; }
    ctx.save(); ctx.translate(-pan.x, 0);
    ctx.drawImage(caches.portFond, 0, 0, PW, H);
    /* reflets qui bougent */
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (var i = 0; i < 18; i++) { var ry = lerp(C.hz + u * 2, C.quai - u, (i * 0.37) % 1), rx = ((i * 131 + t * (8 + i)) % (PW + 60)) - 30; ctx.fillRect(rx, ry, u * (1 + (ry - C.hz) / (C.quai - C.hz) * 3), 1.5); }
    function a(id) { return anims[id] || (anims[id] = {}); }
    bo.soleil = soleil(ctx, o.soleil, t, a('soleil'));
    bo.taxi = taxi(ctx, o.taxi, t, a('taxi'));
    bo.goeland = goeland(ctx, o.goeland, t, a('goeland'));
    bo.voilier = voilier(ctx, o.voilier, t, a('voilier'));
    bo.yacht = yacht(ctx, o.yacht, t, a('yacht'));
    var ydx = anims.yacht && anims.yacht.dx || 0, yb = Math.sin(t * 1.1 + 1) * u * 0.2;
    bo.hublot = { x: o.yacht.x + ydx + u * 4.8, y: o.yacht.y + yb - u * 0.5, r: u * 2.6 };
    bo.drapeau = { x: o.yacht.x + ydx + u * 1.5, y: o.yacht.y + yb - u * 10, r: u * 2.4 };
    bo.yacht = { x: bo.yacht.x - u * 3, y: bo.yacht.y + u * 1.5, r: bo.yacht.r * 0.85 };
    bo.poisson = poissonSaute(ctx, o.poisson, t, a('poisson'));
    bo.iguane = iguane(ctx, o.iguane, t, anims.iguane || {});
    ctx.drawImage(caches.portQuai, 0, C.quai - u * 2, PW, H - C.quai + u * 2);
    bo.ancre = ancre(ctx, o.ancre, t, a('ancre'));
    bo.pelican = pelican(ctx, o.pelican, t, anims.pelican || {});
    bo.fort = { x: o.fort.x, y: o.fort.y, r: u * 6 };
    bo.nuage = { x: o.nuage.x, y: o.nuage.y, r: u * 5.5 };
    bo.maison = { x: o.maison.x, y: o.maison.y, r: u * 3 };
    bo.corde = { x: o.corde.x, y: o.corde.y, r: u * 3 };
    bo.bouee = { x: o.bouee.x, y: o.bouee.y, r: u * 3 };
    bo.rocher = { x: o.rocher.x, y: o.rocher.y, r: u * 3.5 };
    bo.quai = { x: o.quai.x, y: o.quai.y, r: Math.max(u * 8, (H - C.quai) * 0.4) };
    /* petits éclats autour de ce qui est touché (objets fixes du décor) */
    ['fort', 'nuage', 'maison', 'corde', 'bouee', 'rocher', 'quai'].forEach(function (id) {
      var e = anims[id];
      if (e && e.t0) {
        var k = (Date.now() - e.t0) / 700;
        if (k < 1) { ctx.strokeStyle = 'rgba(255,240,170,' + (1 - k) + ')'; ctx.lineWidth = u * 0.5; ovale(ctx, bo[id].x, bo[id].y, bo[id].r * (0.6 + k * 0.6), bo[id].r * (0.6 + k * 0.6)); ctx.stroke(); }
        else e.t0 = 0;
      }
    });
    var lettres = lettresCachees(cachettesPort(), bo, placeLettre, u, t);
    familleScene(u, t);
    /* cibles : les lettres trouvées d'abord, puis la famille, puis les objets (du plus petit au plus grand) */
    lettres.forEach(function (l) { cibles.unshift({ type: 'lettre', id: l.c, objet: l.id, x: l.x, y: l.y, r: l.taille * 0.9 }); });
    var ordre = ['hublot', 'drapeau', 'ancre', 'corde', 'bouee', 'taxi', 'goeland', 'pelican', 'iguane', 'rocher', 'maison', 'soleil', 'nuage', 'fort', 'voilier', 'yacht', 'poisson', 'quai'];
    ordre.forEach(function (id) { var b = bo[id]; if (b) cibles.push({ type: 'objet', id: id, x: b.x, y: b.y, r: id === 'poisson' ? b.r * 2 : b.r }); });
    ctx.restore();
    /* les cibles en coordonnées d'écran */
    if (pan.x) cibles.forEach(function (c) { c.x -= pan.x; });
    /* petites flèches sur les bords quand il reste du décor à voir */
    if (pan.max > 0) {
      var fa = 0.35 + 0.25 * Math.sin(t * 3);
      if (pan.x > 4) fleche(u * 4, H * 0.55, -1, fa);
      if (pan.x < pan.max - 4) fleche(W - u * 4, H * 0.55, 1, fa);
    }
  }
  function fleche(cx, cy, sens, alpha) {
    var r = Math.max(14, C.u * 3);
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(cx + sens * r, cy); ctx.lineTo(cx - sens * r * 0.4, cy - r); ctx.lineTo(cx - sens * r * 0.4, cy + r); ctx.closePath(); ctx.fill();
    ctx.restore();
  }


  /* ===================== La Baie Orientale (la plage) ===================== */
  /* Vue de côté : ciel, petits îlets au large, mer turquoise, vagues sur le sable, parasol et serviette devant. */
  var cachePlage = null;
  function cachettesPlage() {
    if (cachePlage) return cachePlage;
    cachePlage = {};
    var D = window.ILE_DATA;
    if (D && D.cachettes) D.cachettes('plage').forEach(function (c) { cachePlage[c.objet] = c.lettre; });
    return cachePlage;
  }
  function geomPlage() {
    var u = C.u;
    C.phz = H * 0.40; C.rive = H * 0.56;
    C.plage = {
      palmier: { x: PW * 0.07, y: H * 0.60, s: u },
      windsurf: { x: PW * 0.62, y: lerp(C.phz, C.rive, 0.42), s: u },
      vague: { x: PW * 0.40, y: C.rive, s: u },
      oursin: { x: PW * 0.88, y: C.rive - u * 0.6, s: u },
      etoile: { x: PW * 0.29, y: C.rive + u * 3.2, s: u },
      crabe: { x: PW * 0.49, y: H * 0.665, s: u },
      sable: { x: PW * 0.585, y: H * 0.77, s: u },
      parasol: { x: PW * 0.80, y: H * 0.83, s: u },
      lunettes: { x: PW * 0.735, y: H * 0.875, s: u },
      glace: { x: PW * 0.875, y: H * 0.86, s: u },
      yoyo: { x: PW * 0.635, y: H * 0.90, s: u },
      ballon: { x: PW * 0.955, y: H * 0.72, s: u }
    };
    C.plage.coco = { x: C.plage.palmier.x + u * 4.2, y: C.plage.palmier.y - u * 15.2, s: u };
  }
  function construirePlage() {
    var t = toile(PW, H), x = t.x, u = C.u, hz = C.phz, rv = C.rive, i, rnd = graine(23);
    var g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#4fb0ec'); g.addColorStop(0.75, '#bfe7f8'); g.addColorStop(1, '#f2fbfd');
    x.fillStyle = g; x.fillRect(0, 0, PW, hz + 2);
    function nuage(cx, cy, k) {
      x.fillStyle = 'rgba(255,255,255,0.92)';
      [[0, 0, 1], [-0.9, 0.2, 0.7], [0.9, 0.2, 0.75], [0.4, -0.35, 0.65], [-0.4, -0.3, 0.6]].forEach(function (b) { ovale(x, cx + b[0] * k, cy + b[1] * k, b[2] * k * 1.1, b[2] * k * 0.75); x.fill(); });
    }
    nuage(PW * 0.3, hz * 0.22, u * 4.5); nuage(PW * 0.78, hz * 0.3, u * 3.5); nuage(PW * 0.55, hz * 0.12, u * 2.5);
    /* soleil doux (décor) */
    x.fillStyle = 'rgba(255,230,120,0.35)'; ovale(x, PW * 0.9, hz * 0.2, u * 6, u * 6); x.fill();
    x.fillStyle = '#ffe27a'; ovale(x, PW * 0.9, hz * 0.2, u * 3.2, u * 3.2); x.fill();
    /* mer : du bleu profond au large jusqu'au turquoise près du bord */
    var gm = x.createLinearGradient(0, hz, 0, rv); gm.addColorStop(0, '#1f8fc0'); gm.addColorStop(0.45, '#27b3cf'); gm.addColorStop(1, '#7fe0dc');
    x.fillStyle = gm; x.fillRect(0, hz, PW, rv - hz + u * 2);
    /* îlets au large (Caye Verte) */
    function ilet(cx, w, h, c) { x.fillStyle = c; x.beginPath(); x.moveTo(cx - w, hz + 1); x.quadraticCurveTo(cx - w * 0.4, hz - h, cx, hz - h * 0.9); x.quadraticCurveTo(cx + w * 0.5, hz - h * 1.1, cx + w, hz + 1); x.closePath(); x.fill(); }
    ilet(PW * 0.2, u * 9, u * 2.6, '#7aa775'); ilet(PW * 0.47, u * 5, u * 1.6, '#8db884');
    x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(0, hz, PW, Math.max(1, u * 0.2));
    x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 1.2;
    for (i = 0; i < 90; i++) { var wy = lerp(hz + u, rv - u, Math.pow(rnd(), 0.8)), wl = u * (0.6 + (wy - hz) / (rv - hz) * 3), wx = rnd() * PW; x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + wl / 2, wy - wl * 0.2, wx + wl, wy); x.stroke(); }
    /* sable sec et sable mouillé */
    function bord(y0, amp, ph) { x.beginPath(); x.moveTo(0, H); x.lineTo(0, y0); for (var k = 0; k <= 40; k++) x.lineTo(PW * k / 40, y0 + Math.sin(k * 0.7 + ph) * amp); x.lineTo(PW, H); x.closePath(); }
    bord(rv, u * 0.5, 0.3); x.fillStyle = '#d9c08a'; x.fill();
    var gs = x.createLinearGradient(0, rv + u * 2, 0, H); gs.addColorStop(0, '#f2dfac'); gs.addColorStop(1, '#e8cc8e');
    bord(rv + u * 2.2, u * 0.7, 1.4); x.fillStyle = gs; x.fill();
    /* grains et petits coquillages */
    for (i = 0; i < 260; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(160,120,60,0.18)' : 'rgba(255,255,255,0.35)'; x.fillRect(rnd() * PW, lerp(rv + u * 3, H, rnd()), 1.5, 1.5); }
    for (i = 0; i < 10; i++) { var cx = rnd() * PW, cy = lerp(rv + u * 4, H - u * 2, rnd()); x.fillStyle = ['#fbe3e0', '#ffffff', '#f6c9b8'][i % 3]; ovale(x, cx, cy, u * 0.45, u * 0.3, rnd()); x.fill(); }
    /* rochers dans l'eau, pour l'oursin */
    var o = C.plage.oursin;
    x.fillStyle = 'rgba(15,70,90,0.25)'; ovale(x, o.x, o.y + u * 0.8, u * 6, u * 0.8); x.fill();
    var gr = x.createLinearGradient(o.x - u * 5, 0, o.x + u * 5, 0); gr.addColorStop(0, '#9a8f84'); gr.addColorStop(1, '#5e554d');
    x.fillStyle = gr; x.beginPath(); x.moveTo(o.x - u * 5.5, o.y + u * 0.8); x.quadraticCurveTo(o.x - u * 4.5, o.y - u * 2.6, o.x, o.y - u * 2.4); x.quadraticCurveTo(o.x + u * 4.5, o.y - u * 2.8, o.x + u * 5.5, o.y + u * 0.8); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.15)'; ovale(x, o.x - u * 2, o.y - u * 1.6, u * 2, u * 0.6, -0.2); x.fill();
    /* serviette rayée sous le parasol */
    var sx = PW * 0.69, sy = H * 0.85, sw = PW * 0.23, sh = H * 0.07;
    x.save(); x.translate(sx + sw / 2, sy + sh / 2); x.rotate(-0.04);
    x.fillStyle = 'rgba(120,90,40,0.18)'; x.fillRect(-sw / 2 + u * 0.5, -sh / 2 + u * 0.6, sw, sh);
    for (i = 0; i < 7; i++) { x.fillStyle = ['#f07a5a', '#ffffff', '#23b5d3', '#ffffff', '#f6c21c', '#ffffff', '#f07a5a'][i]; x.fillRect(-sw / 2 + i * sw / 7, -sh / 2, sw / 7 + 0.5, sh); }
    x.restore();
    caches.plageFond = t.c;
  }

  function palmierPlage(x, o, t, e) {
    var u = o.s, k = e.t0 ? Math.max(0, 1 - (Date.now() - e.t0) / 1500) : 0, vent = Math.sin(t * 1.2) * 0.05 + Math.sin(t * 9) * 0.12 * k;
    var bx = o.x, by = o.y, tx = bx + u * 4, ty = by - u * 16;
    x.fillStyle = 'rgba(120,90,40,0.2)'; ovale(x, bx + u * 1.5, by + u * 0.3, u * 4, u * 0.7); x.fill();
    x.strokeStyle = '#8a6a44'; x.lineWidth = u * 1.3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + u * 3.5, by - u * 8, tx, ty); x.stroke();
    x.strokeStyle = 'rgba(70,45,25,0.5)'; x.lineWidth = u * 0.2;
    for (var s = 1; s < 9; s++) { var q = s / 9, px = lerp(bx, tx, q) + Math.sin(q * Math.PI) * u * 1.2, py = lerp(by, ty, q); x.beginPath(); x.moveTo(px - u * 0.6, py); x.lineTo(px + u * 0.6, py - u * 0.2); x.stroke(); }
    x.save(); x.translate(tx, ty); x.rotate(vent);
    for (var f = 0; f < 9; f++) {
      var a = -Math.PI * 1.02 + f * Math.PI * 0.255 + Math.sin(t * 1.5 + f) * 0.03, l = u * (6.5 + (f % 2) * 1.2);
      x.strokeStyle = f % 2 ? '#2f8a3f' : '#3fa04c'; x.lineWidth = u * 0.95;
      x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a) * l * 0.55, Math.sin(a) * l * 0.55 - u * 1.6, Math.cos(a) * l, Math.sin(a) * l + u * 1.4); x.stroke();
    }
    x.restore();
    return { x: tx - u * 1.5, y: ty - u * 1.2, r: u * 6 };
  }
  function cocos(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1400 : 1, chute = 0;
    if (k < 1) chute = Math.sin(k * Math.PI) * u * 2.5;
    [[-0.8, 0], [0.6, 0.15], [-0.1, 0.9]].forEach(function (p, i) {
      var cx = o.x + p[0] * u, cy = o.y + p[1] * u + (i === 2 ? chute : 0);
      var g = x.createRadialGradient(cx - u * 0.3, cy - u * 0.3, u * 0.1, cx, cy, u * 0.9); g.addColorStop(0, '#9c6b3c'); g.addColorStop(1, '#5a3a1e');
      x.fillStyle = g; ovale(x, cx, cy, u * 0.85, u * 0.8); x.fill();
    });
    return { x: o.x, y: o.y + u * 0.4, r: u * 2.8 };
  }
  function windsurf(x, o, t, e) {
    var u = o.s, dx = e.dx || 0, b = Math.sin(t * 1.6) * u * 0.25, pench = Math.sin(t * 0.9) * 0.05;
    x.save(); x.translate(o.x + dx, o.y + b);
    x.fillStyle = 'rgba(255,255,255,0.55)'; ovale(x, -u * 3, u * 0.6, u * 3 + Math.abs(dx) * 0.05, u * 0.35); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-u * 3.5, 0); x.quadraticCurveTo(0, u * 0.8, u * 3.6, -u * 0.2); x.quadraticCurveTo(0, u * 0.1, -u * 3.5, 0); x.fill();
    x.fillStyle = '#23b5d3'; x.fillRect(-u * 3, u * 0.05, u * 6, u * 0.18);
    x.rotate(pench);
    x.strokeStyle = '#555'; x.lineWidth = u * 0.25; x.beginPath(); x.moveTo(0, 0); x.lineTo(u * 0.3, -u * 9); x.stroke();
    var gv = x.createLinearGradient(0, -u * 9, u * 5, 0); gv.addColorStop(0, '#ff6b6b'); gv.addColorStop(0.5, '#f6c21c'); gv.addColorStop(1, '#ff9f43');
    x.fillStyle = gv; x.beginPath(); x.moveTo(u * 0.4, -u * 8.8); x.quadraticCurveTo(u * 4.5, -u * 5, u * 4.2, -u * 1); x.lineTo(u * 0.3, -u * 0.8); x.closePath(); x.fill();
    x.strokeStyle = '#333'; x.lineWidth = u * 0.15; x.beginPath(); x.moveTo(u * 0.3, -u * 4.5); x.lineTo(u * 3.8, -u * 3.6); x.stroke();
    x.restore();
    return { x: o.x + dx + u * 1.5, y: o.y - u * 4.2, r: u * 5.2 };
  }
  function vague(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1600 : 1, montee = k < 1 ? Math.sin(k * Math.PI) : 0;
    var av = (Math.sin(t * 0.8) * 0.5 + 0.5) * u * 1.6 + montee * u * 3;
    x.save();
    x.fillStyle = 'rgba(160,235,230,0.6)';
    x.beginPath(); x.moveTo(o.x - u * 12, o.y - u * 0.4);
    for (var i = 0; i <= 24; i++) { var q = i / 24, px = o.x - u * 12 + q * u * 24; x.lineTo(px, o.y + av * Math.sin(q * Math.PI) + Math.sin(q * 12 + t * 2) * u * 0.25); }
    x.lineTo(o.x + u * 12, o.y - u * 0.4); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = u * 0.55; x.lineCap = 'round';
    x.beginPath();
    for (i = 0; i <= 24; i++) { q = i / 24; px = o.x - u * 12 + q * u * 24; var py = o.y + av * Math.sin(q * Math.PI) + Math.sin(q * 12 + t * 2) * u * 0.25; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
    x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)';
    for (i = 0; i < 8; i++) { q = (i + 0.5) / 8; ovale(x, o.x - u * 12 + q * u * 24, o.y + av * Math.sin(q * Math.PI) - u * 0.3, u * 0.35, u * 0.25); x.fill(); }
    x.restore();
    return { x: o.x, y: o.y + u * 0.6, r: u * 4.5 };
  }
  function oursin(x, o, t, e) {
    var u = o.s, k = e.t0 ? Math.max(0, 1 - (Date.now() - e.t0) / 900) : 0, cx = o.x, cy = o.y - u * 2.6;
    x.save(); x.translate(cx, cy); x.rotate(Math.sin(t * 0.6) * 0.05 + k * 0.3);
    x.strokeStyle = '#2b1b3a'; x.lineWidth = u * 0.18; x.lineCap = 'round';
    for (var i = 0; i < 22; i++) { var a = Math.PI + i * Math.PI / 21, l = u * (1.8 + (i % 3) * 0.35 + k * 0.4); x.beginPath(); x.moveTo(Math.cos(a) * u * 0.8, Math.sin(a) * u * 0.6); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }
    var g = x.createRadialGradient(-u * 0.3, -u * 0.4, u * 0.1, 0, 0, u * 1.1); g.addColorStop(0, '#6a4a86'); g.addColorStop(1, '#2b1b3a');
    x.fillStyle = g; ovale(x, 0, 0, u * 1.15, u * 0.85); x.fill();
    x.restore();
    return { x: cx, y: cy - u * 0.6, r: u * 3 };
  }
  function etoileMer(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1000 : 1, rot = k < 1 ? Math.sin(k * Math.PI) * 1.2 : 0;
    x.save(); x.translate(o.x, o.y); x.rotate(-0.2 + rot);
    x.fillStyle = 'rgba(120,90,40,0.2)'; ovale(x, u * 0.2, u * 0.5, u * 2.4, u * 0.8); x.fill();
    var g = x.createRadialGradient(0, -u * 0.2, u * 0.2, 0, 0, u * 2.4); g.addColorStop(0, '#ffb36b'); g.addColorStop(1, '#e8613a');
    x.fillStyle = g; x.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? u * 0.9 : u * 2.4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.62); }
    x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,240,210,0.8)';
    for (i = 0; i < 5; i++) { var b = -Math.PI / 2 + i * Math.PI * 2 / 5; ovale(x, Math.cos(b) * u * 1.2, Math.sin(b) * u * 0.75, u * 0.16, u * 0.12); x.fill(); }
    x.restore();
    return { x: o.x, y: o.y, r: u * 3 };
  }
  function crabe(x, o, t, e) {
    var u = o.s, dx = e.dx || 0, pas = e.dx ? Math.sin(t * 18) * u * 0.25 : 0, pince = Math.sin(t * 3) * 0.15;
    x.save(); x.translate(o.x + dx, o.y);
    x.fillStyle = 'rgba(120,90,40,0.22)'; ovale(x, 0, u * 0.9, u * 2.6, u * 0.5); x.fill();
    x.strokeStyle = '#c8402e'; x.lineWidth = u * 0.3; x.lineCap = 'round';
    for (var i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-u * 1, u * 0.1 + i * u * 0.2); x.lineTo(-u * 2.3, u * 0.7 + i * u * 0.15 + (i % 2 ? pas : -pas)); x.moveTo(u * 1, u * 0.1 + i * u * 0.2); x.lineTo(u * 2.3, u * 0.7 + i * u * 0.15 + (i % 2 ? -pas : pas)); x.stroke(); }
    x.lineWidth = u * 0.35;
    x.beginPath(); x.moveTo(-u * 0.9, -u * 0.4); x.lineTo(-u * 1.9, -u * 1.5); x.moveTo(u * 0.9, -u * 0.4); x.lineTo(u * 1.9, -u * 1.5); x.stroke();
    x.fillStyle = '#e8574a';
    [-1, 1].forEach(function (s) { x.save(); x.translate(s * u * 2, -u * 1.7); x.rotate(s * (0.3 + pince)); ovale(x, 0, 0, u * 0.8, u * 0.55); x.fill(); x.fillStyle = '#f6e7c8'; x.beginPath(); x.moveTo(s * u * 0.2, -u * 0.1); x.lineTo(s * u * 0.9, -u * 0.35); x.lineTo(s * u * 0.5, u * 0.15); x.fill(); x.fillStyle = '#e8574a'; x.restore(); });
    var g = x.createLinearGradient(0, -u * 1, 0, u * 0.8); g.addColorStop(0, '#ff7a5a'); g.addColorStop(1, '#c8402e');
    x.fillStyle = g; ovale(x, 0, 0, u * 1.5, u * 0.95); x.fill();
    x.strokeStyle = '#c8402e'; x.lineWidth = u * 0.18; x.beginPath(); x.moveTo(-u * 0.4, -u * 0.8); x.lineTo(-u * 0.5, -u * 1.5); x.moveTo(u * 0.4, -u * 0.8); x.lineTo(u * 0.5, -u * 1.5); x.stroke();
    x.fillStyle = '#fff'; ovale(x, -u * 0.5, -u * 1.6, u * 0.3, u * 0.3); x.fill(); ovale(x, u * 0.5, -u * 1.6, u * 0.3, u * 0.3); x.fill();
    x.fillStyle = '#111'; ovale(x, -u * 0.45, -u * 1.6, u * 0.14, u * 0.14); x.fill(); ovale(x, u * 0.55, -u * 1.6, u * 0.14, u * 0.14); x.fill();
    x.strokeStyle = '#7a1f14'; x.lineWidth = u * 0.12; x.beginPath(); x.arc(0, -u * 0.1, u * 0.45, 0.2, Math.PI - 0.2); x.stroke();
    x.restore();
    return { x: o.x + dx, y: o.y - u * 0.5, r: u * 3 };
  }
  function chateau(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1400 : 1, drap = Math.sin(t * 7) * u * 0.3;
    x.save(); x.translate(o.x, o.y);
    x.fillStyle = 'rgba(120,90,40,0.22)'; ovale(x, 0, u * 0.4, u * 5, u * 0.8); x.fill();
    var g = x.createLinearGradient(0, -u * 6, 0, 0); g.addColorStop(0, '#f6dea2'); g.addColorStop(1, '#d6b16b');
    x.fillStyle = g;
    x.fillRect(-u * 4, -u * 2.4, u * 8, u * 2.6);
    x.fillRect(-u * 4.2, -u * 4.6, u * 2.2, u * 4.6); x.fillRect(u * 2, -u * 4.6, u * 2.2, u * 4.6); x.fillRect(-u * 1.3, -u * 5.6, u * 2.6, u * 3.4);
    [[-3.1, -4.6], [3.1, -4.6], [0, -5.6]].forEach(function (p) { for (var c = -1; c <= 1; c += 2) x.fillRect(p[0] * u + c * u * 0.55 - u * 0.3, p[1] * u - u * 0.6, u * 0.6, u * 0.6); });
    x.fillStyle = '#b8914f'; rr(x, -u * 0.8, -u * 1.6, u * 1.6, u * 1.8, u * 0.7); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(-u * 4, -u * 2.4, u * 8, u * 0.3);
    var hd = k < 1 ? Math.sin(k * Math.PI) * u * 1.5 : 0;
    x.strokeStyle = '#7a5530'; x.lineWidth = u * 0.2; x.beginPath(); x.moveTo(0, -u * 6.2); x.lineTo(0, -u * 8.6 - hd); x.stroke();
    x.fillStyle = '#e8574a'; x.beginPath(); x.moveTo(0, -u * 8.6 - hd); x.quadraticCurveTo(u * 1, -u * 8.3 - hd + drap, u * 2, -u * 8 - hd); x.lineTo(0, -u * 7.5 - hd); x.fill();
    /* petit seau à côté */
    x.fillStyle = '#23b5d3'; x.beginPath(); x.moveTo(u * 5, -u * 1.6); x.lineTo(u * 7, -u * 1.6); x.lineTo(u * 6.6, 0); x.lineTo(u * 5.4, 0); x.closePath(); x.fill();
    x.strokeStyle = '#1a8aa3'; x.lineWidth = u * 0.15; x.beginPath(); x.arc(u * 6, -u * 1.6, u * 1, Math.PI, 0); x.stroke();
    x.restore();
    return { x: o.x, y: o.y - u * 3, r: u * 4.5 };
  }
  function parasol(x, o, t, e) {
    var u = o.s, k = e.t0 ? Math.max(0, 1 - (Date.now() - e.t0) / 1200) : 0, rot = Math.sin(t * 1.1) * 0.02 + Math.sin(t * 10) * 0.08 * k;
    var hx = o.x, hy = o.y - u * 15;
    x.strokeStyle = '#f4f1ea'; x.lineWidth = u * 0.45; x.beginPath(); x.moveTo(o.x, o.y); x.lineTo(hx, hy); x.stroke();
    x.save(); x.translate(hx, hy); x.rotate(-0.08 + rot);
    var n = 8, R = u * 9;
    x.save(); x.scale(1, 0.48);
    for (var i = 0; i < n; i++) {
      var a0 = Math.PI + i * Math.PI / n, a1 = Math.PI + (i + 1) * Math.PI / n;
      x.fillStyle = i % 2 ? '#ffffff' : '#f07a5a';
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, a0, a1); x.closePath(); x.fill();
    }
    var gd = x.createLinearGradient(-R, 0, R, 0); gd.addColorStop(0, 'rgba(255,255,255,0.18)'); gd.addColorStop(0.6, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,0.14)');
    x.fillStyle = gd; x.beginPath(); x.moveTo(-R, 0); x.arc(0, 0, R, Math.PI, Math.PI * 2); x.closePath(); x.fill();
    x.restore();
    /* bord festonné */
    for (i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#f07a5a'; x.beginPath(); x.arc(-R + (i + 0.5) * 2 * R / n, 0, R / n, 0, Math.PI); x.fill(); }
    x.fillStyle = '#f6c21c'; ovale(x, 0, -R * 0.48, u * 0.5, u * 0.5); x.fill();
    x.restore();
    return { x: hx, y: hy - u * 2, r: u * 6 };
  }
  function lunettes(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 900 : 1, saut = k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * u * 0.8 : 0;
    x.save(); x.translate(o.x, o.y - saut); x.rotate(-0.1);
    x.strokeStyle = '#1d2b3a'; x.lineWidth = u * 0.3;
    x.beginPath(); x.moveTo(-u * 0.5, -u * 0.2); x.quadraticCurveTo(0, -u * 0.7, u * 0.5, -u * 0.2); x.stroke();
    x.beginPath(); x.moveTo(-u * 2.6, -u * 0.3); x.lineTo(-u * 3.4, -u * 0.9); x.moveTo(u * 2.6, -u * 0.3); x.lineTo(u * 3.4, -u * 0.9); x.stroke();
    [-1.5, 1.5].forEach(function (cx) {
      var g = x.createLinearGradient(0, -u * 1, 0, u * 0.8); g.addColorStop(0, '#2b4a63'); g.addColorStop(1, '#0f1c27');
      x.fillStyle = '#e8574a'; rr(x, cx * u - u * 1.2, -u * 0.9, u * 2.4, u * 1.7, u * 0.7); x.fill();
      x.fillStyle = g; rr(x, cx * u - u * 0.95, -u * 0.65, u * 1.9, u * 1.25, u * 0.55); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.5)'; ovale(x, cx * u - u * 0.4, -u * 0.35, u * 0.35, u * 0.15, -0.4); x.fill();
    });
    x.restore();
    return { x: o.x, y: o.y, r: u * 3 };
  }
  function glace(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 900 : 1, saut = k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * u * 0.8 : 0;
    x.save(); x.translate(o.x, o.y - saut); x.rotate(0.15);
    x.fillStyle = '#d99a4a'; x.beginPath(); x.moveTo(-u * 1.1, -u * 1.6); x.lineTo(u * 1.1, -u * 1.6); x.lineTo(0, u * 1.6); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(120,70,20,0.5)'; x.lineWidth = u * 0.12;
    x.beginPath(); x.moveTo(-u * 0.6, -u * 1.6); x.lineTo(u * 0.4, u * 0.5); x.moveTo(u * 0.6, -u * 1.6); x.lineTo(-u * 0.4, u * 0.5); x.stroke();
    x.fillStyle = '#ff9fc0'; ovale(x, 0, -u * 2.2, u * 1.3, u * 1.1); x.fill();
    x.fillStyle = '#fff3d6'; ovale(x, 0, -u * 3.5, u * 1.05, u * 0.95); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.6)'; ovale(x, -u * 0.4, -u * 3.8, u * 0.3, u * 0.2); x.fill();
    x.fillStyle = '#e8574a'; ovale(x, u * 0.1, -u * 4.5, u * 0.35, u * 0.35); x.fill();
    x.restore();
    return { x: o.x, y: o.y - u * 1.6, r: u * 3 };
  }
  function yoyo(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1600 : 1, fil = k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * u * 5 : 0;
    var cx = o.x, cy = o.y - fil;
    if (fil) { x.strokeStyle = '#f4f1ea'; x.lineWidth = u * 0.12; x.beginPath(); x.moveTo(cx, o.y - u * 6); x.lineTo(cx, cy); x.stroke(); }
    else { x.strokeStyle = '#f4f1ea'; x.lineWidth = u * 0.12; x.beginPath(); x.moveTo(cx + u * 1, cy); x.quadraticCurveTo(cx + u * 3, cy + u * 1, cx + u * 4, cy - u * 0.3); x.stroke(); }
    x.save(); x.translate(cx, cy); x.rotate(t * (fil ? 8 : 0.3));
    x.fillStyle = 'rgba(120,90,40,0.2)'; if (!fil) { ovale(x, 0, u * 0.9, u * 1.4, u * 0.3); x.fill(); }
    x.fillStyle = '#7d5bb0'; ovale(x, 0, 0, u * 1.3, u * 1.3); x.fill();
    x.fillStyle = '#b59ae0'; ovale(x, 0, 0, u * 0.8, u * 0.8); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, 0, 0, u * 0.25, u * 0.25); x.fill();
    x.fillStyle = '#f6c21c'; for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2; ovale(x, Math.cos(a) * u * 0.55, Math.sin(a) * u * 0.55, u * 0.12, u * 0.12); x.fill(); }
    x.restore();
    return { x: o.x, y: o.y - u * 0.5, r: u * 2.6 };
  }
  function ballon(x, o, t, e) {
    var u = o.s, k = e.t0 ? (Date.now() - e.t0) / 1500 : 1, saut = k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) * u * 6 * (1 - k) : 0, rot = (e.rot || 0) + (k < 1 ? (k - 1) * 6 : 0);
    var cx = o.x, cy = o.y - u * 2 - saut, r = u * 2;
    x.fillStyle = 'rgba(120,90,40,0.22)'; ovale(x, cx, o.y, r * (1 - saut / (u * 12)), r * 0.25); x.fill();
    x.save(); x.translate(cx, cy); x.rotate(rot);
    var cols = ['#ff6b6b', '#ffffff', '#f6c21c', '#ffffff', '#23b5d3', '#ffffff'];
    for (var i = 0; i < 6; i++) { x.fillStyle = cols[i]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, i * Math.PI / 3, (i + 1) * Math.PI / 3); x.closePath(); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,0.4)'; ovale(x, -r * 0.35, -r * 0.4, r * 0.3, r * 0.18, -0.5); x.fill();
    x.restore();
    return { x: cx, y: cy, r: u * 3 };
  }

  function placeLettrePlage(id, b, u) {
    switch (id) {
      case 'palmier': return [b.x - u * 5, b.y - u * 3, 0.85];
      case 'coco': return [b.x + u * 4, b.y + u * 1, 0.7];
      case 'windsurf': return [b.x + u * 6, b.y - u * 2, 0.8];
      case 'vague': return [b.x - u * 6, b.y - u * 3, 0.75];
      case 'oursin': return [b.x, b.y - u * 4.5, 0.7];
      case 'etoile': return [b.x + u * 4.5, b.y - u * 1.5, 0.7];
      case 'crabe': return [b.x, b.y - u * 4.5, 0.7];
      case 'sable': return [b.x - u * 6, b.y - u * 2, 0.8];
      case 'parasol': return [b.x, b.y - u * 5, 0.8];
      case 'lunettes': return [b.x - u * 1.5, b.y - u * 4, 0.65];
      case 'glace': return [b.x + u * 3.5, b.y - u * 3.5, 0.65];
      case 'yoyo': return [b.x - u * 3.6, b.y - u * 2.6, 0.65];
      case 'ballon': return [b.x - u * 4, b.y - u * 4, 0.7];
    }
    return [b.x, b.y - u * 4, 0.7];
  }
  var ACTIONS_PLAGE = ['palmier', 'coco', 'vague', 'oursin', 'etoile', 'sable', 'parasol', 'lunettes', 'glace', 'yoyo', 'ballon'];
  function dessinerPlage(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.plage, bo = {};
    if (pan.anim) { var kp = Math.min(1, (Date.now() - pan.anim.t0) / pan.anim.duree); pan.x = lerp(pan.anim.de, pan.anim.a, adoucir(kp)); if (kp >= 1) pan.anim = null; }
    ctx.save(); ctx.translate(-pan.x, 0);
    ctx.drawImage(caches.plageFond, 0, 0, PW, H);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (var i = 0; i < 16; i++) { var ry = lerp(C.phz + u * 1.5, C.rive - u * 2, (i * 0.37) % 1), rx = ((i * 131 + t * (7 + i)) % (PW + 60)) - 30; ctx.fillRect(rx, ry, u * (1 + (ry - C.phz) / (C.rive - C.phz) * 3), 1.5); }
    /* des frégates planent au-dessus de la baie (décor) */
    for (var fg = 0; fg < 3; fg++) {
      var fa = t * (0.12 + fg * 0.03) + fg * 2.1, fx = PW * (0.3 + fg * 0.22) + Math.cos(fa) * u * 10, fy = C.phz * (0.35 + fg * 0.12) + Math.sin(fa) * u * 3, fk = u * (1.1 - fg * 0.2), bat = Math.sin(t * 2 + fg) * 0.15;
      ctx.strokeStyle = '#2a2d33'; ctx.lineWidth = Math.max(1.2, fk * 0.35); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(fx - fk * 4, fy - fk * (0.6 + bat)); ctx.lineTo(fx - fk * 1.6, fy - fk * 0.2); ctx.lineTo(fx, fy + fk * 0.3); ctx.lineTo(fx + fk * 1.6, fy - fk * 0.2); ctx.lineTo(fx + fk * 4, fy - fk * (0.6 + bat)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx, fy + fk * 0.3); ctx.lineTo(fx - fk * 0.4, fy + fk * 1.6); ctx.moveTo(fx, fy + fk * 0.3); ctx.lineTo(fx + fk * 0.4, fy + fk * 1.6); ctx.stroke();
    }
    function a(id) { return anims[id] || (anims[id] = {}); }
    bo.windsurf = windsurf(ctx, o.windsurf, t, a('windsurf'));
    bo.oursin = oursin(ctx, o.oursin, t, a('oursin'));
    bo.vague = vague(ctx, o.vague, t, a('vague'));
    bo.etoile = etoileMer(ctx, o.etoile, t, a('etoile'));
    bo.palmier = palmierPlage(ctx, o.palmier, t, a('palmier'));
    bo.coco = cocos(ctx, o.coco, t, a('coco'));
    bo.crabe = crabe(ctx, o.crabe, t, a('crabe'));
    bo.sable = chateau(ctx, o.sable, t, a('sable'));
    bo.parasol = parasol(ctx, o.parasol, t, a('parasol'));
    bo.lunettes = lunettes(ctx, o.lunettes, t, a('lunettes'));
    bo.glace = glace(ctx, o.glace, t, a('glace'));
    bo.yoyo = yoyo(ctx, o.yoyo, t, a('yoyo'));
    bo.ballon = ballon(ctx, o.ballon, t, a('ballon'));
    var lettres = lettresCachees(cachettesPlage(), bo, placeLettrePlage, u, t);
    familleScene(u, t);
    lettres.forEach(function (l) { cibles.unshift({ type: 'lettre', id: l.c, objet: l.id, x: l.x, y: l.y, r: l.taille * 0.9 }); });
    var ordre = ['lunettes', 'glace', 'yoyo', 'coco', 'etoile', 'crabe', 'oursin', 'ballon', 'sable', 'windsurf', 'vague', 'parasol', 'palmier'];
    ordre.forEach(function (id) { var b = bo[id]; if (b) cibles.push({ type: 'objet', id: id, x: b.x, y: b.y, r: b.r }); });
    ctx.restore();
    if (pan.x) cibles.forEach(function (c) { c.x -= pan.x; });
    if (pan.max > 0) {
      var fa = 0.35 + 0.25 * Math.sin(t * 3);
      if (pan.x > 4) fleche(u * 4, H * 0.5, -1, fa);
      if (pan.x < pan.max - 4) fleche(W - u * 4, H * 0.5, 1, fa);
    }
  }


  /* ===================== Outils communs aux lieux suivants ===================== */
  /* Un objet qui fait un petit saut quand on le touche. dessin(x, u, t, k) dessine autour de (0, 0) = point de pose. */
  function objetSaute(id, o, dessin, cy, r, ombre) {
    var e = anims[id] || (anims[id] = {}), u = o.s, k = e.t0 ? (Date.now() - e.t0) / 900 : 1, hop = 0, sq = 1;
    if (k < 1) { hop = Math.sin(k * Math.PI) * u * 1.6; sq = 1 + Math.sin(k * Math.PI * 2) * 0.06; } else k = 1;
    if (ombre) { ctx.fillStyle = 'rgba(70,45,20,0.18)'; ovale(ctx, o.x, o.y, ombre * u * (1 - hop / (u * 5)), ombre * u * 0.28); ctx.fill(); }
    ctx.save(); ctx.translate(o.x, o.y - hop); ctx.scale(2 - sq, sq);
    dessin(ctx, u, temps, k);
    ctx.restore();
    return { x: o.x, y: o.y + cy * u - hop, r: r * u };
  }
  /* Un éclat doré autour d'un objet fixe qu'on vient de toucher */
  function eclat(id, b, u) {
    var e = anims[id];
    if (!e || !e.t0) return;
    var k = (Date.now() - e.t0) / 700;
    if (k < 1) { ctx.strokeStyle = 'rgba(255,240,170,' + (1 - k) + ')'; ctx.lineWidth = u * 0.5; ovale(ctx, b.x, b.y, b.r * (0.6 + k * 0.6), b.r * (0.5 + k * 0.5)); ctx.stroke(); }
    else e.t0 = 0;
  }
  function cachettesDe(lieu) {
    var D = window.ILE_DATA, m = {};
    if (D && D.cachettes) D.cachettes(lieu).forEach(function (c) { m[c.objet] = c.lettre; });
    return m;
  }
  function lettreAuDessus(b, u) { return [b.x, b.y - b.r - u * 2.4, 0.66]; }
  function panScene(dessinFond) {
    if (pan.anim) { var kp = Math.min(1, (Date.now() - pan.anim.t0) / pan.anim.duree); pan.x = lerp(pan.anim.de, pan.anim.a, adoucir(kp)); if (kp >= 1) pan.anim = null; }
    ctx.save(); ctx.translate(-pan.x, 0);
    ctx.drawImage(dessinFond, 0, 0, PW, H);
  }
  function finScene(bo, cache, place, ordre, u, t) {
    var lettres = lettresCachees(cache, bo, place, u, t);
    familleScene(u, t);
    lettres.forEach(function (l) { cibles.unshift({ type: 'lettre', id: l.c, objet: l.id, x: l.x, y: l.y, r: l.taille * 0.9 }); });
    ordre.forEach(function (id) { var b = bo[id]; if (b) cibles.push({ type: 'objet', id: id, x: b.x, y: b.y, r: b.r }); });
    ctx.restore();
    if (pan.x) cibles.forEach(function (c) { c.x -= pan.x; });
    if (pan.max > 0) {
      var fa = 0.35 + 0.25 * Math.sin(t * 3);
      if (pan.x > 4) fleche(u * 4, H * 0.5, -1, fa);
      if (pan.x < pan.max - 4) fleche(W - u * 4, H * 0.5, 1, fa);
    }
  }

  /* ===================== Le restaurant de Grand-Case (un « lolo ») ===================== */
  /* Une terrasse en bois face à la baie et au Rocher Créole. Au fond, le comptoir avec le grill (un demi-baril) et les fruits;
     devant, la table avec sa nappe en madras. */
  var cacheResto = null;
  function cachettesResto() { return cacheResto || (cacheResto = cachettesDe('restaurant')); }
  function geomResto() {
    var u = C.u;
    C.rcpt = H * 0.44; C.rtab = H * 0.655;
    var c = C.rcpt - u * 0.2, tb = C.rtab;
    C.resto = {
      langouste: { x: PW * 0.115, y: c - u * 4.6, s: u * 1.1 },
      homard: { x: PW * 0.245, y: c - u * 4.6, s: u * 1.1 },
      ananas: { x: PW * 0.37, y: c, s: u * 1.25 },
      mangue: { x: PW * 0.445, y: c - u * 0.9, s: u * 1.25 },
      banane: { x: PW * 0.51, y: c - u * 0.9, s: u * 1.25 },
      orange: { x: PW * 0.575, y: c, s: u * 1.25 },
      kiwi: { x: PW * 0.645, y: c, s: u * 1.25 },
      jus: { x: PW * 0.735, y: c, s: u * 1.25 },
      glacon: { x: PW * 0.85, y: c, s: u * 1.25 },
      quiche: { x: PW * 0.535, y: tb, s: u * 1.25 },
      gateau: { x: PW * 0.635, y: tb, s: u * 1.25 },
      zero: { x: PW * 0.735, y: tb, s: u * 1.25 },
      fourchette: { x: PW * 0.795, y: tb + u * 0.2, s: u * 1.25 },
      dessert: { x: PW * 0.865, y: tb, s: u * 1.25 },
      yaourt: { x: PW * 0.94, y: tb, s: u * 1.25 },
      table: { x: PW * 0.73, y: tb + H * 0.06, s: u * 1.25 }
    };
  }
  function construireResto() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(41), cpt = C.rcpt, tb = C.rtab, mer = H * 0.235, rampe = H * 0.345;
    /* ciel de fin d'après-midi */
    var g = x.createLinearGradient(0, 0, 0, mer); g.addColorStop(0, '#5aaee8'); g.addColorStop(0.7, '#bfe3f4'); g.addColorStop(1, '#fde9c4');
    x.fillStyle = g; x.fillRect(0, 0, PW, mer + 2);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    [[0.18, 0.11, 3.2], [0.62, 0.08, 2.4], [0.86, 0.15, 2.8]].forEach(function (n) { for (var j = 0; j < 4; j++) { ovale(x, PW * n[0] + (j - 1.5) * u * n[2] * 0.7, H * n[1] + (j % 2) * u * 0.4, u * n[2] * 0.8, u * n[2] * 0.45); x.fill(); } });
    /* la baie de Grand-Case et le Rocher Créole au large */
    var gm = x.createLinearGradient(0, mer, 0, rampe); gm.addColorStop(0, '#1f87b8'); gm.addColorStop(1, '#4cc6d6');
    x.fillStyle = gm; x.fillRect(0, mer, PW, rampe - mer + u);
    x.fillStyle = '#6f6a5e'; x.beginPath(); x.moveTo(PW * 0.66, mer + 1); x.quadraticCurveTo(PW * 0.69, mer - u * 3.2, PW * 0.715, mer - u * 2.6); x.quadraticCurveTo(PW * 0.74, mer - u * 3, PW * 0.77, mer + 1); x.closePath(); x.fill();
    x.fillStyle = '#6f9a5c'; ovale(x, PW * 0.712, mer - u * 2.4, u * 2.2, u * 0.7); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(0, mer, PW, Math.max(1, u * 0.15));
    x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1.2;
    for (i = 0; i < 40; i++) { var wy = lerp(mer + u, rampe - u * 0.5, rnd()), wl = u * (0.8 + rnd() * 1.5), wx = rnd() * PW; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + wl, wy); x.stroke(); }
    /* un petit voilier au loin */
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(PW * 0.3, mer + u * 1.2); x.lineTo(PW * 0.3, mer - u * 2.2); x.lineTo(PW * 0.3 + u * 1.6, mer + u * 0.9); x.closePath(); x.fill();
    x.fillStyle = '#3b4b5c'; x.fillRect(PW * 0.3 - u * 1.2, mer + u * 1.1, u * 3, u * 0.4);
    /* la rampe de la terrasse */
    x.fillStyle = '#9b6a3e'; x.fillRect(0, rampe - u * 0.9, PW, u * 0.9);
    x.fillStyle = '#7d522c'; for (i = 0; i < PW / (u * 3.2); i++) x.fillRect(i * u * 3.2, rampe, u * 0.7, cpt - rampe);
    x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(0, rampe - u * 0.9, PW, u * 0.25);
    /* le toit de feuilles de palmier, avec sa poutre */
    x.fillStyle = '#6b4424'; x.fillRect(0, 0, PW, H * 0.035);
    for (i = 0; i < PW / (u * 0.9); i++) {
      var fx = i * u * 0.9 + rnd() * u * 0.4, fl = u * (3 + rnd() * 2.5);
      x.strokeStyle = ['#b98d4a', '#a37a3c', '#c9a15c'][i % 3]; x.lineWidth = u * 0.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(fx, H * 0.03); x.quadraticCurveTo(fx + u * 0.4, H * 0.03 + fl * 0.6, fx + u * 0.2, H * 0.03 + fl); x.stroke();
    }
    /* le comptoir au fond */
    var gc = x.createLinearGradient(0, cpt, 0, H * 0.58); gc.addColorStop(0, '#a36b3d'); gc.addColorStop(1, '#7a4c27');
    x.fillStyle = gc; x.fillRect(0, cpt, PW, H * 0.58 - cpt);
    x.strokeStyle = 'rgba(60,35,15,0.35)'; x.lineWidth = 1;
    for (i = 0; i < PW / (u * 2.4); i++) { x.beginPath(); x.moveTo(i * u * 2.4, cpt + u); x.lineTo(i * u * 2.4, H * 0.58); x.stroke(); }
    x.fillStyle = '#c8935c'; x.fillRect(0, cpt - u * 0.5, PW, u * 1.2);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, cpt - u * 0.5, PW, u * 0.3);
    /* le grill : un demi-baril noir sur ses pattes, braises rouges */
    var gx0 = PW * 0.05, gx1 = PW * 0.31, gy = cpt - u * 4.4;
    x.fillStyle = '#2b2b2e'; x.fillRect(gx0 + u, gy + u * 2, u * 0.6, cpt - gy - u * 2); x.fillRect(gx1 - u * 1.6, gy + u * 2, u * 0.6, cpt - gy - u * 2);
    x.fillStyle = '#2f3035'; x.beginPath(); x.moveTo(gx0, gy); x.lineTo(gx1, gy); x.quadraticCurveTo(gx1, gy + u * 3, (gx0 + gx1) / 2, gy + u * 3); x.quadraticCurveTo(gx0, gy + u * 3, gx0, gy); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(gx0 + u, gy + u * 0.5, gx1 - gx0 - u * 2, u * 0.3);
    var gb = x.createLinearGradient(0, gy - u * 0.5, 0, gy + u * 0.3); gb.addColorStop(0, '#ff7a2a'); gb.addColorStop(1, '#8c1f0e');
    x.fillStyle = gb; x.fillRect(gx0 + u * 0.3, gy - u * 0.4, gx1 - gx0 - u * 0.6, u * 0.6);
    x.strokeStyle = '#8b8d92'; x.lineWidth = Math.max(1, u * 0.15);
    for (i = 0; i <= 14; i++) { var lx = lerp(gx0, gx1, i / 14); x.beginPath(); x.moveTo(lx, gy - u * 0.4); x.lineTo(lx, gy + u * 0.1); x.stroke(); }
    x.beginPath(); x.moveTo(gx0, gy - u * 0.4); x.lineTo(gx1, gy - u * 0.4); x.stroke();
    /* le panier de fruits (la mangue et les bananes sont dedans) */
    var pk = PW * 0.478;
    x.fillStyle = '#b27a3a'; x.beginPath(); x.moveTo(pk - u * 5, cpt - u * 2); x.lineTo(pk + u * 5, cpt - u * 2); x.lineTo(pk + u * 4, cpt); x.lineTo(pk - u * 4, cpt); x.closePath(); x.fill();
    x.strokeStyle = '#8a5a26'; x.lineWidth = Math.max(1, u * 0.2);
    for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(pk - u * (4.8 - i * 0.3), cpt - u * (1.5 - i * 0.6)); x.lineTo(pk + u * (4.8 - i * 0.3), cpt - u * (1.5 - i * 0.6)); x.stroke(); }
    x.fillStyle = '#c99252'; x.fillRect(pk - u * 5.2, cpt - u * 2.3, u * 10.4, u * 0.5);
    /* la planche à découper du kiwi et l'assiette de l'igloo */
    x.fillStyle = '#d8a86c'; rr(x, PW * 0.645 - u * 2.6, cpt - u * 0.7, u * 5.2, u * 0.7, u * 0.3); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, PW * 0.85, cpt - u * 0.2, u * 3.2, u * 0.7); x.fill();
    x.strokeStyle = '#d6dde3'; x.lineWidth = 1; ovale(x, PW * 0.85, cpt - u * 0.25, u * 2.3, u * 0.45); x.stroke();
    /* le plancher de la terrasse */
    var gp = x.createLinearGradient(0, H * 0.58, 0, H); gp.addColorStop(0, '#b98a58'); gp.addColorStop(1, '#d7a86f');
    x.fillStyle = gp; x.fillRect(0, H * 0.58, PW, H * 0.42);
    x.strokeStyle = 'rgba(90,55,25,0.3)'; x.lineWidth = 1.2;
    for (i = 0; i < 9; i++) { var py = H * 0.58 + Math.pow(i / 9, 1.5) * H * 0.42; x.beginPath(); x.moveTo(0, py); x.lineTo(PW, py); x.stroke(); }
    for (i = -6; i < 26; i++) { x.beginPath(); x.moveTo(PW * (i / 20), H * 0.58); x.lineTo(PW * (0.5 + (i / 20 - 0.5) * 1.8), H); x.stroke(); }
    /* la table : nappe en madras (le tissu à carreaux des Antilles) */
    var t0 = PW * 0.47, t1 = PW * 0.995, fr = tb + u * 0.6, bas = tb + H * 0.11;
    x.fillStyle = 'rgba(70,40,15,0.25)'; ovale(x, (t0 + t1) / 2, H * 0.875, (t1 - t0) * 0.55, u * 1.6); x.fill();
    x.fillStyle = '#6b4424'; x.fillRect(t0 + u * 1.5, bas - u, u * 1.2, H * 0.875 - bas + u); x.fillRect(t1 - u * 2.7, bas - u, u * 1.2, H * 0.875 - bas + u);
    x.fillStyle = '#f4eee0'; x.beginPath(); x.moveTo(t0 + u * 1.5, tb - u * 1.8); x.lineTo(t1 - u * 1.5, tb - u * 1.8); x.lineTo(t1, fr); x.lineTo(t0, fr); x.closePath(); x.fill();
    x.save(); x.beginPath(); x.rect(t0, fr, t1 - t0, bas - fr); x.clip();
    x.fillStyle = '#e8b62c'; x.fillRect(t0, fr, t1 - t0, bas - fr);
    var cs = u * 2.2;
    for (i = 0; i * cs < t1 - t0; i++) { x.fillStyle = i % 3 === 0 ? 'rgba(200,40,40,0.75)' : (i % 3 === 1 ? 'rgba(40,140,70,0.45)' : 'rgba(240,120,30,0.4)'); x.fillRect(t0 + i * cs, fr, cs * 0.55, bas - fr); }
    for (i = 0; i * cs < bas - fr; i++) { x.fillStyle = i % 2 ? 'rgba(200,40,40,0.5)' : 'rgba(255,255,255,0.25)'; x.fillRect(t0, fr + i * cs, t1 - t0, cs * 0.45); }
    x.restore();
    x.strokeStyle = 'rgba(120,70,20,0.4)'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(t0, bas); for (i = 0; i <= 30; i++) x.lineTo(lerp(t0, t1, i / 30), bas + (i % 2) * u * 0.5); x.stroke();
    caches.restoFond = t.c;
  }

  /* --- les objets du restaurant, dessinés autour de leur point de pose --- */
  function dLangouste(x, u, t, k) {
    var ag = Math.sin(t * 3) * 0.15 + (k < 1 ? Math.sin(k * Math.PI * 6) * 0.3 : 0);
    x.strokeStyle = '#c4471f'; x.lineWidth = u * 0.22; x.lineCap = 'round';
    for (var a = 0; a < 2; a++) { x.beginPath(); x.moveTo(-u * 2.6, -u * 1.4); x.quadraticCurveTo(-u * 5, -u * (3.5 + a) + ag * u, -u * (7.5 - a), -u * (1.5 + a * 1.4) + ag * u * 2); x.stroke(); }
    x.lineWidth = u * 0.18; for (a = 0; a < 4; a++) { x.beginPath(); x.moveTo(-u * (1.6 - a * 0.7), -u * 0.6); x.lineTo(-u * (2 - a * 0.7), u * 0.1); x.stroke(); }
    for (a = 0; a < 5; a++) { var tx = u * (0.6 + a * 0.75), ty = -u * (0.95 - a * 0.05); x.fillStyle = a % 2 ? '#d9572b' : '#e8673a'; ovale(x, tx, ty, u * 0.6, u * (0.85 - a * 0.08)); x.fill(); }
    x.fillStyle = '#c4471f'; x.beginPath(); x.moveTo(u * 4, -u * 0.8); x.lineTo(u * 5.2, -u * 1.7); x.lineTo(u * 5.2, u * 0.1); x.closePath(); x.fill();
    var g = x.createLinearGradient(0, -u * 2.2, 0, 0); g.addColorStop(0, '#f08048'); g.addColorStop(1, '#b8401c');
    x.fillStyle = g; ovale(x, -u * 1, -u * 1.1, u * 2, u * 1.15); x.fill();
    x.fillStyle = '#ffd2b0'; for (a = 0; a < 6; a++) { ovale(x, -u * (2.2 - a * 0.5), -u * (1.6 + (a % 2) * 0.3), u * 0.12, u * 0.12); x.fill(); }
    x.fillStyle = '#1b1b1b'; ovale(x, -u * 2.6, -u * 1.5, u * 0.22, u * 0.22); x.fill();
  }
  function dHomard(x, u, t, k) {
    var pince = 0.25 + Math.sin(t * 2) * 0.08 + (k < 1 ? Math.abs(Math.sin(k * Math.PI * 4)) * 0.4 : 0);
    var g = x.createLinearGradient(0, -u * 2.2, 0, 0); g.addColorStop(0, '#e04a2c'); g.addColorStop(1, '#9e2414');
    for (var a = 0; a < 5; a++) { x.fillStyle = a % 2 ? '#c8321f' : '#d8402a'; ovale(x, u * (0.8 + a * 0.7), -u * (0.85 - a * 0.04), u * 0.6, u * (0.8 - a * 0.08)); x.fill(); }
    x.fillStyle = '#b52c1a'; x.beginPath(); x.moveTo(u * 4.1, -u * 0.8); x.lineTo(u * 5.1, -u * 1.6); x.lineTo(u * 5.1, 0); x.closePath(); x.fill();
    x.fillStyle = g; ovale(x, -u * 0.5, -u * 1, u * 1.8, u * 1.05); x.fill();
    x.strokeStyle = '#b52c1a'; x.lineWidth = u * 0.5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 1.6, -u * 1.2); x.lineTo(-u * 2.8, -u * 2.1); x.stroke();
    x.save(); x.translate(-u * 3.4, -u * 2.4);
    x.fillStyle = '#d23a22'; x.save(); x.rotate(-pince); ovale(x, -u * 1.2, -u * 0.3, u * 1.4, u * 0.6); x.fill(); x.restore();
    x.save(); x.rotate(pince); ovale(x, -u * 1.2, u * 0.3, u * 1.4, u * 0.55); x.fill(); x.restore();
    x.restore();
    x.strokeStyle = '#c8321f'; x.lineWidth = u * 0.15; x.beginPath(); x.moveTo(-u * 2, -u * 1.6); x.quadraticCurveTo(-u * 3.5, -u * 4.4, -u * 5.5, -u * 4.2); x.stroke();
    x.fillStyle = '#1b1b1b'; ovale(x, -u * 1.9, -u * 1.5, u * 0.2, u * 0.2); x.fill();
  }
  function dAnanas(x, u, t, k) {
    var g = x.createLinearGradient(-u * 1.4, 0, u * 1.4, 0); g.addColorStop(0, '#c9832a'); g.addColorStop(0.5, '#f0bb48'); g.addColorStop(1, '#b8701f');
    x.fillStyle = g; ovale(x, 0, -u * 2, u * 1.45, u * 2); x.fill();
    x.save(); ovale(x, 0, -u * 2, u * 1.45, u * 2); x.clip();
    x.strokeStyle = 'rgba(120,70,10,0.55)'; x.lineWidth = Math.max(1, u * 0.12);
    for (var i = -6; i <= 6; i++) { x.beginPath(); x.moveTo(i * u * 0.6 - u * 2, -u * 4.2); x.lineTo(i * u * 0.6 + u * 2, 0); x.stroke(); x.beginPath(); x.moveTo(i * u * 0.6 + u * 2, -u * 4.2); x.lineTo(i * u * 0.6 - u * 2, 0); x.stroke(); }
    x.restore();
    var v = Math.sin(t * 1.3) * 0.05 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.15 : 0);
    x.save(); x.translate(0, -u * 3.8); x.rotate(v);
    [-0.7, -0.35, 0, 0.35, 0.7, -0.15, 0.2].forEach(function (a, j) {
      x.fillStyle = j % 2 ? '#2f8a3f' : '#4aa04f';
      var l = u * (j < 5 ? 2.6 : 1.8) * (1 - Math.abs(a) * 0.3);
      x.beginPath(); x.moveTo(-u * 0.25, 0); x.lineTo(Math.sin(a) * l, -Math.cos(a) * l); x.lineTo(u * 0.25, 0); x.closePath(); x.fill();
    });
    x.restore();
  }
  function dMangue(x, u, t, k) {
    var g = x.createLinearGradient(-u * 1.6, -u * 1.8, u * 1.6, 0); g.addColorStop(0, '#d8402a'); g.addColorStop(0.5, '#f2a33a'); g.addColorStop(1, '#8cb43a');
    x.fillStyle = g; ovale(x, 0, -u * 1, u * 1.7, u * 1.15, -0.25); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.3)'; ovale(x, -u * 0.6, -u * 1.5, u * 0.5, u * 0.25, -0.4); x.fill();
    x.strokeStyle = '#5a3a1e'; x.lineWidth = u * 0.18; x.beginPath(); x.moveTo(u * 1.1, -u * 1.9); x.lineTo(u * 1.4, -u * 2.4); x.stroke();
    x.fillStyle = '#3f9a45'; ovale(x, u * 1.9, -u * 2.4, u * 0.7, u * 0.28, -0.3); x.fill();
  }
  function dBanane(x, u, t, k) {
    for (var i = 0; i < 3; i++) {
      x.save(); x.rotate(-0.35 + i * 0.3);
      x.strokeStyle = i === 1 ? '#f3d23a' : '#e9c22a'; x.lineWidth = u * 0.95; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-u * 0.2, -u * 0.2); x.quadraticCurveTo(-u * 2.2, -u * 1.3, -u * 1.6, -u * 3.2); x.stroke();
      x.strokeStyle = 'rgba(140,100,20,0.4)'; x.lineWidth = u * 0.15; x.beginPath(); x.moveTo(-u * 0.5, -u * 0.5); x.quadraticCurveTo(-u * 1.8, -u * 1.3, -u * 1.4, -u * 2.9); x.stroke();
      x.restore();
    }
    x.fillStyle = '#6b5420'; ovale(x, 0, -u * 0.1, u * 0.45, u * 0.35); x.fill();
  }
  function dOrange(x, u, t, k) {
    var g = x.createRadialGradient(-u * 0.4, -u * 1.7, u * 0.2, 0, -u * 1.3, u * 1.4); g.addColorStop(0, '#ffc25a'); g.addColorStop(1, '#e8771a');
    x.fillStyle = g; ovale(x, 0, -u * 1.3, u * 1.35, u * 1.3); x.fill();
    x.fillStyle = 'rgba(190,90,10,0.35)'; for (var i = 0; i < 9; i++) { ovale(x, Math.cos(i * 2.1) * u * 0.8, -u * 1.3 + Math.sin(i * 2.1) * u * 0.7, u * 0.07, u * 0.07); x.fill(); }
    x.fillStyle = '#3f9a45'; ovale(x, u * 0.45, -u * 2.65, u * 0.6, u * 0.25, -0.4); x.fill();
  }
  function dKiwi(x, u, t, k) {
    var g = x.createRadialGradient(-u * 1.2, -u * 1.5, u * 0.2, -u * 1, -u * 1.2, u * 1.6); g.addColorStop(0, '#a07a48'); g.addColorStop(1, '#6e5230');
    x.fillStyle = g; ovale(x, -u * 1, -u * 1.15, u * 1.4, u * 1.05); x.fill();
    x.fillStyle = 'rgba(60,40,20,0.35)'; for (var i = 0; i < 20; i++) x.fillRect(-u * 2 + (i * 37 % 20) / 10 * u, -u * 2 + (i * 13 % 18) / 10 * u, 1, 1);
    x.fillStyle = '#6e5230'; ovale(x, u * 1.3, -u * 1.1, u * 1.25, u * 1.1); x.fill();
    var gv = x.createRadialGradient(u * 1.3, -u * 1.1, u * 0.1, u * 1.3, -u * 1.1, u * 1.1); gv.addColorStop(0, '#f4f7d0'); gv.addColorStop(0.3, '#b6d84a'); gv.addColorStop(1, '#6fae2a');
    x.fillStyle = gv; ovale(x, u * 1.3, -u * 1.1, u * 1.08, u * 0.95); x.fill();
    x.fillStyle = '#1e1e12'; for (i = 0; i < 12; i++) { var a = i * Math.PI / 6; ovale(x, u * 1.3 + Math.cos(a) * u * 0.5, -u * 1.1 + Math.sin(a) * u * 0.43, u * 0.08, u * 0.13, a); x.fill(); }
  }
  function dJus(x, u, t, k) {
    var niv = k < 1 ? Math.sin(k * Math.PI) * u * 0.6 : 0;
    x.fillStyle = 'rgba(220,240,250,0.55)'; x.beginPath(); x.moveTo(-u * 1.6, -u * 5); x.lineTo(u * 1.4, -u * 5); x.lineTo(u * 1.7, 0); x.lineTo(-u * 1.9, 0); x.closePath(); x.fill();
    var g = x.createLinearGradient(0, -u * 4, 0, 0); g.addColorStop(0, '#ffc23a'); g.addColorStop(1, '#f08a1c');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 1.75, -u * 3.6 - niv); x.quadraticCurveTo(0, -u * 3.3 - niv, u * 1.55, -u * 3.6 - niv); x.lineTo(u * 1.65, -u * 0.15); x.lineTo(-u * 1.85, -u * 0.15); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(200,225,240,0.9)'; x.lineWidth = u * 0.35; x.beginPath(); x.moveTo(u * 1.5, -u * 4.2); x.quadraticCurveTo(u * 3, -u * 3.8, u * 1.65, -u * 1.5); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(-u * 1.2, -u * 4.6, u * 0.35, u * 4);
    /* le verre et sa paille */
    x.fillStyle = 'rgba(220,240,250,0.6)'; x.fillRect(u * 2.4, -u * 2.6, u * 1.6, u * 2.6);
    x.fillStyle = '#ffb02e'; x.fillRect(u * 2.5, -u * 2, u * 1.4, u * 1.9);
    x.strokeStyle = '#e8508a'; x.lineWidth = u * 0.2; x.beginPath(); x.moveTo(u * 3.4, -u * 1); x.lineTo(u * 3.7, -u * 3.6); x.lineTo(u * 4.3, -u * 3.9); x.stroke();
  }
  function dIgloo(x, u, t, k) {
    var fond = 0.5 + Math.sin(t * 0.7) * 0.5;
    x.fillStyle = 'rgba(160,210,235,0.5)'; ovale(x, u * 1.9, -u * 0.15, u * 0.7 + fond * u * 0.3, u * 0.2); x.fill();
    var rangs = [[-2.2, 2.2, 5], [-1.8, 1.8, 4], [-1.2, 1.2, 3], [-0.5, 0.5, 1]];
    rangs.forEach(function (r, j) {
      var y = -u * (0.95 + j * 0.95), w = (r[1] - r[0]) * u / r[2];
      for (var i = 0; i < r[2]; i++) {
        var bx = r[0] * u + i * w;
        x.fillStyle = (i + j) % 2 ? '#dff2fb' : '#c6e6f6'; rr(x, bx + u * 0.05, y, w - u * 0.1, u * 0.9, u * 0.22); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(bx + u * 0.2, y + u * 0.12, w * 0.4, u * 0.15);
      }
    });
    x.fillStyle = '#7fb6d2'; x.beginPath(); x.moveTo(-u * 0.55, 0); x.lineTo(-u * 0.55, -u * 0.7); x.arc(0, -u * 0.7, u * 0.55, Math.PI, 0); x.lineTo(u * 0.55, 0); x.closePath(); x.fill();
    x.fillStyle = 'rgba(140,200,230,0.8)'; var gy = -u * 1.4 + ((t * 0.6) % 1) * u * 1.4; ovale(x, u * 2.15, gy, u * 0.15, u * 0.22); x.fill();
  }
  function dQuiche(x, u, t, k) {
    x.fillStyle = '#c9822f'; ovale(x, 0, -u * 0.5, u * 2.8, u * 1.05); x.fill();
    x.fillStyle = '#e3a548'; ovale(x, 0, -u * 0.9, u * 2.8, u * 1.05); x.fill();
    x.fillStyle = '#f4d35e'; ovale(x, 0, -u * 0.95, u * 2.3, u * 0.8); x.fill();
    x.fillStyle = '#3f8a3a'; for (var i = 0; i < 9; i++) { ovale(x, Math.cos(i * 2.4) * u * 1.6, -u * 0.95 + Math.sin(i * 2.4) * u * 0.5, u * 0.18, u * 0.1, i); x.fill(); }
    x.fillStyle = '#d8653a'; for (i = 0; i < 4; i++) { ovale(x, Math.cos(i * 1.7 + 1) * u * 1.1, -u * 0.95 + Math.sin(i * 1.7 + 1) * u * 0.35, u * 0.25, u * 0.15); x.fill(); }
    /* une part déjà coupée */
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, -u * 0.95); x.lineTo(u * 2.7, -u * 0.7); x.lineTo(u * 2.2, -u * 0.25); x.closePath(); x.fill();
    x.fillStyle = '#f4d35e'; x.fillRect(u * 0.2, -u * 0.95, u * 2.2, u * 0.25);
  }
  function dGateau(x, u, t, k) {
    x.fillStyle = '#e6ecef'; ovale(x, 0, -u * 0.2, u * 2.6, u * 0.6); x.fill(); x.fillRect(-u * 0.25, -u * 0.8, u * 0.5, u * 0.6);
    x.fillStyle = '#d7dfe4'; ovale(x, 0, -u * 0.85, u * 2.4, u * 0.55); x.fill();
    var g = x.createLinearGradient(-u * 2, 0, u * 2, 0); g.addColorStop(0, '#f3efe6'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#e8e1d2');
    x.fillStyle = g; x.fillRect(-u * 2, -u * 3.6, u * 4, u * 2.7); ovale(x, 0, -u * 0.9, u * 2, u * 0.5); x.fill();
    x.fillStyle = '#f8dfa0'; x.fillRect(-u * 2, -u * 2.35, u * 4, u * 0.3);
    x.fillStyle = '#ffffff'; ovale(x, 0, -u * 3.6, u * 2, u * 0.5); x.fill();
    x.fillStyle = 'rgba(200,170,120,0.6)'; for (var i = 0; i < 18; i++) x.fillRect(-u * 1.8 + (i * 7 % 18) / 5 * u, -u * 3.5 + (i * 5 % 12) / 5 * u, u * 0.25, 1.2);
    x.fillStyle = '#d8203a'; ovale(x, 0, -u * 4.05, u * 0.45, u * 0.42); x.fill();
    x.strokeStyle = '#3f7a2a'; x.lineWidth = u * 0.1; x.beginPath(); x.moveTo(0, -u * 4.4); x.quadraticCurveTo(u * 0.3, -u * 4.9, u * 0.6, -u * 5); x.stroke();
  }
  function dZero(x, u, t, k) {
    x.fillStyle = 'rgba(80,60,30,0.15)'; ovale(x, u * 0.2, u * 0.1, u * 2.5, u * 0.9); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, 0, -u * 0.35, u * 2.5, u * 0.95); x.fill();
    x.strokeStyle = '#d5dde3'; x.lineWidth = Math.max(1, u * 0.15); ovale(x, 0, -u * 0.38, u * 1.6, u * 0.55); x.stroke();
    x.strokeStyle = '#6aa5c9'; x.lineWidth = Math.max(1, u * 0.12); ovale(x, 0, -u * 0.35, u * 2.3, u * 0.85); x.stroke();
    x.fillStyle = '#d9a75a'; [[-0.5, -0.4], [0.3, -0.25], [0.8, -0.5]].forEach(function (p) { x.fillRect(p[0] * u, p[1] * u, u * 0.15, u * 0.1); });
  }
  function dFourchette(x, u, t, k) {
    x.save(); x.rotate(-0.12);
    x.fillStyle = '#b9c2ca'; rr(x, -u * 2.4, -u * 0.32, u * 3, u * 0.42, u * 0.2); x.fill();
    x.fillStyle = '#d3dae0'; x.fillRect(u * 0.6, -u * 0.38, u * 0.9, u * 0.54);
    for (var i = 0; i < 4; i++) x.fillRect(u * 1.5, -u * 0.38 + i * u * 0.15, u * 1.3, u * 0.08);
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(-u * 2.2, -u * 0.27, u * 2.6, u * 0.08);
    x.restore();
  }
  function dDessert(x, u, t, k) {
    x.fillStyle = 'rgba(220,240,250,0.7)'; ovale(x, 0, -u * 0.15, u * 1.3, u * 0.3); x.fill(); x.fillRect(-u * 0.18, -u * 1.8, u * 0.36, u * 1.7);
    x.beginPath(); x.moveTo(-u * 1.8, -u * 4); x.quadraticCurveTo(-u * 1.6, -u * 1.7, 0, -u * 1.7); x.quadraticCurveTo(u * 1.6, -u * 1.7, u * 1.8, -u * 4); x.closePath(); x.fill();
    x.fillStyle = '#f2c14e'; x.beginPath(); x.moveTo(-u * 1.55, -u * 3.1); x.quadraticCurveTo(0, -u * 1.5, u * 1.55, -u * 3.1); x.closePath(); x.fill();
    x.fillStyle = '#c86a1e'; x.fillRect(-u * 1.6, -u * 3.4, u * 3.2, u * 0.35);
    x.fillStyle = '#fffaf0'; ovale(x, -u * 0.6, -u * 4, u * 0.8, u * 0.55); x.fill(); ovale(x, u * 0.6, -u * 4, u * 0.8, u * 0.55); x.fill(); ovale(x, 0, -u * 4.5, u * 0.7, u * 0.55); x.fill();
    x.fillStyle = '#e8473a'; ovale(x, u * 0.1, -u * 5.05, u * 0.32, u * 0.3); x.fill();
    x.fillStyle = '#3f9a45'; ovale(x, -u * 0.5, -u * 5, u * 0.45, u * 0.18, -0.5); x.fill();
  }
  function dYaourt(x, u, t, k) {
    x.fillStyle = '#f7f4ec'; x.beginPath(); x.moveTo(-u * 1.2, -u * 2.4); x.lineTo(u * 1.2, -u * 2.4); x.lineTo(u * 0.95, 0); x.lineTo(-u * 0.95, 0); x.closePath(); x.fill();
    x.fillStyle = '#f2a33a'; x.fillRect(-u * 1.12, -u * 1.7, u * 2.24, u * 0.8);
    x.fillStyle = '#d8402a'; ovale(x, 0, -u * 1.3, u * 0.35, u * 0.3); x.fill();
    x.fillStyle = '#ffe08a'; ovale(x, 0, -u * 2.4, u * 1.2, u * 0.3); x.fill();
    x.save(); x.translate(u * 1.1, -u * 2.5); x.rotate(-0.9 - (k < 1 ? Math.sin(k * Math.PI) * 0.4 : 0));
    x.fillStyle = '#e9e2d0'; rr(x, 0, -u * 0.05, u * 1.6, u * 0.5, u * 0.15); x.fill(); x.restore();
    x.strokeStyle = '#b9c2ca'; x.lineWidth = u * 0.22; x.lineCap = 'round'; x.beginPath(); x.moveTo(-u * 0.3, -u * 2.3); x.lineTo(-u * 1.3, -u * 3.9); x.stroke();
    x.fillStyle = '#b9c2ca'; ovale(x, -u * 0.25, -u * 2.25, u * 0.35, u * 0.2, 0.5); x.fill();
  }
  var OBJ_RESTO = {
    langouste: [dLangouste, -1.4, 4, 0], homard: [dHomard, -1.6, 3.8, 0],
    ananas: [dAnanas, -2.8, 3, 1.4], mangue: [dMangue, -1.2, 2.3, 0], banane: [dBanane, -1.6, 2.4, 0], orange: [dOrange, -1.3, 2.1, 1.3],
    kiwi: [dKiwi, -1.1, 2.6, 0], jus: [dJus, -2.4, 3, 2], glacon: [dIgloo, -1.8, 2.7, 0],
    quiche: [dQuiche, -0.8, 2.8, 2.6], gateau: [dGateau, -2.2, 2.7, 2.4], zero: [dZero, -0.4, 2.4, 0], fourchette: [dFourchette, -0.2, 2, 0],
    dessert: [dDessert, -2.4, 2.4, 1.4], yaourt: [dYaourt, -1.3, 2.1, 1.1]
  };
  function placeLettreResto(id, b, u) {
    if (id === 'table') return [b.x - u * 9, b.y + u * 0.5, 0.8];
    if (id === 'langouste' || id === 'homard') return [b.x, b.y - u * 5.6, 0.68];
    if (id === 'fourchette') return [b.x + u * 0.8, b.y - u * 4.6, 0.6];
    return lettreAuDessus(b, u);
  }
  function dessinerResto(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.resto, bo = {}, i;
    panScene(caches.restoFond);
    /* la fumée du grill */
    for (i = 0; i < 6; i++) {
      var k = ((t * 0.35 + i / 6) % 1), sx = PW * (0.12 + (i % 3) * 0.07) + Math.sin(t + i) * u * 1.2, sy = C.rcpt - u * 5 - k * H * 0.2;
      ctx.fillStyle = 'rgba(240,240,240,' + (0.35 * (1 - k)) + ')'; ovale(ctx, sx, sy, u * (1 + k * 2.5), u * (0.8 + k * 1.8)); ctx.fill();
    }
    /* la guirlande de lumières sous le toit */
    ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 1; ctx.beginPath();
    for (i = 0; i <= 40; i++) { var lx = PW * i / 40, ly = H * 0.075 + Math.abs(Math.sin(i * Math.PI / 8)) * u * 1.6; if (i) ctx.lineTo(lx, ly); else ctx.moveTo(lx, ly); }
    ctx.stroke();
    for (i = 0; i < 20; i++) {
      var bx = PW * (i * 2 + 1) / 40, by = H * 0.075 + Math.abs(Math.sin((i * 2 + 1) * Math.PI / 8)) * u * 1.6 + u * 0.5, on = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = ['rgba(255,214,90,', 'rgba(255,120,110,', 'rgba(120,220,200,'][i % 3] + on + ')'; ovale(ctx, bx, by, u * 0.45, u * 0.6); ctx.fill();
    }
    /* un sucrier (le petit oiseau jaune des Antilles) sautille sur la rampe */
    var ph = (t * 0.25) % 1, ox = PW * (0.55 + Math.sin(t * 0.25) * 0.3), oy = H * 0.345 - u * 0.9 - Math.abs(Math.sin(t * 5)) * u * (ph < 0.6 ? 0.6 : 0);
    ctx.fillStyle = '#2a2a2a'; ovale(ctx, ox, oy - u * 0.7, u * 0.8, u * 0.55); ctx.fill();
    ctx.fillStyle = '#f6cf2a'; ovale(ctx, ox + u * 0.2, oy - u * 0.5, u * 0.55, u * 0.4); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; ovale(ctx, ox + u * 0.7, oy - u * 1.15, u * 0.38, u * 0.35); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + u * 0.55, oy - u * 1.35, u * 0.4, u * 0.08);
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = u * 0.12; ctx.beginPath(); ctx.moveTo(ox + u * 1, oy - u * 1.15); ctx.lineTo(ox + u * 1.4, oy - u * 1.05); ctx.stroke();
    Object.keys(OBJ_RESTO).forEach(function (id) { var d = OBJ_RESTO[id]; bo[id] = objetSaute(id, o[id], d[0], d[1], d[2], d[3]); });
    bo.table = { x: o.table.x, y: o.table.y, r: u * 6 };
    eclat('table', bo.table, u);
    var ordre = ['fourchette', 'orange', 'mangue', 'banane', 'kiwi', 'yaourt', 'zero', 'dessert', 'glacon', 'quiche', 'gateau', 'jus', 'ananas', 'homard', 'langouste', 'table'];
    finScene(bo, cachettesResto(), placeLettreResto, ordre, u, t);
  }

  /* ===================== Le carnaval (dans les rues de Marigot) ===================== */
  /* Une rue aux maisons créoles colorées, des fanions, des confettis; un char décoré, et les instruments du groupe. */
  var cacheCarnaval = null;
  function cachettesCarnaval() { return cacheCarnaval || (cacheCarnaval = cachettesDe('carnaval')); }
  function geomCarnaval() {
    var u = C.u;
    C.crue = H * 0.6;
    C.carnaval = {
      masque: { x: PW * 0.275, y: H * 0.335, s: u * 1.15 },
      zouk: { x: PW * 0.075, y: H * 0.575, s: u * 1.3 },
      char: { x: PW * 0.72, y: H * 0.64, s: u * 1.35 },
      tambour: { x: PW * 0.54, y: H * 0.86, s: u * 1.5 },
      xylophone: { x: PW * 0.695, y: H * 0.915, s: u * 1.5 },
      ukulele: { x: PW * 0.83, y: H * 0.87, s: u * 1.6 },
      guitare: { x: PW * 0.94, y: H * 0.82, s: u * 1.45 }
    };
  }
  function construireCarnaval() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(77), rue = C.crue;
    var g = x.createLinearGradient(0, 0, 0, H * 0.3); g.addColorStop(0, '#3fa6ea'); g.addColorStop(1, '#bfe6f8');
    x.fillStyle = g; x.fillRect(0, 0, PW, rue);
    /* les mornes verts derrière les maisons */
    x.fillStyle = '#6fa564'; x.beginPath(); x.moveTo(0, H * 0.2); x.quadraticCurveTo(PW * 0.25, H * 0.08, PW * 0.5, H * 0.17); x.quadraticCurveTo(PW * 0.75, H * 0.06, PW, H * 0.16); x.lineTo(PW, H * 0.3); x.lineTo(0, H * 0.3); x.closePath(); x.fill();
    /* les maisons créoles : façades colorées, volets, balcons à dentelle, toits de tôle */
    var couleurs = ['#f28fb0', '#3fc1c9', '#ffd35a', '#9bd36a', '#f6a04d', '#b48ee0', '#ff7f6e'];
    var mx = 0, n = 0;
    while (mx < PW) {
      var mw = u * (13 + rnd() * 5), mh = H * (0.34 + rnd() * 0.08), top = rue - mh, c = couleurs[n % couleurs.length];
      x.fillStyle = c; x.fillRect(mx, top, mw, mh);
      x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(mx + mw - u * 0.8, top, u * 0.8, mh);
      x.fillStyle = n % 2 ? '#a04a3a' : '#5e6a78'; x.beginPath(); x.moveTo(mx - u * 0.8, top + u * 0.3); x.lineTo(mx + mw / 2, top - u * 3.2); x.lineTo(mx + mw + u * 0.8, top + u * 0.3); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1; for (i = 1; i < 8; i++) { x.beginPath(); x.moveTo(mx + mw / 2, top - u * 3.2); x.lineTo(mx - u * 0.8 + (mw + u * 1.6) * i / 8, top + u * 0.3); x.stroke(); }
      /* dentelle blanche sous le toit */
      x.fillStyle = '#ffffff'; for (i = 0; i < mw / (u * 0.9); i++) { x.beginPath(); x.arc(mx + i * u * 0.9 + u * 0.45, top + u * 0.3, u * 0.42, 0, Math.PI); x.fill(); }
      /* volets à l'étage et porte en bas */
      var fy = top + mh * 0.22, fw = u * 2.6, fh = mh * 0.24;
      for (i = 0; i < 2; i++) {
        var fx = mx + mw * (0.27 + i * 0.46) - fw / 2;
        x.fillStyle = '#ffffff'; x.fillRect(fx - u * 0.25, fy - u * 0.25, fw + u * 0.5, fh + u * 0.5);
        x.fillStyle = ['#2f7f6a', '#2f5f9a', '#b33a3a'][n % 3]; x.fillRect(fx, fy, fw, fh);
        x.strokeStyle = 'rgba(255,255,255,0.35)'; for (var l = 1; l < 7; l++) { x.beginPath(); x.moveTo(fx, fy + fh * l / 7); x.lineTo(fx + fw, fy + fh * l / 7); x.stroke(); }
      }
      /* balcon */
      var by = fy + fh + u * 0.6;
      x.fillStyle = '#ffffff'; x.fillRect(mx + u * 0.6, by, mw - u * 1.2, u * 0.4); x.fillRect(mx + u * 0.6, by - u * 2.2, mw - u * 1.2, u * 0.3);
      for (i = 0; i < (mw - u * 1.2) / (u * 0.8); i++) x.fillRect(mx + u * 0.8 + i * u * 0.8, by - u * 2, u * 0.22, u * 2);
      var pw = u * 3, ph = mh * 0.3;
      x.fillStyle = '#ffffff'; x.fillRect(mx + mw / 2 - pw / 2 - u * 0.3, rue - ph - u * 0.3, pw + u * 0.6, ph + u * 0.3);
      x.fillStyle = ['#2f5f9a', '#b33a3a', '#2f7f6a'][n % 3]; x.fillRect(mx + mw / 2 - pw / 2, rue - ph, pw, ph);
      mx += mw; n++;
    }
    /* le trottoir et la rue */
    x.fillStyle = '#d9d2c4'; x.fillRect(0, rue, PW, u * 1.6);
    x.fillStyle = '#b3aa98'; x.fillRect(0, rue + u * 1.6, PW, u * 0.4);
    var gr = x.createLinearGradient(0, rue + u * 2, 0, H); gr.addColorStop(0, '#7d7f86'); gr.addColorStop(1, '#9a9ca3');
    x.fillStyle = gr; x.fillRect(0, rue + u * 2, PW, H - rue);
    x.fillStyle = 'rgba(255,255,255,0.75)'; for (i = 0; i < PW / (u * 8); i++) x.fillRect(i * u * 8, H * 0.78, u * 4, u * 0.5);
    for (i = 0; i < 300; i++) { x.fillStyle = ['#ff6b9a', '#ffd34d', '#3fc1c9', '#8bd17c', '#b48ee0', '#ffffff'][i % 6]; x.fillRect(rnd() * PW, lerp(rue + u * 2.5, H, rnd()), u * 0.35, u * 0.25); }
    /* les fanions d'un côté à l'autre de la rue */
    for (var f = 0; f < 2; f++) {
      var y0 = H * (0.06 + f * 0.07);
      x.strokeStyle = 'rgba(60,60,60,0.6)'; x.lineWidth = 1; x.beginPath();
      for (i = 0; i <= 30; i++) { var lx = PW * i / 30, ly = y0 + Math.sin(i / 30 * Math.PI * 3) * u * 1.5; if (i) x.lineTo(lx, ly); else x.moveTo(lx, ly); }
      x.stroke();
      for (i = 0; i < 30; i++) {
        var ax = PW * (i + 0.5) / 30, ay = y0 + Math.sin((i + 0.5) / 30 * Math.PI * 3) * u * 1.5;
        x.fillStyle = couleurs[(i + f * 3) % couleurs.length]; x.beginPath(); x.moveTo(ax - u * 0.9, ay); x.lineTo(ax + u * 0.9, ay); x.lineTo(ax, ay + u * 2); x.closePath(); x.fill();
      }
    }
    /* la petite caisse sous la sono, et l'estrade du groupe */
    var z = C.carnaval.zouk;
    x.fillStyle = '#9b6a3e'; x.fillRect(z.x - u * 3, z.y, u * 6, rue + u * 1.6 - z.y);
    x.strokeStyle = '#6b4424'; x.lineWidth = u * 0.2; x.strokeRect(z.x - u * 3, z.y, u * 6, rue + u * 1.6 - z.y);
    caches.carnavalFond = t.c;
  }
  function dMasque(x, u, t, k) {
    var ag = Math.sin(t * 2) * 0.06 + (k < 1 ? Math.sin(k * Math.PI * 5) * 0.2 : 0);
    x.strokeStyle = 'rgba(80,60,40,0.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -u * 5.5); x.lineTo(0, -u * 9); x.stroke();
    ['#e8508a', '#3fc1c9', '#8bd17c', '#ffd34d', '#b48ee0'].forEach(function (c, i) {
      x.save(); x.translate(0, -u * 1.6); x.rotate((i - 2) * 0.32 + ag);
      x.fillStyle = c; ovale(x, 0, -u * 3.2, u * 0.75, u * 2.6); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = Math.max(1, u * 0.1); x.beginPath(); x.moveTo(0, -u * 0.8); x.lineTo(0, -u * 5.6); x.stroke();
      x.restore();
    });
    var g = x.createLinearGradient(-u * 3.5, 0, u * 3.5, 0); g.addColorStop(0, '#7b3fb8'); g.addColorStop(0.5, '#c46ad8'); g.addColorStop(1, '#7b3fb8');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 3.6, -u * 1.6); x.quadraticCurveTo(-u * 3.2, u * 0.6, -u * 1, u * 0.3); x.quadraticCurveTo(0, -u * 0.2, u * 1, u * 0.3); x.quadraticCurveTo(u * 3.2, u * 0.6, u * 3.6, -u * 1.6); x.quadraticCurveTo(0, -u * 2.6, -u * 3.6, -u * 1.6); x.fill();
    x.fillStyle = '#ffd34d'; x.strokeStyle = '#ffd34d'; x.lineWidth = u * 0.2; x.beginPath(); x.moveTo(-u * 3.6, -u * 1.6); x.quadraticCurveTo(0, -u * 2.6, u * 3.6, -u * 1.6); x.stroke();
    x.fillStyle = '#2a1640'; ovale(x, -u * 1.6, -u * 0.8, u * 0.95, u * 0.55, 0.2); x.fill(); ovale(x, u * 1.6, -u * 0.8, u * 0.95, u * 0.55, -0.2); x.fill();
    x.fillStyle = 'rgba(255,240,170,0.9)'; for (var i = 0; i < 8; i++) { ovale(x, -u * 2.8 + i * u * 0.8, -u * 1.75 + Math.abs(i - 3.5) * u * 0.15, u * 0.14, u * 0.14); x.fill(); }
  }
  function dZouk(x, u, t, k) {
    var bat = 1 + Math.abs(Math.sin(t * 6)) * 0.06 + (k < 1 ? Math.sin(k * Math.PI) * 0.12 : 0);
    x.fillStyle = '#26272c'; rr(x, -u * 2.2, -u * 6.2, u * 4.4, u * 6.2, u * 0.4); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(-u * 2, -u * 6, u * 0.4, u * 5.8);
    [[-4.3, 1.1], [-1.6, 1.5]].forEach(function (c) {
      x.fillStyle = '#41434a'; ovale(x, 0, c[0] * u, c[1] * u * bat, c[1] * u * bat); x.fill();
      x.fillStyle = '#16171a'; ovale(x, 0, c[0] * u, c[1] * u * 0.6 * bat, c[1] * u * 0.6 * bat); x.fill();
      x.fillStyle = '#5a5d66'; ovale(x, 0, c[0] * u, c[1] * u * 0.2, c[1] * u * 0.2); x.fill();
    });
    /* les notes de musique s'envolent */
    var n = k < 1 ? 6 : 3;
    for (var i = 0; i < n; i++) {
      var q = ((t * 0.5 + i / n) % 1), nx = u * (2.5 + q * 3 + Math.sin(t * 2 + i) * 0.8), ny = -u * (5 + q * 7);
      x.globalAlpha = 1 - q; x.fillStyle = ['#ff6b9a', '#ffd34d', '#3fc1c9'][i % 3];
      ovale(x, nx, ny, u * 0.5, u * 0.38, -0.4); x.fill(); x.fillRect(nx + u * 0.38, ny - u * 1.8, u * 0.16, u * 1.8);
      x.fillRect(nx + u * 0.38, ny - u * 1.8, u * 0.8, u * 0.3);
    }
    x.globalAlpha = 1;
  }
  function dChar(x, u, t, k) {
    /* roues */
    [-6, 6].forEach(function (w) { x.fillStyle = '#26272c'; ovale(x, w * u, -u * 1.1, u * 1.2, u * 1.2); x.fill(); x.fillStyle = '#8b8d92'; ovale(x, w * u, -u * 1.1, u * 0.45, u * 0.45); x.fill(); });
    /* plateforme et jupe à volants */
    x.fillStyle = '#e8508a'; x.fillRect(-u * 9, -u * 4.4, u * 18, u * 2.8);
    for (var i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#ffd34d' : '#3fc1c9'; x.beginPath(); x.arc(-u * 9 + u * 0.75 + i * u * 1.5, -u * 1.7, u * 0.75, 0, Math.PI); x.fill(); }
    x.fillStyle = '#ffd34d'; x.fillRect(-u * 9, -u * 4.6, u * 18, u * 0.5);
    /* grandes plumes en éventail de chaque côté */
    var ag = Math.sin(t * 1.5) * 0.06 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.12 : 0);
    [-1, 1].forEach(function (cote) {
      for (var p = 0; p < 6; p++) {
        x.save(); x.translate(cote * u * 6.5, -u * 4.5); x.rotate(cote * (0.15 + p * 0.18) + ag * cote);
        x.fillStyle = ['#ff6b9a', '#ffd34d', '#3fc1c9', '#8bd17c', '#b48ee0', '#ff9f43'][p]; ovale(x, 0, -u * 4.5, u * 0.9, u * 4.2); x.fill();
        x.restore();
      }
    });
    /* un grand soleil souriant au milieu */
    x.save(); x.translate(0, -u * 9.2); x.rotate(t * 0.3);
    x.fillStyle = '#ff9f43'; for (i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(-u * 0.8, -u * 3); x.lineTo(0, -u * 5); x.lineTo(u * 0.8, -u * 3); x.closePath(); x.fill(); }
    x.restore();
    var g = x.createRadialGradient(-u, -u * 10, u * 0.5, 0, -u * 9.2, u * 3.4); g.addColorStop(0, '#fff3a6'); g.addColorStop(1, '#f6c21c');
    x.fillStyle = g; ovale(x, 0, -u * 9.2, u * 3.3, u * 3.3); x.fill();
    x.fillStyle = '#7a4a10'; ovale(x, -u * 1.1, -u * 9.8, u * 0.35, u * 0.45); x.fill(); ovale(x, u * 1.1, -u * 9.8, u * 0.35, u * 0.45); x.fill();
    x.strokeStyle = '#7a4a10'; x.lineWidth = u * 0.3; x.lineCap = 'round'; x.beginPath(); x.arc(0, -u * 9, u * 1.4, 0.3, Math.PI - 0.3); x.stroke();
    x.fillStyle = 'rgba(255,120,120,0.45)'; ovale(x, -u * 2, -u * 8.7, u * 0.6, u * 0.35); x.fill(); ovale(x, u * 2, -u * 8.7, u * 0.6, u * 0.35); x.fill();
  }
  function dTambour(x, u, t, k) {
    var vib = k < 1 ? Math.sin(k * Math.PI * 10) * (1 - k) * u * 0.25 : 0;
    var g = x.createLinearGradient(-u * 2, 0, u * 2, 0); g.addColorStop(0, '#8a4f22'); g.addColorStop(0.5, '#c4803e'); g.addColorStop(1, '#7a4219');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 2, -u * 4.6); x.quadraticCurveTo(-u * 2.5, -u * 2.3, -u * 1.9, 0); x.lineTo(u * 1.9, 0); x.quadraticCurveTo(u * 2.5, -u * 2.3, u * 2, -u * 4.6); x.closePath(); x.fill();
    x.strokeStyle = '#f3e6c8'; x.lineWidth = Math.max(1, u * 0.14);
    x.beginPath(); for (var i = 0; i <= 8; i++) { var px = -u * 2 + i * u * 0.5, py = i % 2 ? -u * 0.6 : -u * 4.2; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke();
    x.fillStyle = '#5a2e12'; x.fillRect(-u * 2.1, -u * 4.6, u * 4.2, u * 0.45); x.fillRect(-u * 2, -u * 0.45, u * 4, u * 0.45);
    x.fillStyle = '#f6ecd6'; ovale(x, 0, -u * 4.7 + vib, u * 2.05, u * 0.6); x.fill();
    x.strokeStyle = 'rgba(160,120,70,0.4)'; x.lineWidth = 1; ovale(x, 0, -u * 4.7 + vib, u * 1.3, u * 0.35); x.stroke();
    if (k < 1) { x.strokeStyle = 'rgba(255,240,170,' + (1 - k) + ')'; x.lineWidth = u * 0.3; ovale(x, 0, -u * 4.8, u * (2.2 + k * 2), u * (0.7 + k * 0.7)); x.stroke(); }
  }
  function dXylophone(x, u, t, k) {
    var cols = ['#ff5a5a', '#ff9f43', '#ffd34d', '#8bd17c', '#3fc1c9', '#4f8de8', '#b48ee0'];
    x.fillStyle = '#7a4c27'; x.beginPath(); x.moveTo(-u * 4.4, -u * 1.6); x.lineTo(u * 4.4, -u * 1.1); x.lineTo(u * 4.4, -u * 0.7); x.lineTo(-u * 4.4, -u * 0.9); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-u * 4.4, -u * 0.2); x.lineTo(u * 4.4, -u * 0.3); x.lineTo(u * 4.4, 0); x.lineTo(-u * 4.4, u * 0.2); x.closePath(); x.fill();
    var actif = k < 1 ? Math.floor(k * 7) : -1;
    for (var i = 0; i < 7; i++) {
      var bx = -u * 4 + i * u * 1.2, bh = u * (2.6 - i * 0.22), by = -u * (0.4 + i * 0.07) - bh / 2 - (i === actif ? u * 0.4 : 0);
      x.fillStyle = cols[i]; rr(x, bx, by, u * 0.95, bh, u * 0.2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(bx + u * 0.15, by + u * 0.2, u * 0.2, bh - u * 0.4);
      x.fillStyle = '#d9d2c4'; ovale(x, bx + u * 0.47, by + u * 0.3, u * 0.12, u * 0.12); x.fill(); ovale(x, bx + u * 0.47, by + bh - u * 0.3, u * 0.12, u * 0.12); x.fill();
    }
    x.strokeStyle = '#c99252'; x.lineWidth = u * 0.2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(u * 2.5, u * 0.7); x.lineTo(u * 5, -u * 0.2); x.moveTo(u * 3, u * 1.1); x.lineTo(u * 5.4, u * 0.6); x.stroke();
    x.fillStyle = '#e8508a'; ovale(x, u * 2.4, u * 0.75, u * 0.4, u * 0.4); x.fill(); ovale(x, u * 2.9, u * 1.15, u * 0.4, u * 0.4); x.fill();
  }
  function dGuitareForme(x, u, s, c1, c2) {
    x.save(); x.scale(s, s);
    x.fillStyle = '#3a2412'; x.fillRect(-u * 0.35, -u * 9, u * 0.7, u * 4.5);
    x.fillStyle = '#2a1a0c'; rr(x, -u * 0.55, -u * 10, u * 1.1, u * 1.3, u * 0.25); x.fill();
    var g = x.createRadialGradient(-u * 0.6, -u * 3, u * 0.3, 0, -u * 2.6, u * 3); g.addColorStop(0, c1); g.addColorStop(1, c2);
    x.fillStyle = g; x.beginPath();
    x.moveTo(0, -u * 5.2); x.bezierCurveTo(u * 1.8, -u * 5.4, u * 2, -u * 3.6, u * 1.2, -u * 3.3); x.bezierCurveTo(u * 2.7, -u * 2.9, u * 2.6, 0, 0, 0);
    x.bezierCurveTo(-u * 2.6, 0, -u * 2.7, -u * 2.9, -u * 1.2, -u * 3.3); x.bezierCurveTo(-u * 2, -u * 3.6, -u * 1.8, -u * 5.4, 0, -u * 5.2); x.fill();
    x.fillStyle = '#2a1a0c'; ovale(x, 0, -u * 3.3, u * 0.65, u * 0.65); x.fill();
    x.fillStyle = '#3a2412'; x.fillRect(-u * 0.8, -u * 1.3, u * 1.6, u * 0.35);
    x.strokeStyle = 'rgba(240,240,240,0.8)'; x.lineWidth = Math.max(0.8, u * 0.06);
    for (var i = -1.5; i <= 1.5; i += 1) { x.beginPath(); x.moveTo(i * u * 0.18, -u * 9.6); x.lineTo(i * u * 0.18, -u * 1.15); x.stroke(); }
    x.restore();
  }
  function dUkulele(x, u, t, k) {
    x.fillStyle = 'rgba(70,45,20,0.25)'; ovale(x, 0, 0, u * 2.2, u * 0.4); x.fill();
    x.save(); x.rotate(0.15 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.1 : 0));
    dGuitareForme(x, u, 0.62, '#f3c77a', '#c98a3a');
    x.restore();
  }
  function dGuitare(x, u, t, k) {
    x.strokeStyle = '#3a3b40'; x.lineWidth = u * 0.3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 1.8, 0); x.lineTo(0, -u * 2.4); x.lineTo(u * 1.8, 0); x.moveTo(0, -u * 2.4); x.lineTo(-u * 0.4, -u * 6.5); x.stroke();
    x.save(); x.translate(0, -u * 0.6); x.rotate(-0.08 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.08 : 0));
    dGuitareForme(x, u, 0.95, '#d98a3a', '#7a3e14');
    x.restore();
  }
  var OBJ_CARNAVAL = {
    masque: [dMasque, -1.6, 4.2, 0], zouk: [dZouk, -3.1, 3.6, 0], char: [dChar, -6.5, 9.5, 9.5],
    tambour: [dTambour, -2.5, 3.2, 2.2], xylophone: [dXylophone, -1, 4, 4.2], ukulele: [dUkulele, -3, 2.6, 0], guitare: [dGuitare, -4.5, 3.6, 2]
  };
  function placeLettreCarnaval(id, b, u) {
    if (id === 'char') return [b.x - u * 15, b.y - u * 2, 0.85];
    if (id === 'masque') return [b.x + u * 5.5, b.y - u * 1, 0.7];
    if (id === 'zouk') return [b.x + u * 5, b.y - u * 1, 0.7];
    return lettreAuDessus(b, u);
  }
  function dessinerCarnaval(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.carnaval, bo = {}, i;
    panScene(caches.carnavalFond);
    /* des ballons qui montent doucement */
    for (i = 0; i < 5; i++) {
      var q = ((t * 0.04 + i * 0.21) % 1), bx = PW * (0.15 + i * 0.18) + Math.sin(t * 0.8 + i) * u * 2, by = H * 0.55 - q * H * 0.6;
      ctx.strokeStyle = 'rgba(80,80,80,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by + u * 1.5); ctx.quadraticCurveTo(bx + u * 0.5, by + u * 3, bx, by + u * 4.5); ctx.stroke();
      ctx.fillStyle = ['#ff6b9a', '#ffd34d', '#3fc1c9', '#8bd17c', '#b48ee0'][i]; ovale(ctx, bx, by, u * 1.2, u * 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ovale(ctx, bx - u * 0.4, by - u * 0.5, u * 0.3, u * 0.45); ctx.fill();
    }
    /* le char avance un peu quand on le touche */
    var e = anims.char || (anims.char = {});
    var oc = { x: o.char.x + (e.dx || 0), y: o.char.y, s: o.char.s };
    Object.keys(OBJ_CARNAVAL).forEach(function (id) { var d = OBJ_CARNAVAL[id]; bo[id] = objetSaute(id, id === 'char' ? oc : o[id], d[0], d[1], d[2], d[3]); });
    /* les confettis qui tombent */
    for (i = 0; i < 40; i++) {
      var cq = ((t * (0.08 + (i % 5) * 0.02) + i * 0.137) % 1), cx = ((i * 97) % 100) / 100 * PW + Math.sin(t * 2 + i) * u, cy = cq * H;
      ctx.fillStyle = ['#ff6b9a', '#ffd34d', '#3fc1c9', '#8bd17c', '#b48ee0', '#ffffff'][i % 6];
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 3 + i); ctx.fillRect(-u * 0.3, -u * 0.15, u * 0.6, u * 0.3); ctx.restore();
    }
    var ordre = ['ukulele', 'tambour', 'xylophone', 'guitare', 'zouk', 'masque', 'char'];
    finScene(bo, cachettesCarnaval(), placeLettreCarnaval, ordre, u, t);
  }

  /* ===================== L'hôtel de la Baie Longue ===================== */
  /* Une villa blanche au toit de tuiles, au coucher du soleil : la piscine, le hamac entre deux palmiers, le jardin fleuri,
     le portier en uniforme à la porte, un vélo, une chaise longue, et quelqu'un qui fait du yoga face à la mer. */
  var cacheHotel = null;
  function cachettesHotel() { return cacheHotel || (cacheHotel = cachettesDe('hotel')); }
  function geomHotel() {
    var u = C.u;
    C.hsol = H * 0.44; C.hpis = H * 0.635;
    C.hotel = {
      lune: { x: PW * 0.13, y: H * 0.1, s: u * 1.2 },
      jardin: { x: PW * 0.1, y: H * 0.535, s: u * 1.25 },
      fleur: { x: PW * 0.29, y: H * 0.515, s: u * 1.3 },
      hamac: { x: PW * 0.47, y: H * 0.405, s: u * 1.2 },
      velo: { x: PW * 0.625, y: H * 0.515, s: u * 1.3 },
      uniforme: { x: PW * 0.8, y: H * 0.485, s: u * 1.2 },
      serviette: { x: PW * 0.935, y: H * 0.56, s: u * 1.2 },
      echelle: { x: PW * 0.585, y: C.hpis, s: u * 1.3 },
      yoga: { x: PW * 0.835, y: H * 0.925, s: u * 1.3 }
    };
  }
  function palmierFond(x, bx, by, h, pench, u) {
    x.strokeStyle = '#7a5a3a'; x.lineWidth = u * 1.1; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + pench * 0.5, by - h * 0.5, bx + pench, by - h); x.stroke();
    x.strokeStyle = 'rgba(60,40,20,0.35)'; x.lineWidth = Math.max(1, u * 0.15);
    for (var i = 1; i < 9; i++) { var k = i / 9, px = bx + pench * k * k * 0.5 + pench * k * 0.5, py = by - h * k; x.beginPath(); x.moveTo(px - u * 0.5, py); x.lineTo(px + u * 0.5, py - u * 0.2); x.stroke(); }
    var tx = bx + pench, ty = by - h;
    [-2.6, -2, -1.2, -0.5, 0.2, 0.9, 1.7].forEach(function (a, j) {
      x.strokeStyle = j % 2 ? '#2f8a3e' : '#3fa34a'; x.lineWidth = u * 0.7;
      x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + Math.cos(a - 1.57) * u * 4, ty + Math.sin(a - 1.57) * u * 4 - u * 1.5, tx + Math.cos(a - 1.57) * u * 7, ty + Math.sin(a - 1.57) * u * 7 + u * 1.5); x.stroke();
    });
    x.fillStyle = '#6b4a2a'; ovale(x, tx, ty + u * 0.3, u * 0.8, u * 0.6); x.fill();
  }
  function construireHotel() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(53), mer = H * 0.3, sol = C.hsol, pis = C.hpis;
    /* ciel du coucher du soleil */
    var g = x.createLinearGradient(0, 0, 0, mer); g.addColorStop(0, '#6f7fd8'); g.addColorStop(0.5, '#f3a3b6'); g.addColorStop(1, '#ffd38a');
    x.fillStyle = g; x.fillRect(0, 0, PW, mer + 2);
    x.fillStyle = 'rgba(255,255,255,0.5)';
    [[0.4, 0.09, 3], [0.7, 0.06, 2.2]].forEach(function (n) { for (var j = 0; j < 4; j++) { ovale(x, PW * n[0] + (j - 1.5) * u * n[2] * 0.8, H * n[1] + (j % 2) * u * 0.4, u * n[2] * 0.9, u * n[2] * 0.35); x.fill(); } });
    /* le soleil qui se couche sur la mer */
    x.fillStyle = 'rgba(255,200,110,0.45)'; ovale(x, PW * 0.36, mer, u * 8, u * 8); x.fill();
    x.save(); x.beginPath(); x.rect(0, 0, PW, mer); x.clip();
    x.fillStyle = '#ffb347'; ovale(x, PW * 0.36, mer, u * 4.5, u * 4.5); x.fill(); x.restore();
    var gm = x.createLinearGradient(0, mer, 0, H * 0.4); gm.addColorStop(0, '#3a7fb8'); gm.addColorStop(1, '#5fb9c8');
    x.fillStyle = gm; x.fillRect(0, mer, PW, H * 0.1);
    x.fillStyle = 'rgba(255,200,110,0.55)';
    for (i = 0; i < 8; i++) x.fillRect(PW * 0.36 - u * (3.5 - i * 0.3), mer + u * (0.5 + i * 0.9), u * (7 - i * 0.6), Math.max(1, u * 0.3));
    /* la plage de la Baie Longue, toute fine */
    x.fillStyle = '#f2dcae'; x.beginPath(); x.moveTo(0, H * 0.385); for (i = 0; i <= 20; i++) x.lineTo(PW * i / 20, H * 0.385 + Math.sin(i * 0.8) * u * 0.3); x.lineTo(PW, sol); x.lineTo(0, sol); x.closePath(); x.fill();
    /* la villa : murs blancs, arches, tuiles rouges, fenêtres allumées, bougainvilliers */
    var v0 = PW * 0.66, v1 = PW * 0.99, vh = H * 0.14, vt = sol - vh;
    x.fillStyle = 'rgba(80,50,40,0.18)'; x.fillRect(v0 + u, sol - u * 0.5, v1 - v0, u);
    x.fillStyle = '#fbf6ee'; x.fillRect(v0, vt, v1 - v0, vh);
    x.fillStyle = '#c4573a'; x.beginPath(); x.moveTo(v0 - u * 1.5, vt); x.lineTo(v1 + u * 1.5, vt); x.lineTo(v1 - u * 3, vt - H * 0.07); x.lineTo(v0 + u * 3, vt - H * 0.07); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(120,40,20,0.35)'; x.lineWidth = 1;
    for (i = 1; i < 5; i++) { var ry = vt - H * 0.07 * i / 5; x.beginPath(); x.moveTo(v0, ry); x.lineTo(v1, ry); x.stroke(); }
    var nf = 5;
    for (i = 0; i < nf; i++) {
      var ax = lerp(v0, v1, (i + 0.5) / nf), aw = (v1 - v0) / nf * 0.55, ah = vh * 0.6;
      if (i === 2) {   /* la porte, au milieu */
        x.fillStyle = '#7a4a2a'; x.beginPath(); x.moveTo(ax - aw / 2, sol); x.lineTo(ax - aw / 2, sol - ah * 0.9); x.arc(ax, sol - ah * 0.9, aw / 2, Math.PI, 0); x.lineTo(ax + aw / 2, sol); x.closePath(); x.fill();
        x.fillStyle = '#ffd98a'; ovale(x, ax, sol - ah * 1.05, aw * 0.25, aw * 0.18); x.fill();
        continue;
      }
      x.fillStyle = '#ffd98a'; x.beginPath(); x.moveTo(ax - aw / 2, sol - vh * 0.2); x.lineTo(ax - aw / 2, sol - ah); x.arc(ax, sol - ah, aw / 2, Math.PI, 0); x.lineTo(ax + aw / 2, sol - vh * 0.2); x.closePath(); x.fill();
      x.strokeStyle = '#3e8f8a'; x.lineWidth = Math.max(1, u * 0.25); x.beginPath(); x.moveTo(ax, sol - vh * 0.2); x.lineTo(ax, sol - ah - aw / 2); x.stroke();
    }
    for (i = 0; i < 60; i++) { x.fillStyle = ['#e8418a', '#f36aa8', '#c42a6a'][i % 3]; ovale(x, v0 + rnd() * u * 4, vt + rnd() * vh * 0.9, u * 0.45, u * 0.38); x.fill(); ovale(x, v1 - rnd() * u * 4, vt + rnd() * vh * 0.9, u * 0.45, u * 0.38); x.fill(); }
    /* la terrasse de pierre claire */
    var gt = x.createLinearGradient(0, sol, 0, H); gt.addColorStop(0, '#e9dcc4'); gt.addColorStop(1, '#f5ecdb');
    x.fillStyle = gt; x.fillRect(0, sol, PW, H - sol);
    x.strokeStyle = 'rgba(140,110,70,0.25)'; x.lineWidth = 1;
    for (i = 0; i < 10; i++) { var ly = sol + Math.pow(i / 10, 1.4) * (H - sol); x.beginPath(); x.moveTo(0, ly); x.lineTo(PW, ly); x.stroke(); }
    for (i = -8; i < 30; i++) { x.beginPath(); x.moveTo(PW * (i / 22), sol); x.lineTo(PW * (0.5 + (i / 22 - 0.5) * 1.7), H); x.stroke(); }
    /* les deux palmiers du hamac */
    var h = C.hotel.hamac;
    palmierFond(x, h.x - h.s * 7.3, sol + u * 0.5, H * 0.3, -u * 2, u);
    palmierFond(x, h.x + h.s * 7.3, sol + u * 0.5, H * 0.32, u * 2.5, u);
    /* la piscine */
    var p0 = PW * 0.52, p1 = PW * 0.985, pb = H * 0.82;
    x.fillStyle = '#d9c9aa'; rr(x, p0 - u * 1.2, pis - u * 1.2, p1 - p0 + u * 2.4, pb - pis + u * 2.4, u * 1.2); x.fill();
    var gp = x.createLinearGradient(0, pis, 0, pb); gp.addColorStop(0, '#45c9e0'); gp.addColorStop(1, '#1f9fc8');
    x.fillStyle = gp; rr(x, p0, pis, p1 - p0, pb - pis, u * 0.6); x.fill();
    x.fillStyle = 'rgba(0,60,90,0.18)'; x.fillRect(p0, pis, p1 - p0, u * 0.9);
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = Math.max(1, u * 0.12);
    for (i = 1; i < 6; i++) { x.beginPath(); x.moveTo(p0 + u, lerp(pis, pb, i / 6)); x.lineTo(p1 - u, lerp(pis, pb, i / 6)); x.stroke(); }
    /* le pot du jardin : un muret de pierre derrière les buissons */
    x.fillStyle = '#cdbb98'; rr(x, PW * 0.02, sol + u * 0.2, PW * 0.36, u * 1.2, u * 0.4); x.fill();
    caches.hotelFond = t.c;
  }
  function dLune(x, u, t, k) {
    var gl = 0.25 + 0.1 * Math.sin(t * 1.5) + (k < 1 ? Math.sin(k * Math.PI) * 0.4 : 0);
    x.fillStyle = 'rgba(255,250,220,' + gl + ')'; ovale(x, 0, 0, u * 4.4, u * 4.4); x.fill();
    x.fillStyle = '#fff6d0'; ovale(x, 0, 0, u * 2.8, u * 2.8); x.fill();
    x.fillStyle = 'rgba(220,205,160,0.6)'; ovale(x, -u * 0.9, -u * 0.6, u * 0.6, u * 0.5); x.fill(); ovale(x, u * 0.8, u * 0.9, u * 0.45, u * 0.4); x.fill(); ovale(x, u * 0.3, -u * 1.4, u * 0.3, u * 0.3); x.fill();
  }
  function dJardin(x, u, t, k) {
    var ag = Math.sin(t * 1.2) * 0.03 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.08 : 0);
    x.fillStyle = '#7a5a3a'; ovale(x, 0, 0, u * 5.4, u * 1.2); x.fill();
    /* un petit palmier au milieu */
    x.save(); x.rotate(ag);
    x.strokeStyle = '#8a6a44'; x.lineWidth = u * 0.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(u * 0.4, -u * 3, u * 0.2, -u * 6); x.stroke();
    [-2.5, -1.7, -0.9, 0, 0.9, 1.7, 2.5].forEach(function (a) { x.strokeStyle = '#3d9a45'; x.lineWidth = u * 0.5; x.beginPath(); x.moveTo(u * 0.2, -u * 6); x.quadraticCurveTo(u * 0.2 + Math.sin(a) * u * 2, -u * 7.5, u * 0.2 + Math.sin(a) * u * 3.4, -u * 6 + Math.abs(Math.sin(a)) * u * 0.8 - Math.cos(a) * u * 1.2); x.stroke(); });
    x.restore();
    /* les buissons et leurs fleurs */
    [[-3.6, -1.2, 1.9], [3.6, -1.1, 1.8], [-1.8, -0.8, 1.6], [1.9, -0.7, 1.6]].forEach(function (b, i) {
      x.fillStyle = i % 2 ? '#2f8a3e' : '#46a84f'; ovale(x, u * b[0], u * b[1], u * b[2], u * b[2] * 0.8); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.15)'; ovale(x, u * (b[0] - 0.4), u * (b[1] - 0.6), u * b[2] * 0.5, u * b[2] * 0.3); x.fill();
    });
    [[-4, -1.8], [-3, -0.6], [3, -1.6], [4.2, -0.6], [-1.5, -1.6], [1.6, -1.4], [0, -0.4]].forEach(function (f, i) { x.fillStyle = ['#ffd34d', '#ff6b6b', '#ffffff'][i % 3]; ovale(x, u * f[0], u * f[1], u * 0.32, u * 0.32); x.fill(); });
  }
  function dFleur(x, u, t, k) {
    var ag = Math.sin(t * 1.4) * 0.05 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.12 : 0);
    x.fillStyle = '#c96a3a'; x.beginPath(); x.moveTo(-u * 1.8, -u * 2.6); x.lineTo(u * 1.8, -u * 2.6); x.lineTo(u * 1.3, 0); x.lineTo(-u * 1.3, 0); x.closePath(); x.fill();
    x.fillStyle = '#e08350'; x.fillRect(-u * 2, -u * 3, u * 4, u * 0.6);
    x.save(); x.translate(0, -u * 3); x.rotate(ag);
    x.strokeStyle = '#3a8a3a'; x.lineWidth = u * 0.35; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(u * 0.5, -u * 1.5, 0, -u * 3); x.stroke();
    x.fillStyle = '#3fa34a'; ovale(x, -u * 1, -u * 1.4, u * 1, u * 0.45, -0.5); x.fill(); ovale(x, u * 1.1, -u * 1.9, u * 1, u * 0.45, 0.5); x.fill();
    /* l'hibiscus : cinq grands pétales rouges et son pistil */
    for (var i = 0; i < 5; i++) { x.save(); x.translate(0, -u * 3.6); x.rotate(i * Math.PI * 2 / 5 + t * 0.1); x.fillStyle = i % 2 ? '#e2304a' : '#f04a5e'; ovale(x, 0, -u * 1.15, u * 0.95, u * 1.3); x.fill(); x.restore(); }
    x.fillStyle = '#a3122a'; ovale(x, 0, -u * 3.6, u * 0.5, u * 0.5); x.fill();
    x.strokeStyle = '#ffd34d'; x.lineWidth = u * 0.2; x.beginPath(); x.moveTo(0, -u * 3.6); x.lineTo(u * 0.9, -u * 4.6); x.stroke();
    x.fillStyle = '#ffd34d'; ovale(x, u * 0.95, -u * 4.7, u * 0.25, u * 0.25); x.fill();
    x.restore();
  }
  function dHamac(x, u, t, k) {
    var bal = Math.sin(t * 1.6) * 0.06 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.2 : 0);
    var ax = -u * 7.3, bx = u * 7.3, ay = -u * 4;
    x.strokeStyle = '#d8c39a'; x.lineWidth = Math.max(1, u * 0.18);
    x.beginPath(); x.moveTo(ax, ay); x.lineTo(-u * 4.5, -u * 1.6); x.moveTo(bx, ay); x.lineTo(u * 4.5, -u * 1.6); x.stroke();
    x.save(); x.rotate(bal);
    var g = x.createLinearGradient(-u * 4.5, 0, u * 4.5, 0);
    ['#f07a5a', '#ffd34d', '#3fc1c9', '#ffffff', '#f07a5a'].forEach(function (c, i) { g.addColorStop(i / 4, c); });
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 4.6, -u * 1.7); x.quadraticCurveTo(0, u * 2.2, u * 4.6, -u * 1.7); x.quadraticCurveTo(0, u * 0.2, -u * 4.6, -u * 1.7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = Math.max(1, u * 0.12);
    for (var i = 0; i < 9; i++) { var fx = -u * 4 + i * u; x.beginPath(); x.moveTo(fx, u * 0.25 - Math.pow(fx / (u * 4.6), 2) * u * 1.6 + u * 0.4); x.lineTo(fx, u * 0.25 - Math.pow(fx / (u * 4.6), 2) * u * 1.6 + u * 1.3); x.stroke(); }
    x.restore();
  }
  function dVelo(x, u, t, k) {
    var r = u * 1.9, rot = (k < 1 ? k * 6 : 0);
    [-u * 2.6, u * 2.6].forEach(function (cx) {
      x.strokeStyle = '#2a2a30'; x.lineWidth = u * 0.4; ovale(x, cx, -r, r, r); x.stroke();
      x.strokeStyle = 'rgba(180,180,190,0.9)'; x.lineWidth = Math.max(1, u * 0.08);
      for (var i = 0; i < 6; i++) { var a = rot + i * Math.PI / 3; x.beginPath(); x.moveTo(cx, -r); x.lineTo(cx + Math.cos(a) * r * 0.9, -r + Math.sin(a) * r * 0.9); x.stroke(); }
    });
    x.strokeStyle = '#1fb5b0'; x.lineWidth = u * 0.4; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(-u * 2.6, -r); x.lineTo(-u * 0.6, -r); x.lineTo(u * 1.5, -r - u * 2.2); x.lineTo(-u * 1.3, -r - u * 2.2); x.lineTo(-u * 0.6, -r); x.moveTo(u * 1.5, -r - u * 2.2); x.lineTo(u * 2.6, -r); x.moveTo(-u * 1.3, -r - u * 2.2); x.lineTo(-u * 1.6, -r - u * 2.8); x.moveTo(u * 1.5, -r - u * 2.2); x.lineTo(u * 1.8, -r - u * 3.3); x.stroke();
    x.fillStyle = '#5a3a24'; ovale(x, -u * 1.6, -r - u * 2.9, u * 0.8, u * 0.3); x.fill();
    x.strokeStyle = '#2a2a30'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(u * 1.3, -r - u * 3.4); x.lineTo(u * 2.4, -r - u * 3.4); x.stroke();
    /* le panier avec ses fleurs */
    x.fillStyle = '#c99252'; x.fillRect(u * 2.1, -r - u * 3.2, u * 1.8, u * 1.2);
    [['#ff6b9a', 2.5], ['#ffd34d', 3.1], ['#ffffff', 3.6]].forEach(function (f) { x.fillStyle = f[0]; ovale(x, u * f[1], -r - u * 3.5, u * 0.35, u * 0.35); x.fill(); });
  }
  function dUniforme(x, u, t, k) {
    var salut = k < 1 ? Math.sin(k * Math.PI) : 0;
    x.fillStyle = '#26304a'; x.fillRect(-u * 1.1, -u * 3.6, u * 0.9, u * 3.6); x.fillRect(u * 0.2, -u * 3.6, u * 0.9, u * 3.6);
    x.fillStyle = '#1a1a1a'; ovale(x, -u * 0.7, 0, u * 0.8, u * 0.35); x.fill(); ovale(x, u * 0.7, 0, u * 0.8, u * 0.35); x.fill();
    /* la veste rouge et ses boutons dorés */
    x.fillStyle = '#c8283a'; rr(x, -u * 1.7, -u * 7.4, u * 3.4, u * 4.2, u * 0.6); x.fill();
    x.fillStyle = '#ffd34d'; for (var i = 0; i < 3; i++) { ovale(x, 0, -u * (6.6 - i * 1.1), u * 0.22, u * 0.22); x.fill(); }
    x.fillRect(-u * 1.7, -u * 7.4, u * 3.4, u * 0.3);
    x.strokeStyle = '#c8283a'; x.lineWidth = u * 0.75; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 1.5, -u * 6.8); x.lineTo(-u * 1.9, -u * 4.3); x.stroke();
    x.beginPath(); x.moveTo(u * 1.5, -u * 6.8); x.lineTo(u * 1.5 + u * (0.8 + salut * 0.6), -u * (4.3 + salut * 4.6)); x.stroke();
    x.fillStyle = '#8d5a3b'; ovale(x, -u * 1.9, -u * 4.1, u * 0.4, u * 0.4); x.fill(); ovale(x, u * (2.3 + salut * 0.6), -u * (4.1 + salut * 4.6), u * 0.4, u * 0.4); x.fill();
    /* la tête et le petit chapeau rond */
    x.fillStyle = '#8d5a3b'; ovale(x, 0, -u * 8.6, u * 1.25, u * 1.35); x.fill();
    x.fillStyle = '#2a1a10'; ovale(x, -u * 0.45, -u * 8.7, u * 0.14, u * 0.18); x.fill(); ovale(x, u * 0.45, -u * 8.7, u * 0.14, u * 0.18); x.fill();
    x.strokeStyle = '#2a1a10'; x.lineWidth = Math.max(1, u * 0.12); x.beginPath(); x.arc(0, -u * 8.3, u * 0.5, 0.3, Math.PI - 0.3); x.stroke();
    x.fillStyle = '#c8283a'; x.fillRect(-u * 1, -u * 10.5, u * 2, u * 0.9);
    x.fillStyle = '#ffd34d'; x.fillRect(-u * 1, -u * 9.75, u * 2, u * 0.2); x.fillRect(-u * 1.05, -u * 10.6, u * 2.1, u * 0.2);
  }
  function dServiette(x, u, t, k) {
    /* la chaise longue blanche */
    x.strokeStyle = '#f4f4f4'; x.lineWidth = u * 0.35; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 4, 0); x.lineTo(-u * 3.6, -u * 1.6); x.moveTo(u * 2.5, 0); x.lineTo(u * 2.2, -u * 1.6); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-u * 4.4, -u * 1.6); x.lineTo(u * 2.4, -u * 1.6); x.lineTo(u * 4.6, -u * 4.6); x.lineTo(u * 3.8, -u * 4.9); x.lineTo(u * 1.8, -u * 2.3); x.lineTo(-u * 4.4, -u * 2.3); x.closePath(); x.fill();
    /* la serviette rayée, posée dessus */
    var vol = k < 1 ? Math.sin(k * Math.PI) * u * 0.8 : 0;
    x.save(); x.translate(0, -vol);
    var c = ['#3fc1c9', '#ffffff', '#3fc1c9', '#ffd34d', '#3fc1c9'];
    for (var i = 0; i < 5; i++) { x.fillStyle = c[i]; x.beginPath(); x.moveTo(-u * (3.8 - i * 1.15), -u * 2.4); x.lineTo(-u * (2.65 - i * 1.15), -u * 2.4); x.lineTo(-u * (2.65 - i * 1.15), -u * 0.9); x.lineTo(-u * (3.8 - i * 1.15), -u * 0.9); x.closePath(); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(-u * 3.8, -u * 1.3, u * 5.75, u * 0.4);
    x.restore();
  }
  function dEchelle(x, u, t, k) {
    var br = k < 1 ? Math.sin(k * Math.PI) * 0.6 : 0;
    x.fillStyle = 'rgba(255,255,255,0.25)'; ovale(x, 0, u * 2.6, u * 2.6, u * 0.5); x.fill();
    var g = x.createLinearGradient(-u * 1.5, 0, u * 1.5, 0); g.addColorStop(0, '#9aa3ad'); g.addColorStop(0.5, '#f4f7fa'); g.addColorStop(1, '#8b939c');
    x.strokeStyle = g; x.lineWidth = u * 0.4; x.lineCap = 'round';
    [-u * 1.2, u * 1.2].forEach(function (dx) { x.beginPath(); x.moveTo(dx, u * 3); x.lineTo(dx, -u * 1.6); x.quadraticCurveTo(dx, -u * 3.2, dx - u * 1.5, -u * 2.4); x.lineTo(dx - u * 1.6, -u * 0.6); x.stroke(); });
    x.strokeStyle = '#e8edf2'; x.lineWidth = u * 0.3;
    for (var i = 0; i < 3; i++) { var sy = u * (0.2 + i * 1); x.beginPath(); x.moveTo(-u * 1.2, sy); x.lineTo(u * 1.2, sy); x.stroke(); }
    if (br) { x.fillStyle = 'rgba(255,255,255,' + br + ')'; ovale(x, u * 0.4, -u * 2.5, u * 0.5, u * 0.5); x.fill(); }
  }
  function dYoga(x, u, t, k) {
    var resp = Math.sin(t * 1.2) * u * 0.1 + (k < 1 ? Math.sin(k * Math.PI) * u * 0.4 : 0);
    /* le tapis mauve */
    x.fillStyle = '#9b6fd0'; x.beginPath(); x.moveTo(-u * 4.2, -u * 0.2); x.lineTo(u * 4.2, -u * 0.2); x.lineTo(u * 4.8, u * 0.9); x.lineTo(-u * 4.8, u * 0.9); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(-u * 4.4, -u * 0.1, u * 8.8, u * 0.2);
    /* quelqu'un fait l'arbre : un pied sur le genou, les mains jointes au-dessus de la tête */
    x.save(); x.translate(0, -resp);
    x.strokeStyle = '#3a4a6a'; x.lineWidth = u * 0.8; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(0, u * 0.2); x.lineTo(0, -u * 3.6); x.stroke();
    x.beginPath(); x.moveTo(0, -u * 3.4); x.lineTo(u * 1.7, -u * 2.6); x.lineTo(u * 0.2, -u * 1.9); x.stroke();
    x.fillStyle = '#f2a33a'; rr(x, -u * 1.1, -u * 7, u * 2.2, u * 3.6, u * 0.6); x.fill();
    x.strokeStyle = '#c98a5a'; x.lineWidth = u * 0.55;
    x.beginPath(); x.moveTo(-u * 0.8, -u * 6.6); x.lineTo(-u * 1.6, -u * 8.4); x.lineTo(0, -u * 10.2); x.lineTo(u * 1.6, -u * 8.4); x.lineTo(u * 0.8, -u * 6.6); x.stroke();
    x.fillStyle = '#c98a5a'; ovale(x, 0, -u * 7.9, u * 0.95, u * 1.05); x.fill();
    x.fillStyle = '#3a2418'; ovale(x, 0, -u * 8.5, u * 1, u * 0.6); x.fill(); ovale(x, 0, -u * 9.1, u * 0.45, u * 0.4); x.fill();
    x.strokeStyle = '#3a2418'; x.lineWidth = Math.max(1, u * 0.1); x.beginPath(); x.moveTo(-u * 0.45, -u * 7.8); x.lineTo(-u * 0.15, -u * 7.8); x.moveTo(u * 0.15, -u * 7.8); x.lineTo(u * 0.45, -u * 7.8); x.stroke();
    x.restore();
  }
  var OBJ_HOTEL = {
    lune: [dLune, 0, 3.4, 0], jardin: [dJardin, -2.6, 5, 0], fleur: [dFleur, -3.4, 3.6, 1.6], hamac: [dHamac, -1, 5.6, 0],
    velo: [dVelo, -2.6, 4.4, 4], uniforme: [dUniforme, -5.6, 4.6, 1.8], serviette: [dServiette, -2.4, 4.6, 0],
    echelle: [dEchelle, 0, 3.4, 0], yoga: [dYoga, -4.6, 4.8, 0]
  };
  function placeLettreHotel(id, b, u) {
    if (id === 'lune') return [b.x + u * 7, b.y + u * 0.5, 0.7];
    if (id === 'serviette') return [b.x - u * 2, b.y - b.r - u * 2.4, 0.66];
    if (id === 'echelle') return [b.x - u * 4.5, b.y - u * 3.5, 0.66];
    return lettreAuDessus(b, u);
  }
  function dessinerHotel(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.hotel, bo = {}, i;
    panScene(caches.hotelFond);
    /* les reflets qui dansent dans la piscine */
    var p0 = PW * 0.52, p1 = PW * 0.985, pb = H * 0.82;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, u * 0.18);
    for (i = 0; i < 14; i++) {
      var rx = lerp(p0 + u * 2, p1 - u * 4, ((i * 37) % 100) / 100) + Math.sin(t * 1.3 + i) * u, ry = lerp(C.hpis + u * 2, pb - u, ((i * 61) % 100) / 100);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + u, ry - u * 0.4 * Math.sin(t * 2 + i), rx + u * 2, ry); ctx.stroke();
    }
    /* un colibri (le petit oiseau des fleurs) butine près de l'hibiscus */
    var f = o.fleur, cx = f.x + Math.sin(t * 0.9) * u * 5 + u * 4, cy = f.y - u * 6 + Math.sin(t * 2.3) * u * 1.5, aile = Math.sin(t * 40) * u * 0.9;
    ctx.fillStyle = 'rgba(200,230,220,0.6)'; ovale(ctx, cx - u * 0.1, cy - u * 0.5, u * 0.4, Math.abs(aile) + u * 0.1); ctx.fill();
    ctx.fillStyle = '#1f9a6a'; ovale(ctx, cx, cy, u * 0.75, u * 0.38, -0.3); ctx.fill();
    ctx.fillStyle = '#e0304a'; ovale(ctx, cx + u * 0.45, cy - u * 0.15, u * 0.25, u * 0.2); ctx.fill();
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = Math.max(1, u * 0.1); ctx.beginPath(); ctx.moveTo(cx + u * 0.6, cy - u * 0.3); ctx.lineTo(cx + u * 1.5, cy - u * 0.35); ctx.stroke();
    Object.keys(OBJ_HOTEL).forEach(function (id) { var d = OBJ_HOTEL[id]; bo[id] = objetSaute(id, o[id], d[0], d[1], d[2], d[3]); });
    var ordre = ['echelle', 'serviette', 'velo', 'fleur', 'uniforme', 'yoga', 'jardin', 'hamac', 'lune'];
    finScene(bo, cachettesHotel(), placeLettreHotel, ordre, u, t);
  }

  /* ===================== La mangrove de l'Étang aux Poissons ===================== */
  /* L'eau calme d'un étang, les palétuviers aux grandes racines, un ponton de bois devant. On y voit des oiseaux,
     un kayak, une raie qui glisse sous l'eau, une rainette sur une feuille, des huîtres accrochées aux racines. */
  var cacheMangrove = null;
  function cachettesMangrove() { return cacheMangrove || (cacheMangrove = cachettesDe('mangrove')); }
  function geomMangrove() {
    var u = C.u;
    C.meau = H * 0.36; C.mpon = H * 0.86;
    C.mangrove = {
      fregate: { x: PW * 0.55, y: H * 0.13, s: u * 1.3 },
      nid: { x: PW * 0.85, y: H * 0.305, s: u * 1.3 },
      racines: { x: PW * 0.17, y: H * 0.56, s: u * 1.15 },
      huitre: { x: PW * 0.335, y: H * 0.56, s: u * 1.35 },
      oiseau: { x: PW * 0.645, y: H * 0.575, s: u * 1.25 },
      rainette: { x: PW * 0.49, y: H * 0.5, s: u * 1.4 },
      kayak: { x: PW * 0.5, y: H * 0.72, s: u * 1.3 },
      raie: { x: PW * 0.78, y: H * 0.765, s: u * 1.3 },
      epuisette: { x: PW * 0.94, y: C.mpon + u * 0.2, s: u * 1.3 }
    };
  }
  function paletuvier(x, bx, by, k, u, rnd, couleur) {
    /* les racines en arches, puis le tronc et le feuillage */
    x.strokeStyle = '#6b5236'; x.lineWidth = u * 0.45 * k; x.lineCap = 'round';
    for (var i = 0; i < 7; i++) {
      var dx = (i - 3) * u * 1.6 * k;
      x.beginPath(); x.moveTo(bx + dx * 0.2, by - u * 4 * k); x.quadraticCurveTo(bx + dx * 0.9, by - u * 4.6 * k, bx + dx * 1.3, by + u * 0.2); x.stroke();
    }
    x.lineWidth = u * 1.1 * k; x.beginPath(); x.moveTo(bx, by - u * 3.5 * k); x.lineTo(bx + u * 0.3 * k, by - u * 9 * k); x.stroke();
    for (i = 0; i < 6; i++) { x.fillStyle = couleur[i % couleur.length]; ovale(x, bx + (rnd() - 0.5) * u * 7 * k, by - u * (9 + rnd() * 3.5) * k, u * (2.5 + rnd() * 1.5) * k, u * (1.8 + rnd()) * k); x.fill(); }
  }
  function construireMangrove() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(91), eau = C.meau, pon = C.mpon;
    var g = x.createLinearGradient(0, 0, 0, eau); g.addColorStop(0, '#5fb6ea'); g.addColorStop(1, '#dff2f6');
    x.fillStyle = g; x.fillRect(0, 0, PW, eau + 2);
    /* les collines au loin */
    x.fillStyle = '#8bb47e'; x.beginPath(); x.moveTo(0, eau * 0.72); x.quadraticCurveTo(PW * 0.3, eau * 0.4, PW * 0.55, eau * 0.65); x.quadraticCurveTo(PW * 0.8, eau * 0.45, PW, eau * 0.7); x.lineTo(PW, eau); x.lineTo(0, eau); x.closePath(); x.fill();
    /* l'eau de l'étang, verte et calme */
    var ge = x.createLinearGradient(0, eau, 0, H); ge.addColorStop(0, '#5f9c8c'); ge.addColorStop(0.5, '#3f8676'); ge.addColorStop(1, '#2d6a5e');
    x.fillStyle = ge; x.fillRect(0, eau, PW, H - eau);
    /* la mangrove tout autour, au fond */
    for (i = 0; i < PW / (u * 5); i++) paletuvier(x, i * u * 5 + rnd() * u * 2, eau + u * 0.5, 0.55 + rnd() * 0.2, u, rnd, ['#2f6e3a', '#3b8044', '#2a6234']);
    x.fillStyle = 'rgba(40,90,70,0.35)'; x.fillRect(0, eau, PW, u * 2.2);
    x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 1.2;
    for (i = 0; i < 50; i++) { var wy = lerp(eau + u * 3, pon, rnd()), wl = u * (1 + rnd() * 2.5), wx = rnd() * PW; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + wl, wy); x.stroke(); }
    /* le grand palétuvier de droite, avec la branche du nid */
    var tx = PW * 0.9, ty = H * 0.62;
    x.strokeStyle = '#5c4630'; x.lineCap = 'round';
    for (i = 0; i < 6; i++) { x.lineWidth = u * 0.6; x.beginPath(); x.moveTo(tx, ty - u * 5); x.quadraticCurveTo(tx + (i - 2.5) * u * 1.8, ty - u * 5.5, tx + (i - 2.5) * u * 2.8, ty + u * 0.5); x.stroke(); }
    x.lineWidth = u * 1.6; x.beginPath(); x.moveTo(tx, ty - u * 4); x.quadraticCurveTo(tx + u, ty - H * 0.2, tx - u * 0.5, H * 0.18); x.stroke();
    var n = C.mangrove.nid;
    x.lineWidth = u * 0.7; x.beginPath(); x.moveTo(tx, n.y + u * 0.5); x.lineTo(n.x - u * 3, n.y + u * 0.8); x.stroke();
    for (i = 0; i < 7; i++) { x.fillStyle = ['#2f7a3a', '#3f8f44', '#276a32'][i % 3]; ovale(x, tx + (rnd() - 0.6) * u * 12, H * (0.1 + rnd() * 0.1), u * (3 + rnd() * 2), u * (2.2 + rnd() * 1.2)); x.fill(); }
    /* la feuille de nénuphar de la rainette */
    var r = C.mangrove.rainette;
    x.save(); x.translate(r.x, r.y); x.scale(1, 0.38);
    x.fillStyle = 'rgba(20,50,40,0.3)'; x.beginPath(); x.arc(u * 0.3, u * 1.2, u * 3.6, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4fa64a'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, u * 3.6, 0.35, Math.PI * 2 - 0.05); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = u * 0.15; for (var j = 0; j < 6; j++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(j + 0.8) * u * 3.2, Math.sin(j + 0.8) * u * 3.2); x.stroke(); }
    x.restore();
    /* le ponton de bois, devant */
    x.fillStyle = 'rgba(20,50,40,0.35)'; x.fillRect(0, pon - u * 0.2, PW, u * 1.4);
    var gp = x.createLinearGradient(0, pon, 0, H); gp.addColorStop(0, '#b88a58'); gp.addColorStop(1, '#9a6e42');
    x.fillStyle = gp; x.fillRect(0, pon, PW, H - pon);
    x.strokeStyle = 'rgba(70,40,15,0.45)'; x.lineWidth = 1;
    for (i = 0; i < PW / (u * 2.2); i++) { x.beginPath(); x.moveTo(i * u * 2.2, pon); x.lineTo(i * u * 2.2 - u * 0.6, H); x.stroke(); }
    x.fillStyle = '#7d5530'; for (i = 0; i < PW / (u * 9); i++) x.fillRect(i * u * 9 + u * 2, pon - u * 3, u * 0.8, u * 3.2);
    x.fillRect(0, pon - u * 3.1, PW, u * 0.5);
    caches.mangroveFond = t.c;
  }
  function dFregate(x, u, t, k) {
    var bat = Math.sin(t * 1.4) * 0.12 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.4 : 0);
    x.fillStyle = '#1e1e24';
    [-1, 1].forEach(function (s) {
      x.save(); x.scale(s, 1); x.rotate(-bat * 0.6);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(u * 2.5, -u * 1.4 + bat * u); x.lineTo(u * 5.6, u * 0.2); x.lineTo(u * 2.6, -u * 0.4); x.closePath(); x.fill();
      x.restore();
    });
    ovale(x, 0, 0, u * 0.9, u * 2, 0); x.fill();
    x.beginPath(); x.moveTo(-u * 0.4, u * 1.6); x.lineTo(-u * 1, u * 3.6); x.lineTo(0, u * 2.2); x.lineTo(u * 1, u * 3.6); x.lineTo(u * 0.4, u * 1.6); x.fill();
    x.fillStyle = '#e0304a'; ovale(x, 0, -u * 0.9, u * 0.55, u * 0.7); x.fill();
    x.fillStyle = '#1e1e24'; ovale(x, 0, -u * 1.9, u * 0.5, u * 0.5); x.fill();
    x.strokeStyle = '#8a8a90'; x.lineWidth = u * 0.2; x.beginPath(); x.moveTo(0, -u * 2.2); x.lineTo(0, -u * 3); x.stroke();
  }
  function dNid(x, u, t, k) {
    var cri = k < 1 ? Math.abs(Math.sin(k * Math.PI * 4)) : 0.2 + 0.2 * Math.sin(t * 3);
    /* deux petits qui ouvrent le bec */
    [[-0.9, 0], [0.9, 0.6]].forEach(function (p) {
      x.fillStyle = '#d9d2c0'; ovale(x, u * p[0], -u * (1.4 + cri * 0.5), u * 0.75, u * 0.7); x.fill();
      x.fillStyle = '#1a1a1a'; ovale(x, u * (p[0] + 0.25), -u * (1.55 + cri * 0.5), u * 0.12, u * 0.12); x.fill();
      x.fillStyle = '#ffb02a'; x.beginPath(); x.moveTo(u * (p[0] + 0.55), -u * (1.4 + cri * 0.5)); x.lineTo(u * (p[0] + 1.35), -u * (1.25 + cri * 0.9)); x.lineTo(u * (p[0] + 0.55), -u * (1.15 + cri * 0.5)); x.lineTo(u * (p[0] + 1.35), -u * (1.05 - cri * 0.2)); x.closePath(); x.fill();
    });
    var g = x.createLinearGradient(0, -u * 1.2, 0, u * 0.6); g.addColorStop(0, '#a07a48'); g.addColorStop(1, '#6b4c28');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 2.4, -u * 1); x.quadraticCurveTo(0, u * 1.8, u * 2.4, -u * 1); x.closePath(); x.fill();
    x.strokeStyle = '#5a3d1e'; x.lineWidth = Math.max(1, u * 0.12);
    for (var i = 0; i < 7; i++) { x.beginPath(); x.moveTo(-u * 2.3 + i * u * 0.7, -u * 0.9); x.lineTo(-u * 1.8 + i * u * 0.6, -u * 0.1 + Math.sin(i) * u * 0.3); x.stroke(); }
  }
  function dRacines(x, u, t, k) {
    var ag = Math.sin(t * 0.8) * 0.02 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.05 : 0);
    x.fillStyle = 'rgba(20,50,40,0.3)'; ovale(x, 0, u * 0.3, u * 8, u * 0.9); x.fill();
    x.strokeStyle = '#6b5236'; x.lineCap = 'round';
    for (var i = 0; i < 9; i++) {
      var dx = (i - 4) * u * 1.75;
      x.lineWidth = u * 0.55; x.beginPath(); x.moveTo(dx * 0.15, -u * 5.5); x.quadraticCurveTo(dx * 0.95, -u * 6.4, dx * 1.05, u * 0.2); x.stroke();
      x.strokeStyle = 'rgba(120,150,130,0.4)'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(dx * 1.05, u * 0.2); x.lineTo(dx * 1.05, u * 1.6); x.stroke();
      x.strokeStyle = '#6b5236';
    }
    x.save(); x.rotate(ag);
    x.lineWidth = u * 1.6; x.beginPath(); x.moveTo(0, -u * 5); x.quadraticCurveTo(u * 0.5, -u * 9, -u * 0.3, -u * 12.5); x.stroke();
    x.lineWidth = u * 0.7; x.beginPath(); x.moveTo(0, -u * 10); x.lineTo(u * 3.5, -u * 12.5); x.moveTo(-u * 0.2, -u * 11); x.lineTo(-u * 3.4, -u * 13); x.stroke();
    [[0, -15, 4.6, 2.8, '#2f7a3a'], [-4, -13.6, 3.4, 2.3, '#3f8f44'], [4.2, -13.4, 3.6, 2.4, '#3f8f44'], [-1.8, -16.8, 3, 2, '#4fa04f'], [2.2, -16.4, 3, 2, '#2a6a32']].forEach(function (f) {
      x.fillStyle = f[4]; ovale(x, u * f[0], u * f[1], u * f[2], u * f[3]); x.fill();
    });
    x.fillStyle = 'rgba(255,255,255,0.12)'; ovale(x, -u * 1.5, -u * 16.5, u * 2, u * 0.9); x.fill();
    x.restore();
  }
  function dHuitre(x, u, t, k) {
    var ouv = k < 1 ? Math.sin(k * Math.PI) * 0.35 : 0;
    x.strokeStyle = '#6b5236'; x.lineWidth = u * 0.55; x.lineCap = 'round'; x.beginPath(); x.moveTo(-u * 2.6, -u * 3.4); x.quadraticCurveTo(-u * 0.2, -u * 3.6, u * 0.4, u * 0.3); x.stroke();
    [[-1.1, -2.2, 0.4], [0.9, -1.4, -0.3], [-0.2, -0.5, 0.1]].forEach(function (p, i) {
      x.save(); x.translate(u * p[0], u * p[1]); x.rotate(p[2]);
      x.fillStyle = '#8f8a80'; ovale(x, 0, 0, u * 1.2, u * 0.85); x.fill();
      x.fillStyle = '#b8b2a6'; x.save(); x.rotate(-ouv * (i === 2 ? 1 : 0.4)); ovale(x, 0, -u * 0.15, u * 1.1, u * 0.65); x.fill(); x.restore();
      x.strokeStyle = 'rgba(80,75,65,0.6)'; x.lineWidth = Math.max(1, u * 0.1); x.beginPath(); x.arc(0, u * 0.1, u * 0.7, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
      if (i === 2 && ouv > 0.1) { x.fillStyle = '#fdfaf2'; ovale(x, 0, u * 0.25, u * 0.25, u * 0.25); x.fill(); }
      x.restore();
    });
  }
  function dOiseau(x, u, t, k) {
    var pic = k < 1 ? Math.sin(k * Math.PI) : 0, cou = Math.sin(t * 0.7) * 0.1;
    x.fillStyle = 'rgba(255,255,255,0.25)'; ovale(x, 0, 0, u * 2.2, u * 0.35); x.fill();
    x.strokeStyle = '#1a1a1a'; x.lineWidth = u * 0.22; x.beginPath(); x.moveTo(-u * 0.3, 0); x.lineTo(-u * 0.2, -u * 3.2); x.moveTo(u * 0.4, 0); x.lineTo(u * 0.3, -u * 3.2); x.stroke();
    x.fillStyle = '#fbfbf6'; ovale(x, 0, -u * 4, u * 2, u * 1.1, -0.25); x.fill();
    x.beginPath(); x.moveTo(-u * 1.6, -u * 3.7); x.lineTo(-u * 3, -u * 3.1); x.lineTo(-u * 1.4, -u * 4.3); x.fill();
    x.save(); x.translate(u * 1.3, -u * 4.6); x.rotate(cou + pic * 0.9);
    x.strokeStyle = '#fbfbf6'; x.lineWidth = u * 0.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(u * 1.4, -u * 1, u * 0.3, -u * 2.4); x.quadraticCurveTo(-u * 0.4, -u * 3.4, u * 0.6, -u * 3.9); x.stroke();
    x.fillStyle = '#fbfbf6'; ovale(x, u * 0.7, -u * 4, u * 0.6, u * 0.45); x.fill();
    x.fillStyle = '#1a1a1a'; ovale(x, u * 0.85, -u * 4.1, u * 0.1, u * 0.1); x.fill();
    x.fillStyle = '#f2c21c'; x.beginPath(); x.moveTo(u * 1.2, -u * 4.15); x.lineTo(u * 2.8, -u * 3.9); x.lineTo(u * 1.2, -u * 3.85); x.closePath(); x.fill();
    x.restore();
  }
  function dRainette(x, u, t, k) {
    var saut = k < 1 ? Math.sin(k * Math.PI) * u * 2 : 0, gorge = 0.5 + 0.5 * Math.sin(t * 4);
    x.save(); x.translate(0, -saut);
    x.fillStyle = '#5cc94a'; ovale(x, 0, -u * 0.9, u * 1.4, u * 0.95); x.fill();
    x.fillStyle = '#4ab43a'; ovale(x, -u * 1.2, -u * 0.4, u * 0.8, u * 0.45, 0.4); x.fill(); ovale(x, u * 1.2, -u * 0.4, u * 0.8, u * 0.45, -0.4); x.fill();
    x.fillStyle = '#ffe27a'; ovale(x, 0, -u * (0.3 - gorge * 0.05), u * (0.6 + gorge * 0.15), u * (0.35 + gorge * 0.1)); x.fill();
    [-0.6, 0.6].forEach(function (dx) {
      x.fillStyle = '#5cc94a'; ovale(x, u * dx, -u * 1.75, u * 0.5, u * 0.5); x.fill();
      x.fillStyle = '#e0302a'; ovale(x, u * dx, -u * 1.8, u * 0.33, u * 0.33); x.fill();
      x.fillStyle = '#1a1a1a'; ovale(x, u * dx, -u * 1.8, u * 0.12, u * 0.2); x.fill();
    });
    x.fillStyle = '#ff9a2a'; [-1.6, -1.1, 1.1, 1.6].forEach(function (dx) { ovale(x, u * dx, -u * 0.05, u * 0.17, u * 0.17); x.fill(); });
    x.restore();
  }
  function dKayak(x, u, t, k) {
    var bob = Math.sin(t * 1.5) * u * 0.25, tg = Math.sin(t * 1.1) * 0.03 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.08 : 0);
    x.fillStyle = 'rgba(15,50,40,0.3)'; ovale(x, 0, u * 0.6, u * 7, u * 0.7); x.fill();
    x.save(); x.translate(0, bob); x.rotate(tg);
    var g = x.createLinearGradient(0, -u * 1.4, 0, u * 0.4); g.addColorStop(0, '#ffe04a'); g.addColorStop(1, '#f0a81c');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 6.8, -u * 0.6); x.quadraticCurveTo(0, -u * 1.9, u * 6.8, -u * 0.6); x.quadraticCurveTo(0, u * 0.9, -u * 6.8, -u * 0.6); x.fill();
    x.fillStyle = '#2a2a30'; ovale(x, 0, -u * 0.8, u * 1.7, u * 0.45); x.fill();
    x.strokeStyle = '#3a3a40'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(-u * 4, -u * 2.6); x.lineTo(u * 4, u * 0.6); x.stroke();
    x.fillStyle = '#e0302a'; ovale(x, -u * 4.4, -u * 2.75, u * 0.9, u * 0.4, 0.38); x.fill(); ovale(x, u * 4.4, u * 0.75, u * 0.9, u * 0.4, 0.38); x.fill();
    x.restore();
  }
  function dRaie(x, u, t, k) {
    var on = Math.sin(t * 2.2) * 0.25 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.4 : 0), dx = Math.sin(t * 0.4) * u * 1.5;
    x.save(); x.translate(dx, 0); x.globalAlpha = 0.85;
    x.strokeStyle = '#4a5a58'; x.lineWidth = u * 0.25; x.lineCap = 'round'; x.beginPath(); x.moveTo(u * 1.8, 0); x.quadraticCurveTo(u * 3.6, u * 0.5 + on * u, u * 5.4, 0); x.stroke();
    x.fillStyle = '#6f7f78'; x.beginPath(); x.moveTo(-u * 2.6, 0); x.quadraticCurveTo(-u * 0.8, -u * (2.6 + on), u * 0.2, -u * (2.8 + on)); x.quadraticCurveTo(u * 1.2, -u * 1, u * 2, 0); x.quadraticCurveTo(u * 1.2, u * 1, u * 0.2, u * (2.8 - on)); x.quadraticCurveTo(-u * 0.8, u * (2.6 - on), -u * 2.6, 0); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.25)'; for (var i = 0; i < 6; i++) { ovale(x, -u * 0.8 + (i % 3) * u * 0.7, (i < 3 ? -1 : 1) * u * 0.8, u * 0.18, u * 0.18); x.fill(); }
    x.fillStyle = '#2a2a2a'; ovale(x, -u * 1.6, -u * 0.4, u * 0.12, u * 0.12); x.fill(); ovale(x, -u * 1.6, u * 0.4, u * 0.12, u * 0.12); x.fill();
    x.restore();
  }
  function dEpuisette(x, u, t, k) {
    var ag = Math.sin(t * 1.1) * 0.03 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.12 : 0);
    x.save(); x.rotate(-0.35 + ag);
    x.strokeStyle = '#b07a42'; x.lineWidth = u * 0.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -u * 6.5); x.stroke();
    x.strokeStyle = '#3a4a5a'; x.lineWidth = u * 0.3; ovale(x, 0, -u * 8.2, u * 1.6, u * 1.8); x.stroke();
    x.save(); ovale(x, 0, -u * 8.2, u * 1.6, u * 1.8); x.clip();
    x.strokeStyle = 'rgba(240,240,230,0.85)'; x.lineWidth = Math.max(1, u * 0.08);
    for (var i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(i * u * 0.4 - u * 2, -u * 10); x.lineTo(i * u * 0.4 + u * 2, -u * 6.4); x.stroke(); x.beginPath(); x.moveTo(i * u * 0.4 + u * 2, -u * 10); x.lineTo(i * u * 0.4 - u * 2, -u * 6.4); x.stroke(); }
    x.restore();
    x.restore();
  }
  var OBJ_MANGROVE = {
    fregate: [dFregate, 0, 4.6, 0], nid: [dNid, -1, 3, 0], racines: [dRacines, -8, 8.5, 0], huitre: [dHuitre, -1.6, 2.9, 0],
    oiseau: [dOiseau, -4.4, 3.8, 0], rainette: [dRainette, -0.9, 2.4, 0], kayak: [dKayak, -0.6, 5.4, 0], raie: [dRaie, 0, 4, 0], epuisette: [dEpuisette, -6, 3.6, 0]
  };
  function placeLettreMangrove(id, b, u) {
    if (id === 'fregate') return [b.x + u * 8.5, b.y + u * 1, 0.7];
    if (id === 'nid') return [b.x - u * 6, b.y - u * 0.5, 0.66];
    if (id === 'racines') return [b.x + u * 2, b.y - b.r - u * 1, 0.75];
    if (id === 'kayak') return [b.x, b.y + u * 3.6, 0.66];
    if (id === 'raie') return [b.x - u * 7, b.y - u * 0.5, 0.66];
    if (id === 'epuisette') return [b.x - u * 6, b.y - u * 2, 0.66];
    return lettreAuDessus(b, u);
  }
  function dessinerMangrove(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.mangrove, bo = {}, i;
    panScene(caches.mangroveFond);
    /* des ronds dans l'eau, et une libellule qui passe */
    for (i = 0; i < 5; i++) {
      var q = ((t * 0.3 + i * 0.23) % 1), rx = PW * (0.12 + i * 0.19), ry = lerp(C.meau + u * 4, C.mpon - u * 3, ((i * 41) % 100) / 100);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 * (1 - q)) + ')'; ctx.lineWidth = Math.max(1, u * 0.12); ovale(ctx, rx, ry, u * (0.5 + q * 3), u * (0.2 + q * 1)); ctx.stroke();
    }
    var lx = PW * (0.5 + Math.sin(t * 0.3) * 0.35), ly = H * 0.42 + Math.sin(t * 1.7) * u * 2, la = Math.sin(t * 50) * 0.3;
    ctx.fillStyle = 'rgba(220,240,255,0.7)'; ovale(ctx, lx - u * 0.4, ly - u * 0.5, u * 0.3, u * 1.1, 0.8 + la); ctx.fill(); ovale(ctx, lx + u * 0.4, ly - u * 0.5, u * 0.3, u * 1.1, -0.8 - la); ctx.fill();
    ctx.strokeStyle = '#1f8ab8'; ctx.lineWidth = u * 0.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lx, ly - u * 0.6); ctx.lineTo(lx, ly + u * 1.4); ctx.stroke();
    Object.keys(OBJ_MANGROVE).forEach(function (id) {
      var d = OBJ_MANGROVE[id], oo = o[id];
      if (id === 'fregate') oo = { x: o.fregate.x + Math.sin(t * 0.25) * u * 6, y: o.fregate.y + Math.sin(t * 0.5) * u, s: o.fregate.s };
      bo[id] = objetSaute(id, oo, d[0], d[1], d[2], d[3]);
    });
    var ordre = ['huitre', 'rainette', 'nid', 'epuisette', 'oiseau', 'raie', 'kayak', 'fregate', 'racines'];
    finScene(bo, cachettesMangrove(), placeLettreMangrove, ordre, u, t);
  }

  /* ===================== Le grand lagon de Simpson Bay ===================== */
  /* On voit le lagon à moitié au-dessus de l'eau et à moitié dessous, comme à travers un masque de plongée.
     En haut : un avion qui arrive à l'aéroport, un petit bateau, un dauphin qui saute, quelqu'un qui nage avec un tuba.
     Sous l'eau : un banc de poissons, un hippocampe, un petit requin timide, le corail et une éponge jaune. */
  var cacheLagon = null;
  function cachettesLagon() { return cacheLagon || (cacheLagon = cachettesDe('lagon')); }
  function geomLagon() {
    var u = C.u;
    C.leau = H * 0.4;
    C.lagon = {
      avion: { x: PW * 0.66, y: H * 0.11, s: u * 1.2 },
      bateau: { x: PW * 0.27, y: C.leau + u * 0.4, s: u * 1.25 },
      dauphin: { x: PW * 0.5, y: C.leau + u * 0.3, s: u * 1.2 },
      tuba: { x: PW * 0.87, y: C.leau + u * 0.6, s: u * 1.2 },
      banc: { x: PW * 0.78, y: H * 0.56, s: u * 1.2 },
      hippocampe: { x: PW * 0.565, y: H * 0.68, s: u * 1.3 },
      requin: { x: PW * 0.75, y: H * 0.75, s: u * 1.2 },
      corail: { x: PW * 0.63, y: H * 0.94, s: u * 1.3 },
      eponge: { x: PW * 0.9, y: H * 0.94, s: u * 1.3 }
    };
  }
  function construireLagon() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(67), eau = C.leau;
    /* le ciel */
    var g = x.createLinearGradient(0, 0, 0, eau); g.addColorStop(0, '#4aa6e8'); g.addColorStop(1, '#cdeefa');
    x.fillStyle = g; x.fillRect(0, 0, PW, eau + 2);
    x.fillStyle = 'rgba(255,255,255,0.75)';
    [[0.2, 0.08, 2.6], [0.42, 0.16, 2], [0.9, 0.07, 2.4]].forEach(function (n) { for (var j = 0; j < 4; j++) { ovale(x, PW * n[0] + (j - 1.5) * u * n[2] * 0.8, H * n[1] + (j % 2) * u * 0.4, u * n[2] * 0.9, u * n[2] * 0.4); x.fill(); } });
    /* les collines et les maisons du bord du lagon */
    x.fillStyle = '#7fae74'; x.beginPath(); x.moveTo(0, eau - H * 0.07); x.quadraticCurveTo(PW * 0.18, eau - H * 0.14, PW * 0.36, eau - H * 0.06); x.quadraticCurveTo(PW * 0.6, eau - H * 0.11, PW * 0.78, eau - H * 0.05); x.quadraticCurveTo(PW * 0.9, eau - H * 0.08, PW, eau - H * 0.04); x.lineTo(PW, eau); x.lineTo(0, eau); x.closePath(); x.fill();
    for (i = 0; i < PW / (u * 3); i++) {
      var mx = i * u * 3 + rnd() * u, mh = u * (1 + rnd() * 1.2), mw = u * (1.3 + rnd());
      x.fillStyle = ['#fbf3e4', '#f6d9a8', '#cfe6f2', '#f4c7c3', '#ffffff'][i % 5]; x.fillRect(mx, eau - mh - u * 0.3, mw, mh);
      x.fillStyle = ['#c4573a', '#3a7fb8', '#d98c3a'][i % 3]; x.beginPath(); x.moveTo(mx - u * 0.2, eau - mh - u * 0.3); x.lineTo(mx + mw / 2, eau - mh - u * 1); x.lineTo(mx + mw + u * 0.2, eau - mh - u * 0.3); x.closePath(); x.fill();
    }
    /* la piste de l'aéroport, toute fine au loin */
    x.fillStyle = '#5d6168'; x.fillRect(PW * 0.6, eau - u * 0.5, PW * 0.3, u * 0.35);
    x.fillStyle = '#ffffff'; for (i = 0; i < 10; i++) x.fillRect(PW * 0.61 + i * PW * 0.029, eau - u * 0.36, PW * 0.012, Math.max(1, u * 0.08));
    /* sous l'eau : du bleu clair en haut vers le bleu profond en bas */
    var ge = x.createLinearGradient(0, eau, 0, H); ge.addColorStop(0, '#3fc4d4'); ge.addColorStop(0.4, '#1f9ab8'); ge.addColorStop(1, '#16708f');
    x.fillStyle = ge; x.fillRect(0, eau, PW, H - eau);
    /* les rayons du soleil qui entrent dans l'eau */
    for (i = 0; i < 7; i++) {
      var rx = PW * (0.15 + i * 0.13);
      x.fillStyle = 'rgba(255,255,255,0.07)'; x.beginPath(); x.moveTo(rx, eau); x.lineTo(rx + u * 3, eau); x.lineTo(rx + u * 9, H); x.lineTo(rx + u * 2, H); x.closePath(); x.fill();
    }
    /* le fond de sable, avec des herbes de mer */
    var fond = H * 0.95;
    x.fillStyle = '#e8d7a6'; x.beginPath(); x.moveTo(PW * 0.4, H); for (i = 0; i <= 16; i++) x.lineTo(PW * (0.4 + i * 0.0375), fond + Math.sin(i * 1.3) * u * 0.5); x.lineTo(PW, H); x.closePath(); x.fill();
    x.strokeStyle = '#3f9a5a'; x.lineCap = 'round';
    for (i = 0; i < 22; i++) {
      var hx = PW * (0.47 + rnd() * 0.5), hh = u * (2 + rnd() * 3); x.lineWidth = u * 0.35;
      x.beginPath(); x.moveTo(hx, fond + u * 0.4); x.quadraticCurveTo(hx + u * (rnd() - 0.5) * 2, fond - hh * 0.5, hx + u * (rnd() - 0.5) * 1.5, fond - hh); x.stroke();
    }
    /* la grève de sable à gauche, où la famille se tient les pieds dans l'eau */
    var gs = x.createLinearGradient(0, H * 0.6, 0, H); gs.addColorStop(0, '#f4e2b4'); gs.addColorStop(1, '#e2c88e');
    x.fillStyle = gs; x.beginPath(); x.moveTo(0, H * 0.56); x.quadraticCurveTo(PW * 0.36, H * 0.6, PW * 0.52, H); x.lineTo(0, H); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(0, H * 0.56); x.quadraticCurveTo(PW * 0.36, H * 0.6, PW * 0.52, H); x.stroke();
    x.fillStyle = 'rgba(160,120,70,0.25)'; for (i = 0; i < 40; i++) { ovale(x, rnd() * PW * 0.4, H * (0.66 + rnd() * 0.32), u * 0.15, u * 0.1); x.fill(); }
    /* la ligne de l'eau, qui brille */
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(0, eau - 1, PW, Math.max(2, u * 0.25));
    caches.lagonFond = t.c;
  }
  function dAvion(x, u, t, k) {
    var pq = Math.sin(t * 0.8) * 0.02 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.06 : 0);
    x.save(); x.rotate(0.06 + pq);
    x.fillStyle = '#e9eef4'; x.beginPath(); x.moveTo(-u * 5, -u * 0.2); x.quadraticCurveTo(-u * 5.6, -u * 1.1, -u * 4, -u * 1.1); x.lineTo(u * 4, -u * 1); x.quadraticCurveTo(u * 5.6, -u * 0.8, u * 5.4, u * 0); x.quadraticCurveTo(u * 4.5, u * 0.7, u * 3, u * 0.7); x.lineTo(-u * 4.4, u * 0.6); x.closePath(); x.fill();
    x.fillStyle = '#c9d2dc'; x.beginPath(); x.moveTo(-u * 0.5, u * 0.2); x.lineTo(u * 1.8, u * 0.3); x.lineTo(-u * 1.6, u * 2.6); x.lineTo(-u * 2.4, u * 2.6); x.closePath(); x.fill();
    x.fillStyle = '#2f6fb5'; x.beginPath(); x.moveTo(-u * 4, -u * 1); x.lineTo(-u * 5.2, -u * 3.2); x.lineTo(-u * 4.3, -u * 3.2); x.lineTo(-u * 3, -u * 1); x.closePath(); x.fill();
    x.fillRect(-u * 4.6, -u * 0.1, u * 9.8, u * 0.25);
    x.fillStyle = '#3a4a5a'; for (var i = 0; i < 8; i++) { ovale(x, -u * 2.8 + i * u * 0.85, -u * 0.45, u * 0.18, u * 0.18); x.fill(); }
    ovale(x, u * 4.7, -u * 0.5, u * 0.45, u * 0.25); x.fill();
    x.fillStyle = '#9aa6b2'; ovale(x, -u * 0.4, u * 1.4, u * 0.8, u * 0.35); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, u * 0.4, u * 1, u * 0.12, u * 0.12); x.fill();
    x.restore();
  }
  function dBateau(x, u, t, k) {
    var tg = Math.sin(t * 1.3) * 0.05 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.1 : 0), bob = Math.sin(t * 1.6) * u * 0.25;
    x.save(); x.translate(0, bob); x.rotate(tg);
    x.fillStyle = 'rgba(0,40,60,0.25)'; ovale(x, 0, u * 0.7, u * 5, u * 0.6); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-u * 4.6, -u * 1.6); x.lineTo(u * 4.8, -u * 1.6); x.quadraticCurveTo(u * 4, u * 0.6, u * 2.6, u * 0.6); x.lineTo(-u * 3.6, u * 0.6); x.closePath(); x.fill();
    x.fillStyle = '#e0503a'; x.fillRect(-u * 4.4, -u * 0.9, u * 8.6, u * 0.4);
    x.fillStyle = '#3a7fb8'; x.fillRect(-u * 2.4, -u * 3.6, u * 3.2, u * 2);
    x.fillStyle = '#cfeaf8'; x.fillRect(-u * 2, -u * 3.2, u * 1.1, u * 1); x.fillRect(-u * 0.6, -u * 3.2, u * 1.1, u * 1);
    x.fillStyle = '#ffffff'; x.fillRect(-u * 2.8, -u * 4, u * 4, u * 0.45);
    x.strokeStyle = '#ffd34d'; x.lineWidth = u * 0.3; ovale(x, u * 2.6, -u * 2.4, u * 0.6, u * 0.6); x.stroke();
    x.restore();
  }
  function dDauphin(x, u, t, k) {
    var saut = k < 1 ? Math.sin(k * Math.PI) * u * 3 : 0, ph = Math.sin(t * 1.2) * 0.08;
    x.fillStyle = 'rgba(255,255,255,0.6)'; ovale(x, 0, u * 0.2, u * 4, u * 0.5); x.fill();
    x.save(); x.translate(0, -saut - u * 0.5); x.rotate(-0.25 + ph + (k < 1 ? (k - 0.5) * 0.9 : 0));
    var g = x.createLinearGradient(0, -u * 3, 0, 0); g.addColorStop(0, '#5f7f99'); g.addColorStop(1, '#a9c0d0');
    x.fillStyle = g; x.beginPath(); x.moveTo(-u * 4, -u * 0.6); x.quadraticCurveTo(-u * 1.5, -u * 3.4, u * 2.4, -u * 2.2); x.quadraticCurveTo(u * 3.6, -u * 1.9, u * 4.6, -u * 1.5); x.quadraticCurveTo(u * 3.6, -u * 1.1, u * 2.6, -u * 1); x.quadraticCurveTo(0, -u * 0.2, -u * 4, -u * 0.6); x.fill();
    x.beginPath(); x.moveTo(-u * 0.6, -u * 2.6); x.lineTo(-u * 0.2, -u * 4); x.lineTo(u * 0.9, -u * 2.5); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-u * 3.8, -u * 0.6); x.lineTo(-u * 5.2, -u * 1.6); x.lineTo(-u * 4.8, -u * 0.4); x.lineTo(-u * 5.3, u * 0.4); x.closePath(); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, u * 2.3, -u * 1.9, u * 0.17, u * 0.17); x.fill();
    x.strokeStyle = 'rgba(40,50,60,0.6)'; x.lineWidth = Math.max(1, u * 0.1); x.beginPath(); x.moveTo(u * 3, -u * 1.35); x.quadraticCurveTo(u * 3.6, -u * 1.3, u * 4.3, -u * 1.5); x.stroke();
    x.restore();
  }
  function dTuba(x, u, t, k) {
    /* une nageuse vue de côté, à la surface : la tête, le masque, le tuba qui sort de l'eau, les palmes */
    var bob = Math.sin(t * 1.5) * u * 0.2, pal = Math.sin(t * 4) * 0.25 + (k < 1 ? Math.sin(k * Math.PI * 6) * 0.4 : 0);
    x.save(); x.translate(0, bob);
    x.fillStyle = 'rgba(255,255,255,0.5)'; ovale(x, 0, 0, u * 5, u * 0.45); x.fill();
    x.fillStyle = '#e8a04a'; x.save(); x.translate(-u * 4.6, u * 0.4); x.rotate(pal); x.beginPath(); x.moveTo(0, 0); x.lineTo(-u * 2, -u * 0.7); x.lineTo(-u * 2, u * 0.7); x.closePath(); x.fill(); x.restore();
    x.fillStyle = '#c98a5a'; x.fillRect(-u * 4.6, u * 0.1, u * 1.6, u * 0.55);
    x.fillStyle = '#e0306a'; x.beginPath(); x.moveTo(-u * 3.2, u * 0.9); x.quadraticCurveTo(-u * 1, -u * 0.2, u * 1.3, u * 0.3); x.lineTo(u * 1.3, u * 1.2); x.quadraticCurveTo(-u * 1, u * 1.6, -u * 3.2, u * 0.9); x.fill();
    x.fillStyle = '#c98a5a'; ovale(x, u * 2.2, u * 0.1, u * 1.15, u * 1.05); x.fill();
    x.fillStyle = '#3a2418'; ovale(x, u * 1.9, -u * 0.5, u * 1.1, u * 0.6); x.fill();
    x.fillStyle = '#ffd34d'; x.fillRect(u * 2.4, -u * 0.35, u * 1.1, u * 0.75);
    x.fillStyle = 'rgba(160,220,250,0.9)'; x.fillRect(u * 2.6, -u * 0.2, u * 0.8, u * 0.45);
    x.strokeStyle = '#ff7a2a'; x.lineWidth = u * 0.32; x.lineCap = 'round'; x.beginPath(); x.moveTo(u * 2.9, u * 0.7); x.lineTo(u * 1.6, u * 0.7); x.lineTo(u * 1.6, -u * 2.6); x.stroke();
    x.restore();
  }
  function petitPoisson(x, px, py, s, c, dir) {
    x.fillStyle = c; x.beginPath(); x.moveTo(px + dir * s, py); x.quadraticCurveTo(px, py - s * 0.6, px - dir * s * 0.6, py); x.quadraticCurveTo(px, py + s * 0.6, px + dir * s, py); x.fill();
    x.beginPath(); x.moveTo(px - dir * s * 0.5, py); x.lineTo(px - dir * s * 1.1, py - s * 0.45); x.lineTo(px - dir * s * 1.1, py + s * 0.45); x.closePath(); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, px + dir * s * 0.55, py - s * 0.1, s * 0.1, s * 0.1); x.fill();
  }
  function dBanc(x, u, t, k) {
    var d = k < 1 ? Math.sin(k * Math.PI) * 1.4 : 0;
    for (var i = 0; i < 11; i++) {
      var a = i * 2.39, rr = u * (1 + (i % 4) * 0.9) * (1 + d), px = Math.cos(a + t * 0.6) * rr * 1.5, py = Math.sin(a + t * 0.6) * rr * 0.6;
      petitPoisson(x, px, py, u * 0.8, ['#ffd34d', '#ff8a3a', '#4ad0e0', '#ffffff'][i % 4], Math.cos(a + t * 0.6 + 1.57) < 0 ? -1 : 1);
    }
  }
  function dHippocampe(x, u, t, k) {
    var bal = Math.sin(t * 1.2) * 0.08 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.2 : 0);
    x.strokeStyle = '#3f9a5a'; x.lineWidth = u * 0.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-u * 0.8, u * 4); x.quadraticCurveTo(-u * 1.6, u * 1, -u * 0.6, -u * 2); x.stroke();
    x.save(); x.rotate(bal);
    x.strokeStyle = '#f0a020'; x.lineWidth = u * 0.6; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(u * 0.4, u * 1.8, -u * 0.6, u * 2); x.quadraticCurveTo(-u * 1.3, u * 1.6, -u * 0.8, u * 1.1); x.stroke();
    x.fillStyle = '#f5b030'; x.beginPath(); x.moveTo(0, u * 0.2); x.quadraticCurveTo(u * 1.4, -u * 1, u * 0.4, -u * 2.6); x.quadraticCurveTo(-u * 0.6, -u * 1.4, 0, u * 0.2); x.fill();
    ovale(x, u * 0.4, -u * 3.1, u * 0.75, u * 0.65); x.fill();
    x.beginPath(); x.moveTo(u * 0.8, -u * 3.3); x.lineTo(u * 2.1, -u * 3); x.lineTo(u * 2.1, -u * 2.7); x.lineTo(u * 0.8, -u * 2.8); x.closePath(); x.fill();
    x.fillStyle = '#ffe08a'; ovale(x, -u * 0.2, -u * 1.4, u * 0.45, u * 0.25, -0.5); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, u * 0.6, -u * 3.2, u * 0.15, u * 0.15); x.fill();
    x.restore();
  }
  function dRequin(x, u, t, k) {
    var on = Math.sin(t * 2) * 0.15 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.3 : 0), dx = Math.sin(t * 0.35) * u * 2;
    x.save(); x.translate(dx, 0);
    x.fillStyle = '#8f8a78'; x.beginPath(); x.moveTo(u * 5, 0); x.quadraticCurveTo(u * 3, -u * 1.5, -u * 1, -u * 1.1); x.quadraticCurveTo(-u * 3, -u * 0.8, -u * 4.2, -u * 0.1); x.quadraticCurveTo(-u * 3, u * 0.8, 0, u * 0.9); x.quadraticCurveTo(u * 3, u * 1, u * 5, 0); x.fill();
    x.beginPath(); x.moveTo(-u * 4, 0); x.lineTo(-u * 6, -u * 1.4 + on * u); x.lineTo(-u * 5.4, u * 0.2); x.lineTo(-u * 5.8, u * 1.2 + on * u); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(u * 0.5, -u * 1.1); x.lineTo(-u * 0.4, -u * 2.2); x.lineTo(-u * 1.2, -u * 1); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(u * 1.5, u * 0.7); x.lineTo(u * 0.6, u * 2); x.lineTo(0, u * 0.8); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)'; ovale(x, u * 1, u * 0.4, u * 3, u * 0.35); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, u * 3.6, -u * 0.35, u * 0.16, u * 0.16); x.fill();
    x.strokeStyle = 'rgba(40,40,40,0.5)'; x.lineWidth = Math.max(1, u * 0.1); x.beginPath(); x.moveTo(u * 4.2, u * 0.3); x.quadraticCurveTo(u * 3.8, u * 0.5, u * 3.4, u * 0.35); x.stroke();
    x.restore();
  }
  function dCorail(x, u, t, k) {
    var ag = Math.sin(t * 0.9) * 0.04 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.08 : 0);
    x.save(); x.rotate(ag);
    x.strokeStyle = '#ff7a8a'; x.lineCap = 'round';
    [[-2.2, -0.5], [-1, -0.2], [0.3, 0.1], [1.5, 0.4], [2.5, 0.6]].forEach(function (b, i) {
      x.lineWidth = u * 0.6; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(u * b[0] * 0.5, -u * 2, u * b[0], -u * (3.6 + (i % 2))); x.stroke();
      x.lineWidth = u * 0.4; x.beginPath(); x.moveTo(u * b[0] * 0.7, -u * 2.6); x.lineTo(u * (b[0] + b[1] * 2), -u * 3.4); x.stroke();
    });
    x.fillStyle = '#ffb0b8'; [[-2.2, -3.6], [-1, -4.6], [0.3, -3.6], [1.5, -4.6], [2.5, -3.6]].forEach(function (p) { ovale(x, u * p[0], u * p[1], u * 0.35, u * 0.35); x.fill(); });
    x.fillStyle = '#c86a3a'; ovale(x, 0, 0, u * 2.4, u * 0.7); x.fill();
    x.restore();
  }
  function dEponge(x, u, t, k) {
    var sq = k < 1 ? Math.sin(k * Math.PI * 2) * 0.1 : 0;
    x.save(); x.scale(1 + sq, 1 - sq);
    [[-1.4, 3.4, 0.9], [0, 4.6, 1], [1.4, 3, 0.85]].forEach(function (p) {
      x.fillStyle = '#e8b81a'; x.beginPath(); x.moveTo(u * (p[0] - p[2]), 0); x.lineTo(u * (p[0] - p[2] * 1.1), -u * p[1]); x.lineTo(u * (p[0] + p[2] * 1.1), -u * p[1]); x.lineTo(u * (p[0] + p[2]), 0); x.closePath(); x.fill();
      x.fillStyle = '#a07a0a'; ovale(x, u * p[0], -u * p[1], u * p[2] * 0.8, u * 0.35); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.25)'; for (var j = 0; j < 4; j++) { ovale(x, u * (p[0] - p[2] * 0.4), -u * (0.8 + j * p[1] * 0.2), u * 0.15, u * 0.15); x.fill(); }
    });
    x.restore();
  }
  var OBJ_LAGON = {
    avion: [dAvion, 0, 4.4, 0], bateau: [dBateau, -1.6, 4.4, 0], dauphin: [dDauphin, -2.4, 4, 0], tuba: [dTuba, 0, 4, 0],
    banc: [dBanc, 0, 4.4, 0], hippocampe: [dHippocampe, -1, 3.2, 0], requin: [dRequin, 0, 4.4, 0], corail: [dCorail, -2.4, 3.4, 0], eponge: [dEponge, -2.2, 3, 0]
  };
  function placeLettreLagon(id, b, u) {
    if (id === 'avion') return [b.x + u * 9, b.y + u * 0.5, 0.7];
    if (id === 'banc') return [b.x - u * 7.5, b.y - u * 1, 0.66];
    if (id === 'tuba') return [b.x - u * 2, b.y - b.r - u * 2, 0.66];
    return lettreAuDessus(b, u);
  }
  function dessinerLagon(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.lagon, bo = {}, i;
    panScene(caches.lagonFond);
    /* la lumière qui danse sous la surface, et des bulles qui montent */
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, u * 0.15);
    for (i = 0; i < 12; i++) {
      var rx = PW * (0.45 + ((i * 37) % 100) / 190) + Math.sin(t + i) * u, ry = C.leau + u * (1.5 + (i % 4) * 1.2);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + u, ry - u * 0.4 * Math.sin(t * 2 + i), rx + u * 2, ry); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(1, u * 0.12);
    for (i = 0; i < 8; i++) {
      var q = (t * 0.25 + i * 0.13) % 1, bx = PW * (0.6 + (i % 4) * 0.1) + Math.sin(t * 2 + i) * u * 0.6, by = lerp(H * 0.93, C.leau + u, q);
      ovale(ctx, bx, by, u * (0.25 + (i % 3) * 0.12), u * (0.25 + (i % 3) * 0.12)); ctx.stroke();
    }
    Object.keys(OBJ_LAGON).forEach(function (id) {
      var d = OBJ_LAGON[id], oo = o[id];
      if (id === 'avion') oo = { x: o.avion.x + Math.sin(t * 0.2) * u * 5, y: o.avion.y + Math.sin(t * 0.4) * u * 0.8, s: o.avion.s };
      bo[id] = objetSaute(id, oo, d[0], d[1], d[2], d[3]);
    });
    var ordre = ['tuba', 'dauphin', 'bateau', 'hippocampe', 'corail', 'eponge', 'requin', 'banc', 'avion'];
    finScene(bo, cachettesLagon(), placeLettreLagon, ordre, u, t);
  }

  /* ===================== Le sommet du pic Paradis ===================== */
  /* En haut de la montagne, sur la terrasse de bois du belvédère. On voit la mer et l'île de Saint-Barth au loin,
     un arc-en-ciel, un hélicoptère, la tyrolienne au-dessus des arbres, un petit singe vert, un quiscale (oiseau noir
     aux yeux jaunes), le sentier en zigzag, un lézard sur une roche, le petit wagon rouge et les jumelles. */
  var cacheSommet = null;
  function cachettesSommet() { return cacheSommet || (cacheSommet = cachettesDe('sommet')); }
  function geomSommet() {
    var u = C.u;
    C.shz = H * 0.36; C.sdeck = H * 0.86;
    C.tyro = { ax: PW * 0.3, ay: H * 0.16, bx: PW * 1.02, by: H * 0.52 };
    var ty = C.tyro, kx = (PW * 0.6 - ty.ax) / (ty.bx - ty.ax);
    C.sommet = {
      arc: { x: PW * 0.47, y: H * 0.33, s: u * 1.2 },
      helico: { x: PW * 0.84, y: H * 0.12, s: u * 1.1 },
      quiscale: { x: PW * 0.16, y: H * 0.3, s: u * 1.3 },
      tyrolienne: { x: PW * 0.6, y: ty.ay + (ty.by - ty.ay) * kx, s: u * 1.2 },
      singe: { x: PW * 0.915, y: H * 0.64, s: u * 1.25 },
      sentier: { x: PW * 0.57, y: H * 0.67, s: u * 1.3 },
      lezard: { x: PW * 0.66, y: H * 0.775, s: u * 1.3 },
      wagon: { x: PW * 0.76, y: C.sdeck + u * 5.5, s: u * 1.3 },
      jumelles: { x: PW * 0.92, y: C.sdeck + u * 5, s: u * 1.3 }
    };
  }
  function arbreRond(x, bx, by, k, u, rnd, couleurs) {
    x.strokeStyle = '#6b5236'; x.lineWidth = u * 0.7 * k; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + u * 0.2 * k, by - u * 4 * k); x.stroke();
    for (var i = 0; i < 4; i++) { x.fillStyle = couleurs[i % couleurs.length]; ovale(x, bx + (rnd() - 0.5) * u * 4 * k, by - u * (4.5 + rnd() * 2) * k, u * (2 + rnd()) * k, u * (1.6 + rnd() * 0.8) * k); x.fill(); }
  }
  function construireSommet() {
    var t = toile(PW, H), x = t.x, u = C.u, i, rnd = graine(29), hz = C.shz, dk = C.sdeck;
    var g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#3f8fd8'); g.addColorStop(1, '#bfe4f6');
    x.fillStyle = g; x.fillRect(0, 0, PW, hz + 2);
    x.fillStyle = 'rgba(255,255,255,0.8)';
    [[0.1, 0.1, 2.4], [0.62, 0.07, 2.2], [0.36, 0.22, 1.6]].forEach(function (n) { for (var j = 0; j < 4; j++) { ovale(x, PW * n[0] + (j - 1.5) * u * n[2] * 0.8, H * n[1] + (j % 2) * u * 0.4, u * n[2] * 0.9, u * n[2] * 0.4); x.fill(); } });
    /* la mer tout en bas, et l'île de Saint-Barth au loin */
    var gm = x.createLinearGradient(0, hz, 0, hz + H * 0.12); gm.addColorStop(0, '#5aa6d0'); gm.addColorStop(1, '#2f86b8');
    x.fillStyle = gm; x.fillRect(0, hz, PW, H * 0.2);
    x.fillStyle = '#8aa3a8'; x.beginPath(); x.moveTo(PW * 0.68, hz + 1); x.quadraticCurveTo(PW * 0.74, hz - u * 2.2, PW * 0.8, hz - u * 0.8); x.quadraticCurveTo(PW * 0.84, hz - u * 1.6, PW * 0.9, hz + 1); x.closePath(); x.fill();
    /* les pentes vertes de la montagne, en couches */
    [['#6fa864', 0.46, 0.1], ['#5a9a52', 0.55, 0.12], ['#4a8a46', 0.66, 0.09]].forEach(function (c, n) {
      x.fillStyle = c[0]; x.beginPath(); x.moveTo(0, H * c[1]);
      for (var j = 0; j <= 12; j++) x.lineTo(PW * j / 12, H * c[1] - Math.sin(j * 0.9 + n * 2) * H * c[2] * 0.3 - (j < 6 ? (6 - j) : 0) * H * 0.012);
      x.lineTo(PW, H); x.lineTo(0, H); x.closePath(); x.fill();
      for (var a = 0; a < PW / (u * 4); a++) arbreRond(x, a * u * 4 + rnd() * u * 2, H * (c[1] + 0.04 + rnd() * 0.06), 0.45 + n * 0.15, u, rnd, ['#2f7a3a', '#3f8f44', '#266a30']);
    });
    /* une grande roche pour le lézard */
    var lz = C.sommet.lezard;
    x.fillStyle = '#8f8a80'; x.beginPath(); x.moveTo(lz.x - u * 6, lz.y + u * 1.5); x.quadraticCurveTo(lz.x - u * 5, lz.y - u * 1.5, lz.x - u * 1, lz.y - u * 0.3); x.quadraticCurveTo(lz.x + u * 3, lz.y - u * 1.2, lz.x + u * 6, lz.y + u * 1.5); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.15)'; ovale(x, lz.x - u * 2, lz.y - u * 0.2, u * 2.5, u * 0.4); x.fill();
    /* l'arbre du quiscale, à gauche, avec sa longue branche */
    var qs = C.sommet.quiscale;
    x.strokeStyle = '#5c4630'; x.lineCap = 'round'; x.lineWidth = u * 1.6; x.beginPath(); x.moveTo(PW * 0.03, H * 0.62); x.quadraticCurveTo(PW * 0.05, H * 0.4, PW * 0.04, H * 0.12); x.stroke();
    x.lineWidth = u * 0.6; x.beginPath(); x.moveTo(PW * 0.045, qs.y + u * 1); x.quadraticCurveTo(qs.x - u * 2, qs.y + u * 0.2, qs.x + u * 4, qs.y + u * 0.6); x.stroke();
    for (i = 0; i < 6; i++) { x.fillStyle = ['#2f7a3a', '#3f8f44', '#276a32'][i % 3]; ovale(x, PW * 0.04 + (rnd() - 0.3) * u * 9, H * (0.08 + rnd() * 0.08), u * (3 + rnd() * 2), u * (2.2 + rnd())); x.fill(); }
    /* le grand arbre du singe, à droite */
    var sg = C.sommet.singe, tx = PW * 0.975;
    x.lineWidth = u * 2; x.beginPath(); x.moveTo(tx, dk); x.quadraticCurveTo(tx - u, H * 0.5, tx + u * 0.5, H * 0.3); x.stroke();
    x.lineWidth = u * 0.8; x.beginPath(); x.moveTo(tx - u * 0.5, sg.y + u * 0.3); x.lineTo(sg.x - u * 4, sg.y + u * 0.6); x.stroke();
    for (i = 0; i < 7; i++) { x.fillStyle = ['#2f7a3a', '#3f8f44', '#276a32'][i % 3]; ovale(x, tx + (rnd() - 0.7) * u * 11, H * (0.27 + rnd() * 0.12), u * (3 + rnd() * 2), u * (2.2 + rnd())); x.fill(); }
    /* le câble de la tyrolienne */
    var ty = C.tyro;
    x.strokeStyle = '#4a4a50'; x.lineWidth = Math.max(1.5, u * 0.22); x.beginPath(); x.moveTo(ty.ax, ty.ay); x.lineTo(ty.bx, ty.by); x.stroke();
    x.fillStyle = '#7a5a3a'; x.fillRect(ty.ax - u * 0.5, ty.ay - u * 0.6, u * 1, H * 0.2);
    x.fillStyle = '#5c4630'; x.fillRect(ty.ax - u * 2, ty.ay - u * 0.8, u * 4, u * 0.7);
    /* la terrasse de bois du belvédère, avec sa rambarde */
    x.fillStyle = 'rgba(30,50,25,0.3)'; x.fillRect(0, dk - u * 0.3, PW, u * 1.2);
    var gp = x.createLinearGradient(0, dk, 0, H); gp.addColorStop(0, '#c09060'); gp.addColorStop(1, '#9a6e42');
    x.fillStyle = gp; x.fillRect(0, dk, PW, H - dk);
    x.strokeStyle = 'rgba(70,40,15,0.4)'; x.lineWidth = 1;
    for (i = 0; i < PW / (u * 2.4); i++) { x.beginPath(); x.moveTo(i * u * 2.4, dk); x.lineTo(i * u * 2.4 - u * 0.8, H); x.stroke(); }
    x.fillStyle = '#7d5530'; for (i = 0; i < PW / (u * 8); i++) x.fillRect(i * u * 8 + u, dk - u * 3.4, u * 0.8, u * 3.6);
    x.fillRect(0, dk - u * 3.5, PW, u * 0.55); x.fillRect(0, dk - u * 1.8, PW, u * 0.35);
    caches.sommetFond = t.c;
  }
  function dArc(x, u, t, k) {
    var al = 0.75 + Math.sin(t * 0.7) * 0.1 + (k < 1 ? Math.sin(k * Math.PI) * 0.25 : 0);
    x.save(); x.globalAlpha = Math.min(1, al); x.lineCap = 'butt';
    ['#ff5a5a', '#ff9a3a', '#ffd84a', '#5ac85a', '#3aa0e8', '#7a5ad8'].forEach(function (c, i) {
      x.strokeStyle = c; x.lineWidth = u * 0.6; x.beginPath(); x.arc(0, 0, u * (8 - i * 0.6), Math.PI, 0); x.stroke();
    });
    x.restore();
    x.fillStyle = 'rgba(255,255,255,0.85)';
    [-6.5, 6.5].forEach(function (cx) { for (var j = 0; j < 3; j++) { ovale(x, u * (cx + (j - 1) * 1.3), -u * (0.3 + (j % 2) * 0.4), u * 1.3, u * 0.8); x.fill(); } });
  }
  function dHelico(x, u, t, k) {
    var pale = Math.sin(t * 30) * u * 5, pq = Math.sin(t * 0.9) * 0.05 + (k < 1 ? Math.sin(k * Math.PI * 3) * 0.12 : 0);
    x.save(); x.rotate(pq);
    x.fillStyle = '#e0403a'; ovale(x, 0, 0, u * 2.6, u * 1.6); x.fill();
    x.fillRect(u * 1.5, -u * 0.5, u * 4, u * 0.6);
    x.beginPath(); x.moveTo(u * 5.3, -u * 0.5); x.lineTo(u * 6, -u * 1.8); x.lineTo(u * 6.3, -u * 1.8); x.lineTo(u * 5.9, 0); x.closePath(); x.fill();
    x.fillStyle = '#bfe6f8'; x.beginPath(); x.moveTo(-u * 2.4, -u * 0.2); x.quadraticCurveTo(-u * 2.2, -u * 1.4, -u * 0.6, -u * 1.45); x.lineTo(-u * 0.6, u * 0.1); x.closePath(); x.fill();
    x.strokeStyle = '#3a3a40'; x.lineWidth = u * 0.25; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 2, u * 2.1); x.lineTo(u * 2, u * 2.1); x.moveTo(-u * 1, u * 1.4); x.lineTo(-u * 1.2, u * 2.1); x.moveTo(u * 1, u * 1.4); x.lineTo(u * 1.2, u * 2.1); x.stroke();
    x.beginPath(); x.moveTo(0, -u * 1.6); x.lineTo(0, -u * 2.2); x.stroke();
    x.strokeStyle = 'rgba(60,60,70,0.7)'; x.lineWidth = u * 0.3; x.beginPath(); x.moveTo(-pale, -u * 2.3); x.lineTo(pale, -u * 2.3); x.stroke();
    x.strokeStyle = 'rgba(60,60,70,0.5)'; x.beginPath(); x.moveTo(u * 6.1, -u * 1.8 - pale * 0.25); x.lineTo(u * 6.1, -u * 1.8 + pale * 0.25); x.stroke();
    x.restore();
  }
  function dQuiscale(x, u, t, k) {
    var tete = Math.sin(t * 1.7) * 0.15 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.4 : 0);
    x.fillStyle = '#16161e';
    x.beginPath(); x.moveTo(-u * 0.6, -u * 1); x.lineTo(-u * 3.4, -u * 0.2); x.lineTo(-u * 3.2, u * 0.4); x.lineTo(-u * 0.4, -u * 0.4); x.closePath(); x.fill();
    ovale(x, 0, -u * 1.3, u * 1.5, u * 1, -0.2); x.fill();
    x.save(); x.translate(u * 1.2, -u * 2); x.rotate(tete);
    ovale(x, 0, 0, u * 0.75, u * 0.7); x.fill();
    x.fillStyle = '#2a2a30'; x.beginPath(); x.moveTo(u * 0.6, -u * 0.15); x.lineTo(u * 1.6, u * 0.05); x.lineTo(u * 0.6, u * 0.25); x.closePath(); x.fill();
    x.fillStyle = '#ffe04a'; ovale(x, u * 0.25, -u * 0.15, u * 0.2, u * 0.2); x.fill();
    x.fillStyle = '#16161e'; ovale(x, u * 0.3, -u * 0.15, u * 0.08, u * 0.08); x.fill();
    x.restore();
    x.fillStyle = 'rgba(90,60,160,0.35)'; ovale(x, -u * 0.2, -u * 1.5, u * 0.9, u * 0.45, -0.2); x.fill();
    x.strokeStyle = '#3a3a3a'; x.lineWidth = Math.max(1, u * 0.12); x.beginPath(); x.moveTo(0, -u * 0.4); x.lineTo(-u * 0.1, u * 0.2); x.moveTo(u * 0.5, -u * 0.4); x.lineTo(u * 0.5, u * 0.2); x.stroke();
  }
  function dTyrolienne(x, u, t, k) {
    /* le chariot sur le câble, puis l'enfant suspendu dans son harnais, qui se balance */
    var bal = Math.sin(t * 1.4) * 0.08 + (k < 1 ? Math.sin(k * Math.PI * 4) * 0.25 : 0);
    x.fillStyle = '#3a3a40'; x.fillRect(-u * 0.8, -u * 0.5, u * 1.6, u * 0.9);
    x.save(); x.rotate(bal);
    x.strokeStyle = '#ff7a2a'; x.lineWidth = u * 0.22; x.beginPath(); x.moveTo(0, u * 0.3); x.lineTo(-u * 0.5, u * 2.8); x.moveTo(0, u * 0.3); x.lineTo(u * 0.5, u * 2.8); x.stroke();
    x.fillStyle = '#ffd34d'; ovale(x, 0, u * 2.6, u * 0.9, u * 0.9); x.fill();
    x.fillStyle = '#c98a5a'; ovale(x, 0, u * 2.6, u * 0.6, u * 0.62); x.fill();
    x.fillStyle = '#3aa0e8'; x.fillRect(-u * 0.75, u * 3.4, u * 1.5, u * 1.6);
    x.fillStyle = '#2a2a30'; x.fillRect(-u * 0.85, u * 4.7, u * 1.7, u * 0.5);
    x.strokeStyle = '#c98a5a'; x.lineWidth = u * 0.32; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 0.6, u * 3.6); x.lineTo(-u * 0.5, u * 1.6); x.moveTo(u * 0.6, u * 3.6); x.lineTo(u * 0.5, u * 1.6); x.stroke();
    x.strokeStyle = '#2a4a7a'; x.lineWidth = u * 0.4; x.beginPath(); x.moveTo(-u * 0.4, u * 5.1); x.lineTo(-u * 0.9, u * 6.4); x.moveTo(u * 0.4, u * 5.1); x.lineTo(u * 1.2, u * 6.2); x.stroke();
    x.fillStyle = '#1a1a22'; ovale(x, -u * 0.2, u * 2.5, u * 0.08, u * 0.08); x.fill(); ovale(x, u * 0.2, u * 2.5, u * 0.08, u * 0.08); x.fill();
    x.strokeStyle = '#1a1a22'; x.lineWidth = Math.max(1, u * 0.08); x.beginPath(); x.arc(0, u * 2.75, u * 0.22, 0.2, Math.PI - 0.2); x.stroke();
    x.restore();
  }
  function dSinge(x, u, t, k) {
    var q = Math.sin(t * 1.3) * 0.3, bras = k < 1 ? Math.sin(k * Math.PI * 4) * 0.6 : 0;
    x.strokeStyle = '#8f8a5a'; x.lineWidth = u * 0.4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 0.6, -u * 0.6); x.quadraticCurveTo(-u * 1.6, u * 1.8 + q * u, -u * 0.6, u * 3.2); x.stroke();
    x.fillStyle = '#a9a06a'; ovale(x, 0, -u * 1.4, u * 1.3, u * 1.5); x.fill();
    x.save(); x.translate(u * 0.9, -u * 2.2); x.rotate(-0.8 - bras);
    x.lineWidth = u * 0.45; x.beginPath(); x.moveTo(0, 0); x.lineTo(u * 1.8, 0); x.stroke();
    x.restore();
    x.lineWidth = u * 0.45; x.beginPath(); x.moveTo(-u * 0.6, -u * 0.4); x.lineTo(-u * 0.9, u * 0.2); x.moveTo(u * 0.5, -u * 0.4); x.lineTo(u * 0.8, u * 0.2); x.stroke();
    x.fillStyle = '#a9a06a'; ovale(x, 0, -u * 3.3, u * 1.05, u * 1); x.fill();
    x.fillStyle = '#e8d8b8'; ovale(x, -u * 0.9, -u * 3.3, u * 0.35, u * 0.4); x.fill(); ovale(x, u * 0.9, -u * 3.3, u * 0.35, u * 0.4); x.fill();
    x.fillStyle = '#2a2420'; ovale(x, 0, -u * 3.1, u * 0.65, u * 0.55); x.fill();
    x.fillStyle = '#ffffff'; ovale(x, -u * 0.25, -u * 3.3, u * 0.14, u * 0.14); x.fill(); ovale(x, u * 0.25, -u * 3.3, u * 0.14, u * 0.14); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, -u * 0.25, -u * 3.3, u * 0.07, u * 0.07); x.fill(); ovale(x, u * 0.25, -u * 3.3, u * 0.07, u * 0.07); x.fill();
  }
  function dSentier(x, u, t, k) {
    /* le sentier en zigzag qui monte, avec un petit panneau de bois */
    var ag = k < 1 ? Math.sin(k * Math.PI * 3) * 0.12 : 0;
    x.strokeStyle = '#d9b77a'; x.lineWidth = u * 0.9; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(-u * 4, u * 0.5); x.lineTo(u * 3, -u * 1); x.lineTo(-u * 2.5, -u * 2.6); x.lineTo(u * 2.2, -u * 4); x.lineTo(-u * 1.5, -u * 5.4); x.stroke();
    x.strokeStyle = 'rgba(120,90,40,0.35)'; x.lineWidth = Math.max(1, u * 0.12);
    x.beginPath(); x.moveTo(-u * 4, u * 0.5); x.lineTo(u * 3, -u * 1); x.lineTo(-u * 2.5, -u * 2.6); x.lineTo(u * 2.2, -u * 4); x.lineTo(-u * 1.5, -u * 5.4); x.stroke();
    x.save(); x.translate(u * 3.8, u * 0.6); x.rotate(ag);
    x.fillStyle = '#7d5530'; x.fillRect(-u * 0.2, -u * 3.6, u * 0.4, u * 3.6);
    x.fillStyle = '#a8784a'; x.beginPath(); x.moveTo(-u * 0.4, -u * 3.6); x.lineTo(u * 1.8, -u * 3.6); x.lineTo(u * 2.4, -u * 3.1); x.lineTo(u * 1.8, -u * 2.6); x.lineTo(-u * 0.4, -u * 2.6); x.closePath(); x.fill();
    x.restore();
  }
  function dLezard(x, u, t, k) {
    var q = Math.sin(t * 2) * 0.2, cou = k < 1 ? Math.sin(k * Math.PI * 4) * 0.25 : 0;
    x.strokeStyle = '#5fae3a'; x.lineWidth = u * 0.4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-u * 1.4, -u * 0.3); x.quadraticCurveTo(-u * 3, -u * 0.2 + q * u, -u * 4, u * 0.3); x.stroke();
    x.fillStyle = '#6fc048'; ovale(x, 0, -u * 0.4, u * 1.8, u * 0.55); x.fill();
    x.lineWidth = u * 0.25; [[-0.9, 1], [0.9, 1]].forEach(function (p) { x.beginPath(); x.moveTo(u * p[0], -u * 0.2); x.lineTo(u * (p[0] - 0.3), u * 0.3); x.moveTo(u * p[0], -u * 0.5); x.lineTo(u * (p[0] + 0.2), -u * 1); x.stroke(); });
    x.save(); x.translate(u * 1.7, -u * 0.5); x.rotate(-0.15 - cou);
    x.fillStyle = '#6fc048'; ovale(x, u * 0.5, 0, u * 0.75, u * 0.42); x.fill();
    x.fillStyle = '#1a1a22'; ovale(x, u * 0.6, -u * 0.12, u * 0.1, u * 0.1); x.fill();
    x.restore();
    x.fillStyle = 'rgba(255,255,255,0.25)'; ovale(x, 0, -u * 0.6, u * 1.2, u * 0.15); x.fill();
  }
  function dWagon(x, u, t, k) {
    var roule = k < 1 ? Math.sin(k * Math.PI) * u * 1.5 : 0;
    x.save(); x.translate(roule, 0);
    x.fillStyle = 'rgba(60,35,15,0.25)'; ovale(x, 0, 0, u * 3.4, u * 0.45); x.fill();
    x.fillStyle = '#ff9a2a'; [-1.4, 0, 1.4, -0.7, 0.7].forEach(function (cx, i) { ovale(x, u * cx, -u * (2.8 + (i > 2 ? 0.6 : 0)), u * 0.75, u * 0.6); x.fill(); });
    x.fillStyle = '#e0403a'; x.fillRect(-u * 2.8, -u * 2.6, u * 5.6, u * 1.8);
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(-u * 2.8, -u * 2.6, u * 5.6, u * 0.35);
    x.strokeStyle = '#3a3a40'; x.lineWidth = u * 0.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(u * 2.8, -u * 1.4); x.lineTo(u * 4.6, -u * 2.8); x.stroke();
    x.fillStyle = '#2a2a30'; [-1.8, 1.8].forEach(function (cx) { ovale(x, u * cx, -u * 0.55, u * 0.6, u * 0.6); x.fill(); });
    x.fillStyle = '#9aa0a8'; [-1.8, 1.8].forEach(function (cx) { ovale(x, u * cx, -u * 0.55, u * 0.22, u * 0.22); x.fill(); });
    x.restore();
  }
  function dJumelles(x, u, t, k) {
    /* les grosses jumelles du belvédère, sur leur pied */
    var tour = Math.sin(t * 0.5) * 0.08 + (k < 1 ? Math.sin(k * Math.PI * 2) * 0.3 : 0);
    x.fillStyle = 'rgba(60,35,15,0.25)'; ovale(x, 0, 0, u * 2, u * 0.4); x.fill();
    x.fillStyle = '#3a6a4a'; x.fillRect(-u * 0.45, -u * 5, u * 0.9, u * 5); x.fillRect(-u * 1.4, -u * 0.5, u * 2.8, u * 0.5);
    x.save(); x.translate(0, -u * 5.6); x.rotate(tour);
    x.fillStyle = '#2f5a3e'; x.fillRect(-u * 1.8, -u * 0.9, u * 3.6, u * 1.8);
    x.fillStyle = '#3a6a4a'; ovale(x, -u * 0.95, -u * 1.1, u * 0.85, u * 0.5); x.fill(); ovale(x, u * 0.95, -u * 1.1, u * 0.85, u * 0.5); x.fill();
    x.fillStyle = '#9fd8f0'; ovale(x, -u * 0.95, -u * 1.1, u * 0.55, u * 0.3); x.fill(); ovale(x, u * 0.95, -u * 1.1, u * 0.55, u * 0.3); x.fill();
    x.restore();
  }
  var OBJ_SOMMET = {
    arc: [dArc, -6, 6.5, 0], helico: [dHelico, 0, 5, 0], quiscale: [dQuiscale, -1.5, 3, 0], tyrolienne: [dTyrolienne, 2.8, 3.8, 0],
    singe: [dSinge, -2.2, 3.4, 0], sentier: [dSentier, -2.4, 4.2, 0], lezard: [dLezard, -0.5, 3.2, 0], wagon: [dWagon, -1.8, 3.6, 0], jumelles: [dJumelles, -3.6, 3.6, 0]
  };
  function placeLettreSommet(id, b, u) {
    if (id === 'arc') return [b.x, b.y - u * 3, 0.7];
    if (id === 'helico') return [b.x - u * 9, b.y + u * 1, 0.7];
    if (id === 'tyrolienne') return [b.x - u * 6, b.y + u * 1.5, 0.66];
    if (id === 'singe') return [b.x - u * 6, b.y - u * 1, 0.66];
    if (id === 'jumelles') return [b.x - u * 5.5, b.y - u * 1, 0.66];
    return lettreAuDessus(b, u);
  }
  function dessinerSommet(dt) {
    cibles = [];
    var u = C.u, t = temps, o = C.sommet, bo = {}, i;
    panScene(caches.sommetFond);
    /* des papillons qui passent et un nuage qui glisse */
    for (i = 0; i < 3; i++) {
      var px = PW * (0.3 + i * 0.22) + Math.sin(t * 0.5 + i * 2) * u * 6, py = H * (0.5 + i * 0.05) + Math.sin(t * 1.9 + i) * u * 1.5, al = Math.abs(Math.sin(t * 9 + i)) * u * 0.8 + u * 0.2;
      ctx.fillStyle = ['#ffd34d', '#ff8ad0', '#7ad0ff'][i]; ovale(ctx, px - u * 0.45, py, al, u * 0.6); ctx.fill(); ovale(ctx, px + u * 0.45, py, al, u * 0.6); ctx.fill();
      ctx.fillStyle = '#2a2a30'; ctx.fillRect(px - u * 0.1, py - u * 0.5, u * 0.2, u * 1);
    }
    Object.keys(OBJ_SOMMET).forEach(function (id) {
      var d = OBJ_SOMMET[id], oo = o[id];
      if (id === 'helico') oo = { x: o.helico.x + Math.sin(t * 0.3) * u * 4, y: o.helico.y + Math.sin(t * 0.9) * u * 0.8, s: o.helico.s };
      bo[id] = objetSaute(id, oo, d[0], d[1], d[2], d[3]);
    });
    var ordre = ['jumelles', 'wagon', 'lezard', 'sentier', 'singe', 'tyrolienne', 'quiscale', 'helico', 'arc'];
    finScene(bo, cachettesSommet(), placeLettreSommet, ordre, u, t);
  }

  /* ===================== Effets : étincelles ===================== */
  function etincelles(cx, cy, n, couleurs) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = hasard(80, 260);
      effets.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, vie: 1, c: couleurs[i % couleurs.length], r: hasard(3, 7) });
    }
  }
  function dessinerEffets(dt) {
    for (var i = effets.length - 1; i >= 0; i--) {
      var e = effets[i];
      e.vie -= dt * 0.8; if (e.vie <= 0) { effets.splice(i, 1); continue; }
      e.vy += 300 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      ctx.globalAlpha = Math.min(1, e.vie * 1.5); ctx.fillStyle = e.c; ctx.fillRect(e.x - e.r / 2, e.y - e.r / 2, e.r, e.r * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  /* ===================== Zoom de la carte vers un lieu ===================== */
  function dessinerZoom() {
    var k = Math.min(1, (Date.now() - zoom.t0) / zoom.duree), kk = adoucir(k), z = 1 + kk * 5;
    ctx.save(); ctx.translate(zoom.x, zoom.y); ctx.scale(z, z); ctx.translate(-zoom.x, -zoom.y);
    ctx.drawImage(caches.carte, 0, 0, W, H);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, (kk - 0.55) / 0.45) + ')'; ctx.fillRect(0, 0, W, H);
    if (k >= 1) { var f = zoom.fin; zoom = null; f(); }
  }

  /* ===================== Boucle ===================== */
  function boucle(ts) {
    raf = 0;
    if (!visible) return;
    var dt = dernier ? Math.min(0.1, (ts - dernier) / 1000) : 0.016;
    if (dt < 1 / 32 && dernier) { raf = requestAnimationFrame(boucle); return; }   /* environ 30 images par seconde */
    dernier = ts; temps += dt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (zoom) dessinerZoom();
    else if (mode === 'carte') dessinerCarte(dt);
    else if (mode === 'port') dessinerPort(dt);
    else if (mode === 'plage') dessinerPlage(dt);
    else if (mode === 'restaurant') dessinerResto(dt);
    else if (mode === 'carnaval') dessinerCarnaval(dt);
    else if (mode === 'hotel') dessinerHotel(dt);
    else if (mode === 'mangrove') dessinerMangrove(dt);
    else if (mode === 'lagon') dessinerLagon(dt);
    else if (mode === 'sommet') dessinerSommet(dt);
    dessinerEffets(dt);
    if (fondu > 0) { ctx.fillStyle = 'rgba(255,255,255,' + fondu + ')'; ctx.fillRect(0, 0, W, H); fondu = Math.max(0, fondu - dt * 2); }
    raf = requestAnimationFrame(boucle);
  }
  var fondu = 0;
  function demarrerBoucle() { if (!raf && visible) { dernier = 0; raf = requestAnimationFrame(boucle); } }

  function redimensionner() {
    if (!cv) return;
    var b = conteneur.getBoundingClientRect();
    W = Math.max(320, Math.round(b.width || window.innerWidth)); H = Math.max(320, Math.round(b.height || window.innerHeight));
    var px = W * H, coeurs = navigator.hardwareConcurrency || 4, maxPx = coeurs <= 3 ? 1.5e6 : 2.2e6; /* vieux iPad (Air 2) : moins de mémoire pour les décors */
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPx / px));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    geometrie(); geomPort(); geomPlage(); geomResto(); geomCarnaval(); geomHotel(); geomMangrove(); geomLagon(); geomSommet();
    caches = {};
    construireCarte(); construirePort(); construirePlage(); construireResto(); construireCarnaval(); construireHotel(); construireMangrove(); construireLagon(); construireSommet(); preparerAnimCarte();
  }

  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function animer(duree, f) {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      (function tour() { var k = Math.min(1, (Date.now() - t0) / duree); f(k); if (k < 1) setTimeout(tour, 30); else resolve(); })();
    });
  }

  /* ===================== Petits copains pendant le tracé ===================== */
  var copains = { cv: null, x: null, actif: false, saut: 0, raf: 0 };
  function bouclerCopains() {
    copains.raf = 0;
    if (!copains.actif || !copains.cv) return;
    var c = copains.cv, x = copains.x, w = c.clientWidth || 160, h = c.clientHeight || 160, d = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    var t = Date.now() / 1000, k = copains.saut ? (Date.now() - copains.saut) / 1200 : 1;
    var saut = k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) : 0;
    if (k >= 1) copains.saut = 0;
    var hh = h * 0.95 / 0.6;
    P.dessiner(x, 'grande', w * 0.36, h * 0.98, hh, tenue('grande'), { saut: saut, bras: saut ? 1 : 0.15 + Math.sin(t * 2) * 0.1, bouche: saut ? 'ouverte' : 'sourire', regard: 0.6 });
    P.dessiner(x, 'chien', w * 0.66, h * 0.98, hh * 0.85, tenue('chien'), { saut: saut * 0.6, queue: t * 14, langue: true });
    copains.raf = requestAnimationFrame(bouclerCopains);
  }

  /* ===================== API ===================== */
  window.ILE_MONDE = {
    LIEUX: LIEUX.map(function (l) { return l.id; }),
    init: function (el, o) {
      conteneur = el; opts = o || {};
      cv = document.createElement('canvas'); cv.className = 'monde-toile';
      el.appendChild(cv); ctx = cv.getContext('2d');
      /* glisser le décor du port avec le doigt (téléphone en hauteur) */
      if (cv.addEventListener) {
        cv.addEventListener('pointerdown', function (e) { pan.glisse = false; pan.de = e.clientX; pan.x0 = pan.x; });
        cv.addEventListener('pointermove', function (e) {
          if (pan.de == null || !SCENES_M[mode] || pan.max <= 0) return;
          var d = e.clientX - pan.de;
          if (Math.abs(d) > 12) { pan.glisse = true; pan.anim = null; }
          if (pan.glisse) pan.x = Math.max(0, Math.min(pan.max, pan.x0 - d));
        });
        var fin = function () { pan.de = null; };
        cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
      }
      redimensionner();
      var tm = 0;
      window.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(function () { if (visible) redimensionner(); else W = 0; }, 200); });
      window.addEventListener('orientationchange', function () { setTimeout(function () { if (visible) redimensionner(); else W = 0; }, 400); });
    },
    /* etats : { port: {etat:'ouvert'}, pinel: {etat:'prix', prix:4}, plage: {etat:'bientot'} ... } */
    lieux: function (etats) { etatLieux = etats || {}; },
    /* m : { 'P@pelican': true } = lettre déjà tracée aujourd'hui à cet endroit */
    lettresFaites: function (m) { lettresFaites = m || {}; },
    reveler: function (objet) { revelees[objet] = true; },
    oublier: function () { revelees = {}; },
    /* ce qui est caché dans un lieu (par défaut, le lieu affiché) : { pelican: 'P', ... } */
    cachettes: function (lieu) { var l = lieu || mode; return l === 'plage' ? cachettesPlage() : l === 'restaurant' ? cachettesResto() : l === 'carnaval' ? cachettesCarnaval() : l === 'hotel' ? cachettesHotel() : l === 'mangrove' ? cachettesMangrove() : l === 'lagon' ? cachettesLagon() : l === 'sommet' ? cachettesSommet() : cachettesPort(); },
    /* Une petite image de l'objet, découpée dans la scène (pour l'écran d'écoute). */
    vignette: function (id) {
      var b = null, k;
      for (k = 0; k < cibles.length; k++) if (cibles[k].type === 'objet' && cibles[k].id === id) b = cibles[k];
      if (!b) return null;
      var r = Math.max(b.r * 1.25, C.u * 5), c = document.createElement('canvas'), n = 240;
      c.width = n; c.height = n;
      var x = c.getContext('2d');
      try { x.drawImage(cv, (b.x - r) * dpr, (b.y - r) * dpr, r * 2 * dpr, r * 2 * dpr, 0, 0, n, n); } catch (e) { return null; }
      return c;
    },
    famille: function (lieu) { famille.lieu = lieu; famille.vers = null; },
    /* garder : on revient dans le lieu (après une lettre), sans refaire le glissement d'arrivée */
    montrer: function (quoi, garder) {
      var etait = visible;
      if (!W || !caches.carte) redimensionner();
      mode = quoi; visible = true; conteneur.style.display = 'block';
      if (SCENES_M[quoi] && pan.max > 0 && !garder) { pan.x = 0; pan.anim = { de: pan.max, a: 0, t0: Date.now() + 500, duree: 2200 }; pan.x = pan.max; }
      if (etait) fondu = 0.9;
      demarrerBoucle();
    },
    cacher: function () { visible = false; conteneur.style.display = 'none'; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    mode: function () { return visible ? mode : 'cache'; },
    toucher: function (cx, cy) {
      if (!visible || zoom) return null;
      if (pan.glisse) { pan.glisse = false; return null; }
      var b = cv.getBoundingClientRect(), x = cx - b.left, y = cy - b.top, meilleur = null, dm = 1e9;
      /* une lettre trouvée gagne toujours; sinon on prend la cible la plus proche, en tenant compte de sa taille */
      cibles.forEach(function (c) {
        var d = Math.sqrt(Math.pow(c.x - x, 2) + Math.pow(c.y - y, 2)), r = Math.max(c.r, 26);
        if (d > r) return;
        var score = (c.type === 'lettre' ? 0 : 1) + d / r;
        if (score < dm) { dm = score; meilleur = c; }
      });
      return meilleur ? { type: meilleur.type, id: meilleur.id, objet: meilleur.objet || null, x: meilleur.x + b.left, y: meilleur.y + b.top } : null;
    },
    /* La famille marche jusqu'au lieu, puis on zoome dedans. */
    allerVers: function (id) {
      var l = lieuParId(id), dep = famille.vers ? famille.vers : (function () { var p = positionLieu(lieuParId(famille.lieu)); return [p[0] + C.r * 1.4, p[1] + C.r * 0.15]; })();
      var arr = positionLieu(l);
      var dist = Math.sqrt(Math.pow(arr[0] - dep[0], 2) + Math.pow(arr[1] - dep[1], 2));
      famille.de = dep; famille.vers = [arr[0] + C.r * 1.4, arr[1] + C.r * 0.15]; famille.t0 = Date.now(); famille.duree = id === famille.lieu ? 300 : Math.min(2600, 500 + dist * 4);
      return attendre(famille.duree + 150).then(function () {
        famille.lieu = id; famille.vers = null;
        return new Promise(function (resolve) { zoom = { x: arr[0], y: arr[1] - C.r, t0: Date.now(), duree: 850, fin: resolve }; });
      });
    },
    position: function (type, id, objet) {
      var b = cv.getBoundingClientRect();
      for (var i = 0; i < cibles.length; i++) if (cibles[i].type === type && cibles[i].id === id && (!objet || cibles[i].objet === objet)) return { x: cibles[i].x + b.left, y: cibles[i].y + b.top };
      return null;
    },
    reagir: function (qui) { reactions[qui] = Date.now(); },
    feter: function () { anims.fete = Date.now(); etincelles(W * 0.35, H * 0.7, 40, ['#ffd34d', '#ff6b6b', '#3fb4c9', '#8bd17c', '#ffffff']); },
    etincelles: function (cx, cy) { var b = cv.getBoundingClientRect(); etincelles(cx - b.left, cy - b.top, 24, ['#ffd34d', '#fff3a6', '#ffffff']); },
    /* Ce que fait l'objet quand on le touche ou quand sa lettre est réussie. */
    action: function (id, grande) {
      var a;
      if (id === 'pelican') { a = anims.pelican = { vol: 0 }; return animer(2600, function (k) { a.vol = k < 1 ? k : 0; }); }
      if (id === 'poisson') { (anims.poisson = anims.poisson || {}).t0 = Date.now(); return attendre(900); }
      if (id === 'iguane') {
        a = anims.iguane = anims.iguane || {};
        if (!grande) { a.reveil = true; return attendre(1200).then(function () { a.reveil = false; }); }
        a.reveil = true;
        return animer(2200, function (k) { a.marche = k < 1 ? 1 : 0; a.dx = Math.sin(k * Math.PI) * C.u * 6; a.dy = -Math.sin(k * Math.PI) * C.u * 0.6; })
          .then(function () { a.dx = 0; a.dy = 0; return attendre(2500); }).then(function () { a.reveil = false; });
      }
      if (id === 'voilier') {
        a = anims.voilier = anims.voilier || { voile: 0.25 };
        if (!grande) return animer(800, function (k) { a.dx = Math.sin(k * Math.PI) * C.u * 2; });
        return animer(1400, function (k) { a.voile = 0.25 + 0.75 * adoucir(k); })
          .then(function () { return animer(3000, function (k) { a.dx = Math.sin(k * Math.PI) * W * 0.18; }); })
          .then(function () { a.dx = 0; });
      }
      if (id === 'yacht') {
        a = anims.yacht = anims.yacht || {};
        return animer(grande ? 2600 : 900, function (k) { a.dx = Math.sin(k * Math.PI) * C.u * (grande ? 8 : 2); });
      }
      if (id === 'soleil' || id === 'taxi' || id === 'goeland' || id === 'ancre' || id === 'fort' || id === 'nuage' || id === 'maison' || id === 'corde' || id === 'bouee' || id === 'rocher' || id === 'quai' || id === 'hublot' || id === 'drapeau') {
        var cible = id === 'hublot' || id === 'drapeau' ? 'yacht' : id;
        (anims[cible] = anims[cible] || {}).t0 = Date.now();
        if (id === 'hublot' || id === 'drapeau') { a = anims.yacht; return animer(grande ? 1600 : 700, function (k) { a.dx = Math.sin(k * Math.PI) * C.u * (grande ? 4 : 1.5); }); }
        return attendre(grande ? 1600 : 700);
      }
      if (id === 'windsurf') {
        a = anims.windsurf = anims.windsurf || {};
        return animer(grande ? 3200 : 900, function (k) { a.dx = Math.sin(k * Math.PI) * (grande ? W * 0.2 : C.u * 2); });
      }
      if (id === 'crabe') {
        a = anims.crabe = anims.crabe || {};
        return animer(grande ? 2400 : 900, function (k) { a.dx = k < 1 ? Math.sin(k * Math.PI * 2) * C.u * (grande ? 6 : 2) : 0; }).then(function () { a.dx = 0; });
      }
      if (id === 'char') {
        a = anims.char = anims.char || {}; a.t0 = Date.now();
        return animer(grande ? 3000 : 900, function (k) { a.dx = Math.sin(k * Math.PI) * C.u * (grande ? 10 : 2); });
      }
      if (OBJ_RESTO[id] || OBJ_CARNAVAL[id] || OBJ_HOTEL[id] || OBJ_MANGROVE[id] || OBJ_LAGON[id] || OBJ_SOMMET[id] || id === 'table') {
        (anims[id] = anims[id] || {}).t0 = Date.now();
        return attendre(grande ? 1600 : 900);
      }
      if (ACTIONS_PLAGE.indexOf(id) >= 0) {
        (anims[id] = anims[id] || {}).t0 = Date.now();
        if (id === 'ballon') anims.ballon.rot = (anims.ballon.rot || 0) + 6;
        return attendre(grande ? 1600 : 800);
      }
      return attendre(300);
    },
    copains: function (canvas, oui) {
      if (canvas && copains.cv !== canvas) { copains.cv = canvas; copains.x = canvas.getContext('2d'); }
      copains.actif = !!oui;
      if (oui && !copains.raf) copains.raf = requestAnimationFrame(bouclerCopains);
    },
    copainsSautent: function () { copains.saut = Date.now(); },
    rafraichir: function () { /* les tenues sont lues à chaque image */ }
  };
})();
