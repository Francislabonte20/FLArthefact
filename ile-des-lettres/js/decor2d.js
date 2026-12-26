/* L'île des lettres : l'île dessinée et animée (canvas 2D).
   Ciel, nuages, soleil, montagnes, mer qui scintille, vagues, île avec maisons colorées et palmiers dans le vent,
   oiseaux, poissons qui sautent, tortue, crabe, papillons, voilier au loin.
   Les récompenses (iguane, voilier, yacht) arrivent avec une animation puis restent sur l'île.
   Léger : les parties fixes sont dessinées une seule fois dans des images en mémoire. */
(function () {
  'use strict';

  var cv, ctx, W = 0, H = 0, dpr = 1, dprMax = 1.5;
  var caches = {}, boucle = false, dernier = 0, temps = 0, accumulateur = 0;
  var enPause = false, nuit = 0, nuitCible = 0, simple = false, fpsCible = 30;
  var mesures = [], etapeGouverneur = 0;
  var G = {};                                    /* géométrie calculée au redimensionnement */
  var nuages = [], oiseaux = [], poissons = [], scintilles = [], coraux = [], vagues = [], etoiles = [], papillons = [];
  var tortue = null, crabe = null, voilierLoin = null, eclats = [];
  var recompenses = {}, arrivees = [], invitation = false;

  /* ---------- Outils ---------- */
  function hasard(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function melange(c1, c2, t) {
    var a = hex(c1), b = hex(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function adoucir(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rebond(t) { var c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function toile(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, x: x };
  }
  /* Copie d'une image, assombrie et bleutée pour le soir (seulement là où il y a du dessin). */
  function teinter(source, couleur) {
    var c = document.createElement('canvas'); c.width = source.width; c.height = source.height;
    var x = c.getContext('2d');
    x.drawImage(source, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = couleur; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function ellipse(x, cx, cy, rx, ry) { x.beginPath(); x.ellipse ? x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2) : ellipseVieux(x, cx, cy, rx, ry); }
  function ellipseVieux(x, cx, cy, rx, ry) { x.save(); x.translate(cx, cy); x.scale(rx, ry); x.arc(0, 0, 1, 0, Math.PI * 2); x.restore(); }

  /* ---------- Géométrie selon l'écran ---------- */
  function calculer() {
    var portrait = H > W;
    G.portrait = portrait;
    G.horizon = H * (portrait ? 0.40 : 0.47);
    G.iw = Math.min(W * (portrait ? 0.86 : 0.62), H * 1.05);    /* largeur de l'île */
    G.ih = G.iw * 0.30;
    G.cx = W * 0.5;
    G.cy = G.horizon + (H - G.horizon) * (portrait ? 0.38 : 0.46);
    G.u = G.iw / 100;                                          /* unité de dessin proportionnelle à l'île */
    G.soleil = { x: W * 0.83, y: H * 0.15, r: Math.min(W, H) * 0.065 };
  }

  /* ---------- Parties fixes, dessinées une fois ---------- */
  function construireMontagnes() {
    var t = toile(W, G.horizon + 2), x = t.x, hz = G.horizon;
    function chaine(couleur, base, haut, freq, phase, de, a) {
      x.beginPath(); x.moveTo(W * de, hz + 1);
      for (var i = 0; i <= 60; i++) {
        var px = W * (de + (a - de) * i / 60);
        var k = i / 60, bord = Math.sin(k * Math.PI);
        var y = hz - bord * (base + haut * (0.55 + 0.45 * Math.sin(k * freq + phase) * Math.cos(k * freq * 0.37 + phase * 2)));
        x.lineTo(px, y);
      }
      x.lineTo(W * a, hz + 1); x.closePath(); x.fillStyle = couleur; x.fill();
    }
    var m = Math.min(W, H);
    chaine('#9fd3e3', m * 0.02, m * 0.07, 9, 1.3, -0.05, 0.45);       /* île voisine, bleutée au loin */
    chaine('#b4dfe9', m * 0.01, m * 0.035, 6, 0.4, 0.55, 1.05);
    chaine('#7cbf9a', m * 0.015, m * 0.05, 7, 2.1, 0.05, 0.38);       /* collines vertes plus proches */
    caches.montagnes = t.c;
    caches.montagnesNuit = teinter(t.c, 'rgba(40,35,90,0.55)');
  }

  function construireMer() {
    var t = toile(W, H - G.horizon), x = t.x, h = H - G.horizon;
    var g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8fe0ea'); g.addColorStop(0.25, '#3cc3dc'); g.addColorStop(1, '#0f7fb0');
    x.fillStyle = g; x.fillRect(0, 0, W, h);
    caches.mer = t.c;
    caches.merNuit = (function () {
      var n = toile(W, h), y = n.x, g2 = y.createLinearGradient(0, 0, 0, h);
      g2.addColorStop(0, '#f2a37a'); g2.addColorStop(0.3, '#5a6fa8'); g2.addColorStop(1, '#1d2b5e');
      y.fillStyle = g2; y.fillRect(0, 0, W, h); return n.c;
    })();
  }

  function maison(x, px, py, l, h, mur, toit) {
    x.fillStyle = mur; x.fillRect(px - l / 2, py - h, l, h);
    x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(px + l * 0.25, py - h, l * 0.25, h);
    x.beginPath(); x.moveTo(px - l * 0.62, py - h); x.lineTo(px, py - h - l * 0.5); x.lineTo(px + l * 0.62, py - h); x.closePath();
    x.fillStyle = toit; x.fill();
    x.fillStyle = '#ffffff'; x.fillRect(px - l * 0.3, py - h * 0.72, l * 0.2, h * 0.26); x.fillRect(px + l * 0.1, py - h * 0.72, l * 0.2, h * 0.26);
    x.fillStyle = '#6b3e26'; x.fillRect(px - l * 0.1, py - h * 0.42, l * 0.2, h * 0.42);
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(px - l / 2, py - h * 0.08, l, h * 0.08);
  }

  function construireIle() {
    var u = G.u, w = G.iw * 1.5, h = G.ih * 4.2;
    var t = toile(w, h), x = t.x;
    var cx = w / 2, cy = h * 0.72, rx = G.iw / 2, ry = G.ih / 2;
    /* hauts-fonds turquoise autour de l'île */
    var g = x.createRadialGradient(cx, cy, rx * 0.6, cx, cy, rx * 1.35);
    g.addColorStop(0, 'rgba(160,245,235,0.95)'); g.addColorStop(0.6, 'rgba(110,228,226,0.55)'); g.addColorStop(1, 'rgba(110,228,226,0)');
    x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.beginPath(); x.arc(0, 0, rx * 1.35, 0, Math.PI * 2); x.fillStyle = g; x.fill(); x.restore();
    /* sable mouillé puis sable sec */
    ellipse(x, cx, cy + ry * 0.12, rx * 1.02, ry * 1.04); x.fillStyle = '#e2c384'; x.fill();
    ellipse(x, cx, cy, rx, ry); x.fillStyle = '#f7e2ad'; x.fill();
    /* colline verte (morne) avec végétation */
    x.beginPath(); x.moveTo(cx - rx * 0.75, cy - ry * 0.15);
    x.bezierCurveTo(cx - rx * 0.6, cy - ry * 1.7, cx - rx * 0.2, cy - ry * 2.7, cx + rx * 0.05, cy - ry * 2.2);
    x.bezierCurveTo(cx + rx * 0.3, cy - ry * 3.0, cx + rx * 0.6, cy - ry * 1.5, cx + rx * 0.8, cy - ry * 0.2);
    x.quadraticCurveTo(cx, cy + ry * 0.25, cx - rx * 0.75, cy - ry * 0.15);
    var gv = x.createLinearGradient(0, cy - ry * 3, 0, cy);
    gv.addColorStop(0, '#79cf68'); gv.addColorStop(1, '#3f9b4a');
    x.fillStyle = gv; x.fill();
    /* touffes d'arbres sur la colline */
    var touffes = [[-0.45, -1.0], [-0.3, -1.6], [-0.12, -1.25], [0.08, -1.75], [0.25, -1.3], [0.42, -0.9], [-0.55, -0.5], [0.55, -0.5], [0.0, -0.75], [0.15, -2.15], [-0.05, -2.0]];
    touffes.forEach(function (p, i) {
      var r = u * (3.2 + (i % 3) * 0.8);
      x.fillStyle = i % 2 ? '#56b04e' : '#4aa046';
      x.beginPath(); x.arc(cx + p[0] * rx, cy + p[1] * ry, r, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.07)';
      x.beginPath(); x.arc(cx + p[0] * rx - r * 0.25, cy + p[1] * ry - r * 0.25, r * 0.55, 0, Math.PI * 2); x.fill();
    });
    /* maisons créoles colorées au pied de la colline */
    var couleurs = [['#ff8fab', '#c2185b'], ['#ffd54f', '#e65100'], ['#4dd0e1', '#00695c'], ['#ce93d8', '#6a1b9a'], ['#ffab76', '#b23c17'], ['#aed581', '#33691e']];
    var places = [-0.42, -0.26, -0.1, 0.06, 0.22, 0.38];
    places.forEach(function (p, i) {
      var l = u * (5.2 + (i % 2) * 1.0), hh = u * (4.2 + (i % 3) * 0.6);
      maison(x, cx + p * rx, cy - ry * (0.32 + 0.12 * Math.cos(i * 1.7)), l, hh, couleurs[i][0], couleurs[i][1]);
    });
    /* rochers à droite, où l'iguane se chauffe */
    function rocher(px, py, r, c) {
      x.fillStyle = c; x.beginPath();
      x.moveTo(px - r, py); x.quadraticCurveTo(px - r * 0.9, py - r * 0.9, px - r * 0.1, py - r);
      x.quadraticCurveTo(px + r * 0.9, py - r * 0.95, px + r, py); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.ellipse ? x.ellipse(px - r * 0.3, py - r * 0.6, r * 0.35, r * 0.15, -0.4, 0, Math.PI * 2) : x.arc(px - r * 0.3, py - r * 0.6, r * 0.2, 0, Math.PI * 2); x.fill();
    }
    rocher(cx + rx * 0.66, cy + ry * 0.18, u * 6.5, '#9e9e9e');
    rocher(cx + rx * 0.78, cy + ry * 0.3, u * 4, '#8a8a8a');
    rocher(cx - rx * 0.8, cy + ry * 0.25, u * 3.2, '#a5a5a5');
    /* petits coquillages et étoiles de mer sur le sable */
    [[-0.3, 0.55, '#ff8a65'], [0.1, 0.65, '#ffffff'], [0.35, 0.5, '#ffb74d'], [-0.55, 0.35, '#f48fb1']].forEach(function (s) {
      etoileMer(x, cx + s[0] * rx, cy + s[1] * ry, u * 1.3, s[2]);
    });
    caches.ile = { c: t.c, nuit: teinter(t.c, 'rgba(30,35,95,0.5)'), w: w, h: h, ox: G.cx - cx, oy: G.cy - cy };
  }

  function etoileMer(x, px, py, r, c) {
    x.fillStyle = c; x.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i === 0) x.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.7);
      else x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.7);
    }
    x.closePath(); x.fill();
  }

  function construireNuage(l) {
    var h = l * 0.62, t = toile(l, h), x = t.x;
    var bulles = [[0.2, 0.68, 0.15], [0.4, 0.52, 0.24], [0.62, 0.56, 0.21], [0.8, 0.7, 0.14], [0.5, 0.7, 0.2]];
    x.fillStyle = 'rgba(190,215,235,0.9)';
    bulles.forEach(function (b) { x.beginPath(); x.arc(b[0] * l, b[1] * h + h * 0.06, b[2] * l, 0, Math.PI * 2); x.fill(); });
    x.fillStyle = '#ffffff';
    bulles.forEach(function (b) { x.beginPath(); x.arc(b[0] * l, b[1] * h, b[2] * l, 0, Math.PI * 2); x.fill(); });
    t.c.nuit = teinter(t.c, 'rgba(80,60,120,0.55)');
    return t.c;
  }

  /* ---------- Êtres vivants ---------- */
  function creerVie() {
    var m = Math.min(W, H);
    nuages = [];
    var nbNuages = Math.round(4 + (W * G.horizon) / 120000);
    for (var i = 0; i < Math.min(8, nbNuages); i++) {
      var l = m * hasard(0.2, 0.34);
      nuages.push({ img: construireNuage(l), l: l, x: hasard(-l, W), y: hasard(H * 0.05, G.horizon * 0.62), v: hasard(4, 11) * (m / 600) });
    }
    oiseaux = [];
    for (i = 0; i < 3; i++) oiseaux.push(nouvelOiseau(true));
    scintilles = [];
    for (i = 0; i < 46; i++) {
      var p = Math.pow(Math.random(), 0.8);
      scintilles.push({ x: hasard(0, W), p: p, l: lerp(6, 34, p) * (m / 700), ph: hasard(0, 6.28), v: hasard(0.8, 2) });
    }
    coraux = [];
    var cols = ['#ff7aa2', '#ffa36c', '#c77dff', '#ffd166', '#ff6b6b'];
    for (i = 0; i < 9; i++) {
      var a = hasard(Math.PI * 0.55, Math.PI * 0.95);
      coraux.push({ x: G.cx + Math.cos(a) * G.iw * 0.58, y: G.cy + Math.sin(a) * G.ih * 0.72, r: G.u * hasard(0.8, 1.5), c: cols[i % cols.length], ph: hasard(0, 6) });
    }
    vagues = [];
    for (i = 0; i < 7; i++) vagues.push({ x: hasard(0, W), y: hasard(G.horizon + (H - G.horizon) * 0.15, H * 0.98), v: hasard(6, 16), l: hasard(18, 40) * (m / 700) });
    etoiles = [];
    for (i = 0; i < 60; i++) etoiles.push({ x: hasard(0, W), y: hasard(0, G.horizon * 0.9), r: hasard(0.6, 1.8), ph: hasard(0, 6) });
    papillons = [];
    for (i = 0; i < 2; i++) papillons.push({ ph: hasard(0, 6), c: i ? '#ffca28' : '#ff6fa8', ax: G.cx + G.iw * hasard(-0.3, 0.3), ay: G.cy - G.ih * hasard(0.4, 0.9) });
    poissons = [];
    tortue = { prochain: hasard(4, 9), actif: false };
    crabe = { x: G.cx - G.iw * 0.1, dir: 1, ph: 0, pause: 0 };
    voilierLoin = { x: hasard(0, W), v: (m / 700) * 6 };
    eclats = [];
  }

  function nouvelOiseau(partout) {
    var m = Math.min(W, H), dir = Math.random() < 0.5 ? 1 : -1;
    return { x: partout ? hasard(0, W) : (dir > 0 ? -40 : W + 40), y: hasard(H * 0.08, G.horizon * 0.7), dir: dir,
      v: hasard(25, 45) * (m / 700), t: hasard(0.8, 1.3) * (m / 700), ph: hasard(0, 6), pelican: Math.random() < 0.5 };
  }

  /* ---------- Dessin à chaque image ---------- */
  function dessinerCiel() {
    var hz = G.horizon;
    var cle = Math.round(nuit * 40);
    if (caches.cleCiel !== cle) {
      var t = toile(W, hz + 2), x = t.x, g = x.createLinearGradient(0, 0, 0, hz);
      g.addColorStop(0, melange('#4fb9ee', '#232a66', nuit));
      g.addColorStop(0.6, melange('#9adcfb', '#7a4c8f', nuit));
      g.addColorStop(1, melange('#e6f7ff', '#ff9a62', nuit));
      x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
      caches.ciel = t.c; caches.cleCiel = cle;
    }
    ctx.drawImage(caches.ciel, 0, 0, W, hz + 2);
    if (nuit > 0.05) {
      ctx.fillStyle = '#ffffff';
      etoiles.forEach(function (e) {
        ctx.globalAlpha = nuit * (0.5 + 0.5 * Math.sin(temps * 2 + e.ph));
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    /* soleil, qui descend et rougit pour la sieste */
    var s = G.soleil, sy = lerp(s.y, hz - s.r * 0.4, nuit);
    var halo = ctx.createRadialGradient(s.x, sy, s.r * 0.6, s.x, sy, s.r * 3.2);
    halo.addColorStop(0, nuit > 0.5 ? 'rgba(255,170,110,0.55)' : 'rgba(255,240,170,0.6)'); halo.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(s.x, sy, s.r * 3.2, 0, Math.PI * 2); ctx.fill();
    if (!simple) {
      ctx.save(); ctx.translate(s.x, sy); ctx.rotate(temps * 0.08);
      ctx.fillStyle = 'rgba(255,236,150,' + (0.28 * (1 - nuit)) + ')';
      for (var i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath(); ctx.moveTo(s.r * 1.15, -s.r * 0.12); ctx.lineTo(s.r * (1.9 + 0.2 * Math.sin(temps * 1.5 + i)), 0); ctx.lineTo(s.r * 1.15, s.r * 0.12); ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = melange('#ffe066', '#ff7b54', nuit);
    ctx.beginPath(); ctx.arc(s.x, sy, s.r, 0, Math.PI * 2); ctx.fill();
    /* lune pour la sieste */
    if (nuit > 0.05) {
      ctx.globalAlpha = nuit;
      var lx = W * 0.18, ly = H * 0.14, lr = s.r * 0.8;
      ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = melange('#4fb9ee', '#232a66', nuit); ctx.beginPath(); ctx.arc(lx + lr * 0.45, ly - lr * 0.2, lr * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function dessinerNuages(dt) {
    nuages.forEach(function (n) {
      n.x += n.v * dt;
      if (n.x > W + 10) { n.x = -n.l - hasard(0, 80); n.y = hasard(H * 0.05, G.horizon * 0.62); }
      var y = n.y + Math.sin(temps * 0.3 + n.l) * 3;
      ctx.drawImage(n.img, n.x, y, n.l, n.l * 0.62);
      if (nuit > 0.01) { ctx.globalAlpha = nuit; ctx.drawImage(n.img.nuit, n.x, y, n.l, n.l * 0.62); ctx.globalAlpha = 1; }
    });
  }

  function dessinerOiseaux(dt) {
    if (nuit > 0.6) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    oiseaux.forEach(function (o, i) {
      o.x += o.v * o.dir * dt;
      var y = o.y + Math.sin(temps * 0.8 + o.ph) * 8;
      if ((o.dir > 0 && o.x > W + 60) || (o.dir < 0 && o.x < -60)) { oiseaux[i] = nouvelOiseau(false); return; }
      var e = 14 * o.t, battement = Math.sin(temps * (o.pelican ? 5 : 9) + o.ph);
      var ail = e * (0.25 + 0.55 * battement);
      ctx.strokeStyle = o.pelican ? '#6d5a4a' : '#3d4b5c';
      ctx.lineWidth = o.pelican ? 3 * o.t : 2.2 * o.t;
      ctx.beginPath();
      ctx.moveTo(o.x - e, y - ail); ctx.quadraticCurveTo(o.x - e * 0.4, y - ail * 0.2 - 2, o.x, y);
      ctx.quadraticCurveTo(o.x + e * 0.4, y - ail * 0.2 - 2, o.x + e, y - ail);
      ctx.stroke();
      if (o.pelican) { /* long bec du pélican brun */
        ctx.strokeStyle = '#e0a040'; ctx.lineWidth = 2 * o.t;
        ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x + o.dir * e * 0.55, y + e * 0.12); ctx.stroke();
      }
    });
  }

  function dessinerMer(dt) {
    var hz = G.horizon, h = H - hz;
    ctx.drawImage(caches.mer, 0, hz, W, h);
    if (nuit > 0.01) { ctx.globalAlpha = nuit; ctx.drawImage(caches.merNuit, 0, hz, W, h); ctx.globalAlpha = 1; }
    /* reflet du soleil : traits qui scintillent sous le soleil */
    var s = G.soleil, sxr = s.x;
    ctx.lineCap = 'round';
    for (var r = 0; r < 14; r++) {
      var k = r / 14, yy = hz + 3 + k * k * h * 0.55, larg = s.r * (0.6 + k * 1.8) * (0.6 + 0.4 * Math.sin(temps * 1.7 + r * 1.3));
      ctx.strokeStyle = nuit > 0.5 ? 'rgba(255,170,110,' + (0.55 * (1 - k)) + ')' : 'rgba(255,252,220,' + (0.6 * (1 - k)) + ')';
      ctx.lineWidth = 1.5 + k * 2.5;
      var dec = Math.sin(temps * 0.9 + r) * s.r * 0.3;
      ctx.beginPath(); ctx.moveTo(sxr - larg / 2 + dec, yy); ctx.lineTo(sxr + larg / 2 + dec, yy); ctx.stroke();
    }
    /* scintillement */
    if (!simple) {
      ctx.lineCap = 'round';
      scintilles.forEach(function (sc) {
        var a = 0.5 + 0.5 * Math.sin(temps * sc.v + sc.ph);
        var y = hz + sc.p * h;
        var x = (sc.x + Math.sin(temps * 0.4 + sc.ph) * 12 + W) % W;
        ctx.strokeStyle = 'rgba(255,255,255,' + (a * 0.55) + ')';
        ctx.lineWidth = lerp(1, 3, sc.p);
        ctx.beginPath(); ctx.moveTo(x - sc.l / 2, y); ctx.lineTo(x + sc.l / 2, y); ctx.stroke();
      });
    }
    /* petites vagues qui avancent */
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5;
    vagues.forEach(function (v) {
      v.x += v.v * dt; if (v.x > W + v.l) v.x = -v.l;
      var k = (v.y - hz) / h, l = v.l * (0.5 + k);
      ctx.beginPath(); ctx.moveTo(v.x - l, v.y); ctx.quadraticCurveTo(v.x - l * 0.3, v.y - l * 0.35, v.x, v.y - l * 0.1);
      ctx.quadraticCurveTo(v.x + l * 0.2, v.y - l * 0.25, v.x + l * 0.35, v.y - l * 0.05); ctx.stroke();
    });
    /* voilier au loin sur l'horizon */
    voilierLoin.x += voilierLoin.v * dt; if (voilierLoin.x > W + 30) voilierLoin.x = -30;
    var vx = voilierLoin.x, vy = hz + 4 + Math.sin(temps * 1.5) * 1, e = Math.min(W, H) / 700;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(vx, vy - 2); ctx.lineTo(vx, vy - 20 * e); ctx.lineTo(vx + 11 * e, vy - 2); ctx.fill();
    ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(vx - 1.5, vy - 3); ctx.lineTo(vx - 1.5, vy - 16 * e); ctx.lineTo(vx - 9 * e, vy - 3); ctx.fill();
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(vx - 10 * e, vy - 2, 22 * e, 3 * e);
  }

  function dessinerCoraux() {
    coraux.forEach(function (c) {
      var o = Math.sin(temps * 1.2 + c.ph) * 0.15;
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = c.c;
      for (var b = 0; b < 3; b++) {
        ctx.beginPath(); ctx.arc(c.x + (b - 1) * c.r * 0.9 + o * c.r, c.y - b % 2 * c.r * 0.5, c.r * (0.7 + 0.15 * b), 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function dessinerEcume() {
    var rx = G.iw / 2, ry = G.ih / 2;
    for (var k = 0; k < 2; k++) {
      var t = (temps * 0.35 + k * 0.5) % 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - t)) + ')';
      ctx.lineWidth = 3 * (1 - t) + 1;
      ellipse(ctx, G.cx, G.cy + ry * 0.12, rx * (1.04 + t * 0.12), ry * (1.08 + t * 0.2));
      ctx.stroke();
    }
  }

  function palmier(px, py, h, penche, phase) {
    var u = G.u, vent = Math.sin(temps * 1.3 + phase) * 0.07 + Math.sin(temps * 2.9 + phase) * 0.02;
    var tx = px + penche * h, ty = py - h;
    tx += vent * h * 0.3;
    ctx.strokeStyle = '#8d6238'; ctx.lineWidth = u * 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + penche * h * 0.2, py - h * 0.55, tx, ty); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = u * 0.3;
    for (var s = 0.15; s < 0.95; s += 0.13) {
      var bx = lerp(px, tx, s) + penche * h * 0.2 * Math.sin(s * Math.PI) * 0.5, by = lerp(py, ty, s);
      ctx.beginPath(); ctx.moveTo(bx - u * 0.8, by); ctx.lineTo(bx + u * 0.8, by - u * 0.2); ctx.stroke();
    }
    var feuilles = [-2.7, -2.2, -1.7, -1.2, -0.7, -0.25];
    feuilles.forEach(function (a0, i) {
      var a = a0 + vent * (i % 2 ? 1.4 : 1) + Math.sin(temps * 2 + i + phase) * 0.03;
      var l = h * (0.55 + (i % 2) * 0.1);
      var ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * 0.65 + l * 0.25;
      var mx = tx + Math.cos(a) * l * 0.5, my = ty + Math.sin(a) * l * 0.5 - l * 0.08;
      var nx = -Math.sin(a) * u * 2.2, ny = Math.cos(a) * u * 2.2;
      ctx.fillStyle = i % 2 ? '#3fa94a' : '#2f8f3f';
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey);
      ctx.quadraticCurveTo(mx - nx, my - ny, tx, ty); ctx.fill();
    });
    ctx.fillStyle = '#6d4c2f';
    ctx.beginPath(); ctx.arc(tx - u * 0.8, ty + u * 0.9, u * 0.9, 0, Math.PI * 2); ctx.arc(tx + u * 0.7, ty + u * 1.0, u * 0.9, 0, Math.PI * 2); ctx.fill();
  }

  function dessinerIle() {
    var c = caches.ile;
    ctx.drawImage(c.c, c.ox, c.oy, c.w, c.h);
    if (nuit > 0.01) { ctx.globalAlpha = nuit; ctx.drawImage(c.nuit, c.ox, c.oy, c.w, c.h); ctx.globalAlpha = 1; }
    var rx = G.iw / 2, ry = G.ih / 2;
    palmier(G.cx - rx * 0.58, G.cy + ry * 0.1, G.ih * 1.25, -0.25, 0);
    palmier(G.cx - rx * 0.4, G.cy + ry * 0.35, G.ih * 1.0, -0.12, 1.7);
    palmier(G.cx + rx * 0.45, G.cy + ry * 0.05, G.ih * 1.15, 0.22, 3.1);
  }

  function dessinerCrabe(dt) {
    var u = G.u;
    if (crabe.pause > 0) crabe.pause -= dt;
    else {
      crabe.x += crabe.dir * u * 3 * dt; crabe.ph += dt * 12;
      if (Math.abs(crabe.x - G.cx) > G.iw * 0.22) { crabe.dir *= -1; crabe.pause = hasard(1, 3); }
      if (Math.random() < 0.004) crabe.pause = hasard(0.8, 2);
    }
    var x = crabe.x, y = G.cy + G.ih * 0.32, r = u * 1.3, p = crabe.pause > 0 ? 0 : Math.sin(crabe.ph);
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = u * 0.35;
    for (var i = -1; i <= 1; i += 2) for (var j = 0; j < 3; j++) {
      ctx.beginPath(); ctx.moveTo(x + i * r * 0.6, y + r * 0.1); ctx.lineTo(x + i * r * (1.3 + j * 0.15), y + r * (0.5 + j * 0.25) + (j % 2 ? p : -p) * r * 0.2); ctx.stroke();
    }
    ctx.fillStyle = '#e74c3c'; ellipse(ctx, x, y, r, r * 0.7); ctx.fill();
    ctx.beginPath(); ctx.arc(x - r * 1.3, y - r * 0.6, r * 0.45, 0, Math.PI * 2); ctx.arc(x + r * 1.3, y - r * 0.6, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.75, r * 0.25, 0, Math.PI * 2); ctx.arc(x + r * 0.35, y - r * 0.75, r * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.75, r * 0.12, 0, Math.PI * 2); ctx.arc(x + r * 0.35, y - r * 0.75, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }

  function dessinerPapillons() {
    if (simple || nuit > 0.5) return;
    papillons.forEach(function (p) {
      var x = p.ax + Math.sin(temps * 0.7 + p.ph) * G.iw * 0.12 + Math.sin(temps * 1.9 + p.ph) * G.u * 3;
      var y = p.ay + Math.sin(temps * 1.1 + p.ph * 2) * G.ih * 0.25;
      var a = Math.abs(Math.sin(temps * 14 + p.ph)), r = G.u * 1.2;
      ctx.fillStyle = p.c;
      ellipse(ctx, x - r * 0.6 * a, y, r * a, r * 0.8); ctx.fill();
      ellipse(ctx, x + r * 0.6 * a, y, r * a, r * 0.8); ctx.fill();
      ctx.fillStyle = '#333'; ctx.fillRect(x - 0.6, y - r * 0.7, 1.2, r * 1.4);
    });
  }

  function zoneEau() {
    /* un point dans l'eau, pas sur l'île */
    for (var i = 0; i < 10; i++) {
      var x = hasard(W * 0.05, W * 0.95), y = hasard(G.horizon + (H - G.horizon) * 0.12, H * 0.95);
      var dx = (x - G.cx) / (G.iw * 0.7), dy = (y - G.cy) / (G.ih * 1.2);
      if (dx * dx + dy * dy > 1.2) return [x, y];
    }
    return [W * 0.1, H * 0.9];
  }

  function dessinerPoissons(dt) {
    if (poissons.length < (simple ? 1 : 2) && Math.random() < dt * 0.35) {
      var p = zoneEau(), e = Math.min(W, H) / 700;
      poissons.push({ x: p[0], y: p[1], t: 0, d: hasard(0.9, 1.3), dir: Math.random() < 0.5 ? 1 : -1, l: hasard(40, 70) * e, h: hasard(35, 60) * e, c: ['#ffb300', '#ff7043', '#4fc3f7', '#ba68c8'][Math.floor(Math.random() * 4)], s: e });
      eclats.push({ x: p[0], y: p[1], t: 0 });
    }
    for (var i = poissons.length - 1; i >= 0; i--) {
      var f = poissons[i];
      f.t += dt / f.d;
      if (f.t >= 1) { eclats.push({ x: f.x + f.dir * f.l, y: f.y, t: 0 }); poissons.splice(i, 1); continue; }
      var x = f.x + f.dir * f.l * f.t, y = f.y - Math.sin(f.t * Math.PI) * f.h;
      var ang = Math.atan2(-Math.cos(f.t * Math.PI) * f.h * Math.PI, f.dir * f.l);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(f.s * 1.4, f.s * 1.4);
      ctx.fillStyle = f.c; ellipse(ctx, 0, 0, 9, 4.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7 * f.dir, 0); ctx.lineTo(-14 * f.dir, -5); ctx.lineTo(-14 * f.dir, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5 * f.dir, -1, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (i = eclats.length - 1; i >= 0; i--) {
      var e2 = eclats[i]; e2.t += dt;
      if (e2.t > 1.2) { eclats.splice(i, 1); continue; }
      var k = e2.t / 1.2, r = 6 + k * 28 * (Math.min(W, H) / 700);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 2;
      ellipse(ctx, e2.x, e2.y, r, r * 0.32); ctx.stroke();
      if (k < 0.4) {
        ctx.fillStyle = 'rgba(255,255,255,' + (1 - k / 0.4) + ')';
        for (var g = 0; g < 5; g++) { ctx.beginPath(); ctx.arc(e2.x + (g - 2) * 4, e2.y - Math.sin(k / 0.4 * Math.PI) * (10 + g % 2 * 6), 1.8, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  function dessinerTortue(dt) {
    tortue.prochain -= dt;
    if (!tortue.actif && tortue.prochain <= 0) {
      var p = zoneEau();
      tortue.actif = true; tortue.t = 0; tortue.x = p[0]; tortue.y = p[1]; tortue.dir = p[0] < W / 2 ? 1 : -1;
    }
    if (!tortue.actif) return;
    tortue.t += dt;
    var duree = 9, k = tortue.t / duree;
    if (k >= 1) { tortue.actif = false; tortue.prochain = hasard(8, 16); return; }
    var alpha = Math.min(1, k * 5, (1 - k) * 5), s = Math.min(W, H) / 700 * 1.4;
    var x = tortue.x + tortue.dir * k * 60 * s, y = tortue.y + Math.sin(tortue.t * 2) * 1.5;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(tortue.dir * s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ellipse(ctx, 0, 4, 20, 5); ctx.fill();
    var nage = Math.sin(tortue.t * 3);
    ctx.fillStyle = '#5d8f4a';
    ctx.beginPath(); ctx.ellipse ? ctx.ellipse(10, 2 + nage, 6, 2.5, 0.5, 0, Math.PI * 2) : ctx.arc(10, 2, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse ? ctx.ellipse(-10, 2 - nage, 5, 2.2, -0.5, 0, Math.PI * 2) : ctx.arc(-10, 2, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b8e23'; ellipse(ctx, 0, 0, 13, 7); ctx.fill();
    ctx.fillStyle = '#8fbc5a';
    [[-5, -2], [0, -3], [5, -2], [-3, 2], [3, 2]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#7aa860'; ctx.beginPath(); ctx.arc(15, -2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(17, -3, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ---------- Récompenses ---------- */
  var PLACES = {
    iguane: function () { return { x: G.cx + G.iw * 0.335, y: G.cy + G.ih * 0.04 - G.u * 4.6, s: G.u * 0.3 }; },
    voilier: function () { return G.portrait ? { x: G.cx + G.iw * 0.3, y: G.cy + G.ih * 1.55, s: G.u * 0.36 } : { x: G.cx + G.iw * 0.64, y: G.cy + G.ih * 0.72, s: G.u * 0.34 }; },
    yacht: function () { return G.portrait ? { x: G.cx - G.iw * 0.28, y: G.cy + G.ih * 1.35, s: G.u * 0.32 } : { x: G.cx - G.iw * 0.66, y: G.cy + G.ih * 0.5, s: G.u * 0.3 }; }
  };

  function dessinerIguane(t) {
    var tete = Math.sin(t * 2.2) > 0.6 ? -2 : 0, queue = Math.sin(t * 1.3) * 0.25;
    ctx.save(); ctx.translate(-12, 2); ctx.rotate(queue);
    ctx.strokeStyle = '#3f9b3a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-10, 4, -16, -2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#5cc24f'; ellipse(ctx, 0, 0, 14, 5.5); ctx.fill();
    ctx.fillStyle = '#2f7d2b';
    for (var i = -10; i <= 8; i += 3.6) { ctx.beginPath(); ctx.moveTo(i, -4.5); ctx.lineTo(i + 1.8, -8.5); ctx.lineTo(i + 3.6, -4.5); ctx.fill(); }
    ctx.save(); ctx.translate(14, -3 + tete);
    ctx.fillStyle = '#5cc24f'; ellipse(ctx, 0, 0, 7, 4.5); ctx.fill();
    ctx.fillStyle = '#e8a33b'; ellipse(ctx, -2, 4, 3, 2.4); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(2.5, -1.2, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2.9, -1.6, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#3f9b3a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-7, 4); ctx.lineTo(-10, 9); ctx.moveTo(8, 4); ctx.lineTo(10, 9); ctx.stroke();
  }
  function dessinerVoilier(t) {
    var r = Math.sin(t * 1.4) * 0.06;
    ctx.rotate(r);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ellipse(ctx, 0, 9, 24, 3); ctx.fill();
    ctx.fillStyle = '#b5683a'; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.lineTo(14, 8); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a4a26'; ctx.fillRect(-18, 1.5, 36, 1.5);
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(-1, -32, 2, 32);
    var gonfle = Math.sin(t * 2) * 1.5;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(1.5, -30); ctx.quadraticCurveTo(14 + gonfle, -16, 18, -2); ctx.lineTo(1.5, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(-1.5, -26); ctx.quadraticCurveTo(-10 - gonfle, -14, -15, -2); ctx.lineTo(-1.5, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e84a5f'; ctx.beginPath(); ctx.moveTo(1, -33); ctx.lineTo(8 + Math.sin(t * 6) * 1.5, -31); ctx.lineTo(1, -29); ctx.fill();
  }
  function dessinerYacht(t) {
    ctx.translate(0, Math.sin(t * 1.1) * 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ellipse(ctx, 0, 8, 30, 3); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-28, -4); ctx.lineTo(28, -4); ctx.lineTo(22, 7); ctx.lineTo(-20, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f4e79'; ctx.fillRect(-24, 1, 47, 2);
    ctx.fillStyle = '#f4f7f9'; ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(-18, -12); ctx.lineTo(10, -12); ctx.lineTo(18, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(-12, -18); ctx.lineTo(4, -18); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f4e79';
    ctx.fillRect(-15, -10, 5, 4); ctx.fillRect(-7, -10, 5, 4); ctx.fillRect(1, -10, 5, 4); ctx.fillRect(-9, -16.5, 9, 3);
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(-4, -24, 1.5, 6);
  }
  var DESSINS = { iguane: dessinerIguane, voilier: dessinerVoilier, yacht: dessinerYacht };

  function dessinerRecompense(nom, x, y, s, echelle, t, rot, tour) {
    var f = DESSINS[nom]; if (!f) return;
    ctx.save(); ctx.translate(x, y); if (tour) ctx.rotate(tour); ctx.scale(s * echelle, s * echelle);
    /* halo doré derrière la récompense qui arrive */
    if (tour != null) { ctx.fillStyle = 'rgba(255,230,120,0.35)'; ctx.beginPath(); ctx.arc(0, -6, 34, 0, Math.PI * 2); ctx.fill(); }
    f(t); ctx.restore();
  }

  /* Rayon (en pixels) de la zone qu'on peut toucher autour d'une récompense : assez grand pour un doigt d'enfant. */
  function rayonToucher(p) { return Math.max(46, p.s * 30); }

  function dessinerRecompenses(dt) {
    Object.keys(recompenses).forEach(function (nom) {
      var r = recompenses[nom];
      if (r.enArrivee) return;
      var p = PLACES[nom]();
      var saut = 0;
      if (r.salut > 0) { r.salut = Math.max(0, r.salut - dt); saut = Math.sin((1 - r.salut / 0.6) * Math.PI) * p.s * 14; }
      if (invitation) {
        /* halo doré qui respire : « tu peux me toucher » */
        var k = 0.5 + 0.5 * Math.sin(temps * 2.4 + r.ph);
        var rr = Math.max(34, p.s * 30) * (0.9 + 0.14 * k), hy = p.y - p.s * 6;
        var g = ctx.createRadialGradient(p.x, hy, rr * 0.15, p.x, hy, rr);
        g.addColorStop(0, 'rgba(255,240,150,' + (0.75 + 0.2 * k).toFixed(3) + ')');
        g.addColorStop(0.6, 'rgba(255,214,90,' + (0.35 + 0.2 * k).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,214,90,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, hy, rr, 0, Math.PI * 2); ctx.fill();
        /* anneau blanc qui s'élargit, comme une onde */
        var o = (temps * 0.7 + r.ph) % 1;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - o)).toFixed(3) + ')';
        ctx.lineWidth = Math.max(2, p.s * 1.6);
        ctx.beginPath(); ctx.arc(p.x, hy, rr * (0.55 + 0.5 * o), 0, Math.PI * 2); ctx.stroke();
      }
      dessinerRecompense(nom, p.x, p.y - saut, p.s, 1 + (r.salut > 0 ? 0.15 : 0), temps + r.ph);
    });
    for (var i = arrivees.length - 1; i >= 0; i--) {
      var a = arrivees[i]; a.t += dt;
      var p2 = PLACES[a.nom](), dep = { x: W * 0.5, y: H * 0.36 };
      var big = Math.min(W, H) / 160;
      if (a.t < 1.2) {
        var k = a.t / 1.2;
        dessinerRecompense(a.nom, dep.x, dep.y, big, 0.02 + rebond(k) * 0.98, temps, null, (1 - k) * Math.PI * 2);
      } else if (a.t < 2.7) {
        var k2 = adoucir((a.t - 1.2) / 1.5);
        var x = lerp(dep.x, p2.x, k2), y = lerp(dep.y, p2.y, k2) - Math.sin(k2 * Math.PI) * H * 0.08;
        dessinerRecompense(a.nom, x, y, lerp(big, p2.s, k2), 1, temps);
      } else {
        recompenses[a.nom].enArrivee = false;
        arrivees.splice(i, 1);
        a.fin();
      }
    }
  }

  var etincelles = [];
  function lancerEtincelles(x, y) {
    var cols = ['#ffd54f', '#ff8a65', '#4dd0e1', '#ffffff', '#f06292', '#aed581'];
    for (var i = 0; i < 60; i++) {
      var a = hasard(0, Math.PI * 2), v = hasard(120, 340) * (Math.min(W, H) / 700);
      etincelles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, d: hasard(0.8, 1.6), c: cols[i % cols.length], r: hasard(3.5, 7) * (Math.min(W, H) / 700) });
    }
  }
  function dessinerEtincelles(dt) {
    for (var i = etincelles.length - 1; i >= 0; i--) {
      var e = etincelles[i]; e.t += dt;
      if (e.t > e.d) { etincelles.splice(i, 1); continue; }
      e.vy += 220 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      ctx.globalAlpha = 1 - e.t / e.d; ctx.fillStyle = e.c;
      etoileMer(ctx, e.x, e.y, e.r * 1.6, e.c);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Boucle ---------- */
  function image(ts) {
    if (!boucle) return;
    requestAnimationFrame(image);
    if (document.hidden) { dernier = 0; return; }
    if (!dernier) dernier = ts;
    var dt = (ts - dernier) / 1000; dernier = ts;
    if (dt > 0.25) dt = 0.25;
    accumulateur += dt;
    var cible = enPause && !arrivees.length ? Math.min(fpsCible, 20) : fpsCible;
    if (accumulateur < 1 / cible - 0.004) return;
    dt = accumulateur; accumulateur = 0;
    temps += dt;
    if (nuit !== nuitCible) { var dn = dt / 2; nuit = nuit < nuitCible ? Math.min(nuitCible, nuit + dn) : Math.max(nuitCible, nuit - dn); }
    var t0 = window.performance ? performance.now() : Date.now();
    dessinerTout(dt);
    var duree = (window.performance ? performance.now() : Date.now()) - t0;
    gouverner(duree);
  }

  function dessinerTout(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dessinerCiel();
    ctx.drawImage(caches.montagnes, 0, 0, W, G.horizon + 2);
    if (nuit > 0.01) { ctx.globalAlpha = nuit; ctx.drawImage(caches.montagnesNuit, 0, 0, W, G.horizon + 2); ctx.globalAlpha = 1; }
    dessinerNuages(dt);
    dessinerOiseaux(dt);
    dessinerMer(dt);
    dessinerTortue(dt);
    dessinerPoissons(dt);
    dessinerEcume();
    dessinerIle();
    dessinerCrabe(dt);
    dessinerPapillons();
    dessinerRecompenses(dt);
    if (nuit > 0.01) { ctx.fillStyle = 'rgba(25,30,80,' + (nuit * 0.18) + ')'; ctx.fillRect(0, G.horizon, W, H - G.horizon); }
    dessinerEtincelles(dt);
  }

  /* Si l'appareil peine, on baisse la finesse, puis on simplifie, pour garder le tracé fluide. */
  function gouverner(duree) {
    mesures.push(duree);
    if (mesures.length < 45) return;
    var moy = mesures.reduce(function (a, b) { return a + b; }, 0) / mesures.length;
    mesures = [];
    if (moy > 18 && etapeGouverneur === 0 && dpr > 1) { etapeGouverneur = 1; dprMax = 1; redimensionner(); }
    else if (moy > 18 && etapeGouverneur <= 1) { etapeGouverneur = 2; simple = true; fpsCible = 20; }
    else if (moy > 26 && etapeGouverneur === 2) { etapeGouverneur = 3; fpsCible = 12; }
  }

  function redimensionner() {
    var r = cv.parentNode.getBoundingClientRect();
    W = Math.max(200, r.width || window.innerWidth); H = Math.max(200, r.height || window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx = cv.getContext('2d');
    calculer();
    caches = {};
    construireMontagnes(); construireMer(); construireIle();
    creerVie();
    dessinerTout(0);
  }

  var minuterieTaille = 0;
  window.ILE_DECOR = {
    init: function (conteneur) {
      cv = document.createElement('canvas');
      cv.className = 'decor-2d';
      conteneur.appendChild(cv);
      redimensionner();
      window.addEventListener('resize', function () { clearTimeout(minuterieTaille); minuterieTaille = setTimeout(redimensionner, 200); });
      window.addEventListener('orientationchange', function () { setTimeout(redimensionner, 300); });
      boucle = true; requestAnimationFrame(image);
      return true;
    },
    placer: function (nom) { if (!recompenses[nom]) recompenses[nom] = { ph: hasard(0, 6), enArrivee: false }; },
    reveiller: function (nom) {
      return new Promise(function (resolve) {
        recompenses[nom] = { ph: hasard(0, 6), enArrivee: true };
        arrivees.push({ nom: nom, t: 0, fin: resolve });
        lancerEtincelles(W * 0.5, H * 0.36);
        setTimeout(function () { var p = PLACES[nom](); lancerEtincelles(p.x, p.y); }, 2600);
        setTimeout(resolve, 4000); /* sécurité si l'onglet est en arrière-plan */
      });
    },
    sieste: function (oui) { nuitCible = oui ? 1 : 0; },
    pause: function () { enPause = true; },
    reprendre: function () { enPause = false; },
    infos: function () { return 'île dessinée, finesse ' + dpr.toFixed(2) + (simple ? ', simplifiée' : '') + ', ' + fpsCible + ' images/s'; },
    oublier: function () { recompenses = {}; },
    /* Les récompenses brillent doucement pour montrer qu'on peut les toucher. */
    inviter: function (oui) { invitation = !!oui; },
    /* Renvoie le nom de la récompense sous le doigt (coordonnées de la page), ou null. */
    toucher: function (cx, cy) {
      if (!cv) return null;
      var b = cv.getBoundingClientRect(), x = cx - b.left, y = cy - b.top;
      var meilleur = null, dmin = Infinity;
      Object.keys(recompenses).forEach(function (nom) {
        if (recompenses[nom].enArrivee) return;
        var p = PLACES[nom](), d = Math.sqrt((x - p.x) * (x - p.x) + (y - (p.y - p.s * 6)) * (y - (p.y - p.s * 6)));
        if (d <= rayonToucher(p) && d < dmin) { dmin = d; meilleur = nom; }
      });
      return meilleur;
    },
    position: function (nom) { if (!PLACES[nom] || !cv) return null; var p = PLACES[nom](), b = cv.getBoundingClientRect(); return { x: b.left + p.x, y: b.top + p.y - p.s * 6 }; },
    /* Petit saut et étincelles quand on touche une récompense. */
    saluer: function (nom) {
      if (!recompenses[nom]) return;
      recompenses[nom].salut = 0.6;
      var p = PLACES[nom](); lancerEtincelles(p.x, p.y - p.s * 6);
    }
  };
})();
