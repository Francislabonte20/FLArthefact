/* L'île des lettres : les personnages de l'aventure et leur garde-robe (canvas 2D).
   Papa, maman, la grande (l'héroïne), la petite sœur et le chien (petit boston-terrier).
   Les prénoms ne sont jamais écrits ici : ils se saisissent dans le coin parent et restent sur l'appareil.
   Dessin : ombrages doux (dégradés), proportions d'enfant ou d'adulte, de face. */
(function () {
  'use strict';

  var COULEURS = ['#e8574a', '#f39c34', '#f6cf3f', '#3fa34d', '#1fb5c9', '#2f5fa8', '#8b5bb5', '#f07aa8', '#f4f1ea', '#2b2d33'];
  var CHEVEUX = ['#2a1c14', '#5a3a22', '#8a5a2e', '#c99a5b', '#e8cf8f', '#b5462b', '#8f8f94'];
  var PEAUX = ['#f6d2b8', '#eabf9b', '#d39f78', '#a8754f', '#7a5136'];

  /* Choix offerts, par catégorie. Le chien a ses propres choix. */
  var CHOIX = {
    chapeau: ['aucun', 'casquette', 'paille', 'bob', 'bandeau', 'couronne'],
    haut: ['tshirt', 'chandail', 'camisole', 'hawai', 'robe'],
    bas: ['short', 'pantalon', 'jupe', 'maillot'],
    souliers: ['sandales', 'espadrilles', 'bottes', 'nus'],
    accessoire: ['aucun', 'lunettes', 'fleurs', 'sac', 'bouee'],
    cheveux: ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']
  };
  var CHOIX_CHIEN = {
    chapeau: ['aucun', 'casquette', 'paille', 'bob', 'couronne'],
    haut: ['aucun', 'chandail', 'tshirt', 'gilet'],
    bas: ['aucun', 'short', 'pantalon'],
    souliers: ['aucun', 'bottillons'],
    accessoire: ['aucun', 'lunettes', 'bandana', 'fleurs'],
    cheveux: ['collier']
  };
  var CATEGORIES = ['chapeau', 'haut', 'bas', 'souliers', 'accessoire', 'cheveux'];

  /* Les membres de la famille et leur tenue de départ. */
  var MEMBRES = ['papa', 'maman', 'grande', 'petite', 'chien'];
  var MORPHO = {
    papa:   { h: 1.0,  tete: 0.165, cou: 0.03, torse: 0.31, epaules: 0.27, hanches: 0.19, femme: false, peau: 0, cheveux: 1, coupe: 'court' },
    maman:  { h: 0.93, tete: 0.17, cou: 0.03, torse: 0.30, epaules: 0.22, hanches: 0.22, femme: true, peau: 0, cheveux: 1, coupe: 'long' },
    grande: { h: 0.56, tete: 0.225, cou: 0.02, torse: 0.30, epaules: 0.245, hanches: 0.21, femme: true, peau: 0, cheveux: 3, coupe: 'couettes' },
    petite: { h: 0.45, tete: 0.25, cou: 0.01, torse: 0.31, epaules: 0.25, hanches: 0.23, femme: true, peau: 0, cheveux: 3, coupe: 'toupet' }
  };
  function tenueDepart(qui) {
    if (qui === 'chien') return { chapeau: 'aucun', chapeauC: 0, haut: 'aucun', hautC: 4, bas: 'aucun', basC: 5, souliers: 'aucun', souliersC: 0, accessoire: 'aucun', accessoireC: 0, cheveux: 'collier', cheveuxC: 0 };
    var t = {
      papa:   { chapeau: 'casquette', chapeauC: 5, haut: 'hawai', hautC: 4, bas: 'short', basC: 8, souliers: 'sandales', souliersC: 9, accessoire: 'lunettes', accessoireC: 9 },
      maman:  { chapeau: 'paille', chapeauC: 2, haut: 'camisole', hautC: 0, bas: 'jupe', basC: 8, souliers: 'sandales', souliersC: 1, accessoire: 'aucun', accessoireC: 0 },
      grande: { chapeau: 'bob', chapeauC: 7, haut: 'robe', hautC: 4, bas: 'short', basC: 2, souliers: 'espadrilles', souliersC: 7, accessoire: 'aucun', accessoireC: 0 },
      petite: { chapeau: 'aucun', chapeauC: 2, haut: 'tshirt', hautC: 2, bas: 'short', basC: 3, souliers: 'sandales', souliersC: 7, accessoire: 'fleurs', accessoireC: 7 }
    }[qui];
    t.cheveux = 'c' + MORPHO[qui].cheveux; t.cheveuxC = 0;
    return t;
  }

  /* ---------- Outils de couleur ---------- */
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function nuance(c, k) { /* k > 0 éclaircit, k < 0 assombrit */
    var a = hex(c), r = [], i;
    for (i = 0; i < 3; i++) r[i] = Math.round(k >= 0 ? a[i] + (255 - a[i]) * k : a[i] * (1 + k));
    return 'rgb(' + r[0] + ',' + r[1] + ',' + r[2] + ')';
  }
  /* Tissu éclairé de gauche : clair, couleur, sombre. */
  function tissu(x, c, x0, x1) {
    var g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, nuance(c, 0.22)); g.addColorStop(0.45, c); g.addColorStop(1, nuance(c, -0.28));
    return g;
  }
  function rr(x, x0, y0, w, h, r) {
    x.beginPath(); x.moveTo(x0 + r, y0); x.lineTo(x0 + w - r, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    x.lineTo(x0 + w, y0 + h - r); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); x.lineTo(x0 + r, y0 + h);
    x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); x.lineTo(x0, y0 + r); x.quadraticCurveTo(x0, y0, x0 + r, y0); x.closePath();
  }
  function ovale(x, cx, cy, rx, ry, a) {
    x.beginPath();
    if (x.ellipse) x.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), a || 0, 0, Math.PI * 2);
    else { x.save(); x.translate(cx, cy); x.rotate(a || 0); x.scale(Math.abs(rx), Math.abs(ry)); x.arc(0, 0, 1, 0, Math.PI * 2); x.restore(); }
  }
  /* Membre effilé de (x1,y1) à (x2,y2), largeurs w1 et w2, bouts arrondis. */
  function membre(x, x1, y1, x2, y2, w1, w2) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
    x.beginPath();
    x.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
    x.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
    x.arc(x2, y2, w2 / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    x.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
    x.arc(x1, y1, w1 / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    x.closePath();
  }
  function couleurDe(t, cat) { return COULEURS[(t[cat + 'C'] || 0) % COULEURS.length]; }

  /* ===================== Une personne, de face =====================
     Pieds au point (0,0) ; on dessine dans une boîte de 100 unités de haut (multipliée par l'échelle).
     pose : { bras: 0..1 (bras levés), pas: -1..1 (marche), regard: -1..1, bouche: 'sourire'|'ouverte'|'o' } */
  function personne(x, qui, t, pose) {
    var m = MORPHO[qui]; pose = pose || {};
    var peau = PEAUX[m.peau], pOmbre = nuance(peau, -0.16);
    var chev = CHEVEUX[parseInt(String(t.cheveux || 'c1').slice(1), 10) || 0];
    var H = 100, teteH = H * m.tete, couY = -H + teteH, cou = H * m.cou;
    var epY = couY + cou, hancheY = epY + H * m.torse, jambeL = -hancheY;
    var ep = H * m.epaules / 2, ha = H * m.hanches / 2;
    var cuisse = ha * 1.02, cheville = cuisse * 0.5;
    var pas = pose.pas || 0, bras = pose.bras || 0;
    var enfant = qui === 'grande' || qui === 'petite';

    /* Ombre au sol */
    x.fillStyle = 'rgba(0,0,0,0.18)'; ovale(x, 0, 0, ha * 1.9, H * 0.025); x.fill();

    /* --- Jambes --- */
    var gx = -ha * 0.5, dxj = ha * 0.5;
    var pg = [gx - 1 + pas * 2, -2.5], pd = [dxj + 1 - pas * 2, -2.5];
    function jambe(hx, p, cote) {
      x.fillStyle = tissu(x, peau, hx - cuisse / 2, hx + cuisse / 2);
      membre(x, hx, hancheY, p[0], p[1] - 1, cuisse, cheville); x.fill();
      x.strokeStyle = pOmbre; x.lineWidth = 0.5; x.stroke();
    }
    jambe(gx, pg, -1); jambe(dxj, pd, 1);

    /* Bas du corps (vêtements) */
    var bc = couleurDe(t, 'bas'), genou = hancheY + jambeL * 0.48;
    var haut = t.haut, robe = haut === 'robe';
    if (!robe || t.bas === 'pantalon') {
      if (t.bas === 'pantalon' || t.bas === 'short' || t.bas === 'maillot') {
        var finY = t.bas === 'pantalon' ? -5 : (t.bas === 'short' ? genou - 2 : hancheY + jambeL * 0.12);
        var wFin = t.bas === 'pantalon' ? cheville * 1.5 : cuisse * (t.bas === 'short' ? 1.06 : 1.0);
        x.fillStyle = tissu(x, bc, -ha * 1.1, ha * 1.1);
        x.beginPath(); x.moveTo(-ha * 1.04, hancheY - 3);
        x.lineTo(ha * 1.04, hancheY - 3);
        var fdx = dxj + (pd[0] - dxj) * ((finY - hancheY) / (pd[1] - hancheY));
        var fgx = gx + (pg[0] - gx) * ((finY - hancheY) / (pg[1] - hancheY));
        x.lineTo(fdx + wFin / 2 + 0.6, finY); x.lineTo(fdx - wFin / 2, finY);
        x.lineTo(0, hancheY + (t.bas === 'maillot' ? 2 : 4));
        x.lineTo(fgx + wFin / 2, finY); x.lineTo(fgx - wFin / 2 - 0.6, finY);
        x.closePath(); x.fill();
        x.strokeStyle = nuance(bc, -0.35); x.lineWidth = 0.4; x.stroke();
        if (t.bas === 'short') { x.strokeStyle = nuance(bc, -0.2); x.lineWidth = 0.8; x.beginPath(); x.moveTo(fgx - wFin / 2, finY - 1.2); x.lineTo(fgx + wFin / 2, finY - 1.2); x.moveTo(fdx - wFin / 2, finY - 1.2); x.lineTo(fdx + wFin / 2, finY - 1.2); x.stroke(); }
      } else if (t.bas === 'jupe') {
        x.fillStyle = tissu(x, bc, -ha * 1.5, ha * 1.5);
        x.beginPath(); x.moveTo(-ha * 1.02, hancheY - 4); x.lineTo(ha * 1.02, hancheY - 4);
        x.quadraticCurveTo(ha * 1.5, genou - 4, ha * 1.6, genou + 1);
        x.quadraticCurveTo(0, genou + 4, -ha * 1.6, genou + 1);
        x.quadraticCurveTo(-ha * 1.5, genou - 4, -ha * 1.02, hancheY - 4); x.closePath(); x.fill();
        x.strokeStyle = nuance(bc, -0.25); x.lineWidth = 0.5;
        for (var pl = -2; pl <= 2; pl++) { x.beginPath(); x.moveTo(pl * ha * 0.3, hancheY); x.lineTo(pl * ha * 0.5, genou + 1); x.stroke(); }
      }
    }

    /* --- Souliers --- */
    var sc = couleurDe(t, 'souliers');
    function soulier(p, cote) {
      var sx = p[0] + cote * 0.8, sy = p[1];
      if (t.souliers === 'nus') {
        x.fillStyle = peau; ovale(x, sx, sy + 0.6, cheville * 0.95, cheville * 0.55); x.fill();
        return;
      }
      if (t.souliers === 'bottes') {
        x.fillStyle = tissu(x, sc, sx - cheville, sx + cheville);
        rr(x, sx - cheville * 0.9, sy - jambeL * 0.3, cheville * 1.8, jambeL * 0.3, cheville * 0.4); x.fill();
      }
      x.fillStyle = tissu(x, sc, sx - cheville * 1.2, sx + cheville * 1.2);
      ovale(x, sx, sy + 0.4, cheville * 1.15, cheville * 0.7); x.fill();
      if (t.souliers === 'espadrilles') {
        x.fillStyle = '#ffffff'; rr(x, sx - cheville * 1.15, sy + 0.4, cheville * 2.3, cheville * 0.5, 0.6); x.fill();
        x.strokeStyle = '#ffffff'; x.lineWidth = 0.5; x.beginPath(); x.moveTo(sx - cheville * 0.5, sy - 0.8); x.lineTo(sx + cheville * 0.5, sy - 0.8); x.stroke();
      }
      if (t.souliers === 'sandales') {
        x.fillStyle = peau; ovale(x, sx, sy - 0.2, cheville * 0.8, cheville * 0.45); x.fill();
        x.strokeStyle = sc; x.lineWidth = 1.1; x.beginPath(); x.moveTo(sx - cheville * 0.8, sy - 0.2); x.lineTo(sx + cheville * 0.8, sy - 0.2); x.stroke();
      }
    }
    soulier(pg, -1); soulier(pd, 1);

    /* --- Bras (derrière le torse pour le bras gauche levé) --- */
    var hc = couleurDe(t, 'haut');
    var brasL = H * (enfant ? 0.27 : 0.32), brasW = ep * (enfant ? 0.4 : 0.4);
    function brasPos(cote, leve) {
      var sx = cote * (ep - brasW * 0.35), sy = epY + brasW * 0.45;
      var ang = leve ? (Math.PI * 0.82) : (0.12 + Math.abs(pas) * 0.05);   /* angle depuis la verticale vers le bas */
      var ex = sx + cote * Math.sin(ang) * brasL, ey = sy + Math.cos(ang) * brasL;
      return { sx: sx, sy: sy, ex: ex, ey: ey };
    }
    function dessinerBras(cote, leve) {
      var b = brasPos(cote, leve);
      x.fillStyle = tissu(x, peau, Math.min(b.sx, b.ex) - brasW, Math.max(b.sx, b.ex) + brasW);
      membre(x, b.sx, b.sy, b.ex, b.ey, brasW, brasW * 0.7); x.fill();
      x.strokeStyle = pOmbre; x.lineWidth = 0.45; x.stroke();
      var manche = haut === 'chandail' ? 0.92 : (haut === 'tshirt' || haut === 'hawai' ? 0.36 : (haut === 'robe' ? 0.18 : 0));
      if (manche > 0) {
        var mx = b.sx + (b.ex - b.sx) * manche, my = b.sy + (b.ey - b.sy) * manche;
        x.fillStyle = tissu(x, hc, Math.min(b.sx, mx) - brasW, Math.max(b.sx, mx) + brasW);
        membre(x, b.sx, b.sy, mx, my, brasW * 1.18, brasW * (manche > 0.5 ? 0.85 : 1.05)); x.fill();
        x.strokeStyle = nuance(hc, -0.35); x.lineWidth = 0.4; x.stroke();
      }
      x.fillStyle = peau; ovale(x, b.ex, b.ey + brasW * 0.1, brasW * 0.52, brasW * 0.6); x.fill();
      return b;
    }
    var levG = bras > 0.5, levD = bras > 0.05;
    var cx = 0, cy = couY - teteH * 0.48, rx = teteH * (enfant ? 0.47 : 0.4), ry = teteH * 0.5;
    if (m.coupe === 'long') {                                   /* cheveux longs, derrière les épaules */
      x.fillStyle = tissu(x, chev, -rx * 1.2, rx * 1.2);
      x.beginPath(); x.moveTo(-rx * 1.1, cy - ry * 0.2);
      x.quadraticCurveTo(-rx * 1.3, cy + ry * 1.6, -rx * 1.05, epY + ry * 0.9);
      x.lineTo(rx * 1.05, epY + ry * 0.9);
      x.quadraticCurveTo(rx * 1.3, cy + ry * 1.6, rx * 1.1, cy - ry * 0.2); x.closePath(); x.fill();
    }

    /* --- Torse --- */
    var tailleY = hancheY - (hancheY - epY) * 0.12;
    function torse(chemin) {
      x.beginPath();
      x.moveTo(-ep * 0.55, epY - 0.5);
      x.quadraticCurveTo(-ep, epY, -ep * 0.98, epY + 4);
      x.lineTo(-ha * (m.femme ? 0.86 : 0.98), tailleY - (hancheY - epY) * 0.3);
      x.quadraticCurveTo(-ha * (m.femme ? 0.8 : 0.98), tailleY, -ha * 1.04, hancheY - 1);
      x.lineTo(ha * 1.04, hancheY - 1);
      x.quadraticCurveTo(ha * (m.femme ? 0.8 : 0.98), tailleY, ha * (m.femme ? 0.86 : 0.98), tailleY - (hancheY - epY) * 0.3);
      x.lineTo(ep * 0.98, epY + 4);
      x.quadraticCurveTo(ep, epY, ep * 0.55, epY - 0.5);
      x.closePath();
    }
    dessinerBras(-1, levG);
    if (haut === 'camisole') { x.fillStyle = tissu(x, peau, -ep, ep); torse(); x.fill(); }
    x.fillStyle = tissu(x, hc, -ep, ep);
    if (haut === 'camisole') {
      x.beginPath(); x.moveTo(-ep * 0.6, epY + 1); x.lineTo(-ep * 0.45, epY + 1);
      x.quadraticCurveTo(0, epY + 9, ep * 0.45, epY + 1); x.lineTo(ep * 0.6, epY + 1);
      x.lineTo(ep * 0.85, epY + 6); x.lineTo(ha * 1.04, hancheY - 1); x.lineTo(-ha * 1.04, hancheY - 1); x.lineTo(-ep * 0.85, epY + 6); x.closePath(); x.fill();
    } else { torse(); x.fill(); }
    x.strokeStyle = nuance(hc, -0.38); x.lineWidth = 0.45; x.stroke();
    if (robe) {
      x.fillStyle = tissu(x, hc, -ha * 1.7, ha * 1.7);
      x.beginPath(); x.moveTo(-ha * 1.0, tailleY); x.lineTo(ha * 1.0, tailleY);
      x.quadraticCurveTo(ha * 1.55, genou - 6, ha * 1.75, genou + 2);
      x.quadraticCurveTo(0, genou + 6, -ha * 1.75, genou + 2);
      x.quadraticCurveTo(-ha * 1.55, genou - 6, -ha * 1.0, tailleY); x.closePath(); x.fill();
      x.strokeStyle = nuance(hc, -0.3); x.lineWidth = 0.45; x.stroke();
      x.fillStyle = '#ffffff'; x.globalAlpha = 0.85;                        /* petits pois */
      for (var pi = 0; pi < 9; pi++) { ovale(x, -ha * 1.2 + (pi % 5) * ha * 0.6 + (pi > 4 ? ha * 0.3 : 0), tailleY + 5 + (pi > 4 ? 6 : 0) + (pi % 2), 0.9, 0.9); x.fill(); }
      x.globalAlpha = 1;
    }
    if (haut === 'hawai') {                                                  /* fleurs de la chemise */
      x.save(); torse(); x.clip();
      for (var fi = 0; fi < 7; fi++) {
        var fx = -ep * 0.8 + (fi * 37 % 100) / 100 * ep * 1.6, fy = epY + 3 + (fi * 53 % 100) / 100 * (hancheY - epY - 6);
        x.fillStyle = fi % 2 ? '#ffffff' : '#ffd34d';
        for (var pe = 0; pe < 5; pe++) { var a = pe / 5 * Math.PI * 2; ovale(x, fx + Math.cos(a) * 1.3, fy + Math.sin(a) * 1.3, 1, 1); x.fill(); }
        x.fillStyle = '#e8574a'; ovale(x, fx, fy, 0.7, 0.7); x.fill();
      }
      x.restore();
      x.strokeStyle = nuance(hc, -0.4); x.lineWidth = 0.6; x.beginPath(); x.moveTo(0, epY + 4); x.lineTo(0, hancheY - 1); x.stroke();
    }
    if (haut === 'chandail') { x.strokeStyle = nuance(hc, -0.2); x.lineWidth = 1.4; x.beginPath(); x.moveTo(-ha * 1.0, hancheY - 2); x.lineTo(ha * 1.0, hancheY - 2); x.stroke(); }

    /* --- Cou et tête --- */
    x.fillStyle = pOmbre; rr(x, -ep * 0.22, couY - 2, ep * 0.44, cou + 4, 2); x.fill();

    /* cheveux arrière (couettes) */
    x.fillStyle = tissu(x, chev, -rx * 1.2, rx * 1.2);
    if (m.coupe === 'couettes') {
      ovale(x, -rx * 1.18, cy + ry * 0.15, rx * 0.32, ry * 0.5, 0.4); x.fill();
      ovale(x, rx * 1.18, cy + ry * 0.15, rx * 0.32, ry * 0.5, -0.4); x.fill();
    }
    /* oreilles */
    x.fillStyle = peau; ovale(x, -rx * 0.98, cy + ry * 0.08, rx * 0.17, ry * 0.2); x.fill(); ovale(x, rx * 0.98, cy + ry * 0.08, rx * 0.17, ry * 0.2); x.fill();
    /* visage */
    var gv = x.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, rx * 0.1, cx, cy, rx * 1.15);
    gv.addColorStop(0, nuance(peau, 0.12)); gv.addColorStop(0.75, peau); gv.addColorStop(1, pOmbre);
    x.fillStyle = gv;
    x.beginPath(); x.moveTo(cx, cy - ry);
    x.bezierCurveTo(cx + rx * 1.05, cy - ry, cx + rx * 1.02, cy + ry * 0.35, cx + rx * 0.55, cy + ry * 0.82);
    x.quadraticCurveTo(cx, cy + ry * 1.08, cx - rx * 0.55, cy + ry * 0.82);
    x.bezierCurveTo(cx - rx * 1.02, cy + ry * 0.35, cx - rx * 1.05, cy - ry, cx, cy - ry); x.closePath(); x.fill();
    /* joues */
    x.fillStyle = 'rgba(240,120,110,0.22)'; ovale(x, cx - rx * 0.55, cy + ry * 0.32, rx * 0.2, ry * 0.12); x.fill(); ovale(x, cx + rx * 0.55, cy + ry * 0.32, rx * 0.2, ry * 0.12); x.fill();
    /* yeux */
    var reg = (pose.regard || 0) * rx * 0.06, ey = cy + ry * 0.05, eo = rx * 0.38, er = rx * (enfant ? 0.17 : 0.13);
    [-1, 1].forEach(function (s) {
      x.fillStyle = '#ffffff'; ovale(x, cx + s * eo, ey, er * 1.25, er * 1.05); x.fill();
      x.fillStyle = '#5b3a1e'; ovale(x, cx + s * eo + reg, ey + er * 0.1, er * 0.82, er * 0.88); x.fill();
      x.fillStyle = '#1a1110'; ovale(x, cx + s * eo + reg, ey + er * 0.12, er * 0.45, er * 0.5); x.fill();
      x.fillStyle = '#ffffff'; ovale(x, cx + s * eo + reg - er * 0.3, ey - er * 0.25, er * 0.25, er * 0.25); x.fill();
      x.strokeStyle = nuance(chev, -0.2); x.lineWidth = rx * 0.07; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx + s * eo - er * 1.1, ey - er * 1.7); x.quadraticCurveTo(cx + s * eo, ey - er * 2.2, cx + s * eo + er * 1.1, ey - er * 1.75); x.stroke();
      if (m.femme && !enfant) { x.strokeStyle = '#1a1110'; x.lineWidth = rx * 0.04; x.beginPath(); x.moveTo(cx + s * eo - er * 1.25 * s, ey - er * 0.6); x.lineTo(cx + s * eo - er * 1.6 * s, ey - er * 0.95); x.stroke(); }
    });
    /* nez */
    x.strokeStyle = pOmbre; x.lineWidth = rx * 0.06; x.beginPath(); x.moveTo(cx - rx * 0.06, cy + ry * 0.36); x.quadraticCurveTo(cx, cy + ry * 0.42, cx + rx * 0.08, cy + ry * 0.35); x.stroke();
    /* bouche */
    var bouche = pose.bouche || 'sourire';
    x.strokeStyle = '#a5443a'; x.lineWidth = rx * 0.07;
    if (bouche === 'sourire') { x.beginPath(); x.moveTo(cx - rx * 0.24, cy + ry * 0.53); x.quadraticCurveTo(cx, cy + ry * 0.72, cx + rx * 0.24, cy + ry * 0.53); x.stroke(); }
    else {
      x.fillStyle = '#7a2a24'; ovale(x, cx, cy + ry * 0.6, rx * (bouche === 'o' ? 0.11 : 0.22), ry * (bouche === 'o' ? 0.1 : 0.13)); x.fill();
      if (bouche === 'ouverte') { x.fillStyle = '#e86b6b'; ovale(x, cx, cy + ry * 0.66, rx * 0.12, ry * 0.05); x.fill(); }
    }
    if (m.femme && !enfant) { x.fillStyle = 'rgba(200,70,80,0.35)'; ovale(x, cx, cy + ry * 0.58, rx * 0.2, ry * 0.05); x.fill(); }

    /* cheveux avant */
    x.fillStyle = tissu(x, chev, -rx * 1.2, rx * 1.2);
    x.beginPath();
    if (m.coupe === 'court') {
      x.moveTo(-rx * 1.0, cy - ry * 0.05);
      x.bezierCurveTo(-rx * 1.15, cy - ry * 1.15, rx * 1.15, cy - ry * 1.2, rx * 1.0, cy - ry * 0.05);
      x.quadraticCurveTo(rx * 0.9, cy - ry * 0.55, rx * 0.35, cy - ry * 0.62);
      x.quadraticCurveTo(-rx * 0.4, cy - ry * 0.5, -rx * 0.9, cy - ry * 0.45);
      x.closePath(); x.fill();
      /* barbe de quelques jours */
      x.fillStyle = 'rgba(60,40,30,0.12)'; x.beginPath(); x.moveTo(-rx * 0.85, cy + ry * 0.25); x.quadraticCurveTo(cx, cy + ry * 1.25, rx * 0.85, cy + ry * 0.25); x.quadraticCurveTo(cx, cy + ry * 0.85, -rx * 0.85, cy + ry * 0.25); x.fill();
    } else if (m.coupe === 'long') {
      x.moveTo(-rx * 1.12, cy + ry * 0.9);
      x.bezierCurveTo(-rx * 1.25, cy - ry * 1.25, rx * 1.25, cy - ry * 1.25, rx * 1.12, cy + ry * 0.9);
      x.lineTo(rx * 0.9, cy + ry * 0.2);
      x.quadraticCurveTo(rx * 0.7, cy - ry * 0.55, -rx * 0.2, cy - ry * 0.62);
      x.quadraticCurveTo(-rx * 0.85, cy - ry * 0.4, -rx * 0.92, cy + ry * 0.25);
      x.closePath(); x.fill();
    } else {
      x.moveTo(-rx * 1.02, cy + ry * 0.05);
      x.bezierCurveTo(-rx * 1.18, cy - ry * 1.22, rx * 1.18, cy - ry * 1.22, rx * 1.02, cy + ry * 0.05);
      x.quadraticCurveTo(rx * 0.75, cy - ry * 0.42, rx * 0.1, cy - ry * 0.4);
      x.quadraticCurveTo(-rx * 0.15, cy - ry * 0.6, -rx * 0.35, cy - ry * 0.38);
      x.quadraticCurveTo(-rx * 0.8, cy - ry * 0.45, -rx * 1.02, cy + ry * 0.05);
      x.closePath(); x.fill();
      if (m.coupe === 'couettes') {
        x.fillStyle = COULEURS[7]; ovale(x, -rx * 1.02, cy - ry * 0.18, rx * 0.12, rx * 0.12); x.fill(); ovale(x, rx * 1.02, cy - ry * 0.18, rx * 0.12, rx * 0.12); x.fill();
      } else {
        x.fillStyle = tissu(x, chev, -rx * 0.3, rx * 0.3);   /* petite houppe */
        x.beginPath(); x.moveTo(-rx * 0.1, cy - ry * 0.95); x.quadraticCurveTo(rx * 0.1, cy - ry * 1.5, rx * 0.35, cy - ry * 1.25); x.quadraticCurveTo(rx * 0.15, cy - ry * 1.2, rx * 0.05, cy - ry * 0.92); x.fill();
      }
    }
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = rx * 0.06; x.beginPath(); x.arc(cx - rx * 0.1, cy - ry * 0.2, rx * 0.75, Math.PI * 1.15, Math.PI * 1.5); x.stroke();

    /* bras droit devant (levé ou non) */
    dessinerBras(1, levD);

    /* --- Accessoires --- */
    var ac = couleurDe(t, 'accessoire');
    if (t.accessoire === 'lunettes') {
      x.fillStyle = 'rgba(25,30,40,0.85)'; x.strokeStyle = ac === COULEURS[9] ? '#111' : ac; x.lineWidth = rx * 0.07;
      [-1, 1].forEach(function (s) { rr(x, cx + s * eo - er * 1.45, ey - er * 1.1, er * 2.9, er * 2.1, er * 0.7); x.fill(); x.stroke(); });
      x.beginPath(); x.moveTo(cx - eo + er * 1.45, ey - er * 0.4); x.lineTo(cx + eo - er * 1.45, ey - er * 0.4); x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.35)'; [-1, 1].forEach(function (s) { ovale(x, cx + s * eo - er * 0.6, ey - er * 0.5, er * 0.45, er * 0.25, -0.4); x.fill(); });
    }
    if (t.accessoire === 'fleurs') {
      for (var li = 0; li < 9; li++) {
        var la = Math.PI * (0.08 + 0.84 * li / 8), lx = Math.cos(la) * ep * 0.75, ly = epY + Math.sin(la) * ep * 0.45;
        x.fillStyle = li % 3 === 0 ? '#ffffff' : (li % 3 === 1 ? ac : nuance(ac, 0.35));
        ovale(x, lx, ly, ep * 0.14, ep * 0.12); x.fill();
        x.fillStyle = '#ffd34d'; ovale(x, lx, ly, ep * 0.04, ep * 0.04); x.fill();
      }
    }
    if (t.accessoire === 'sac') {
      x.strokeStyle = nuance(ac, -0.3); x.lineWidth = ep * 0.12;
      x.beginPath(); x.moveTo(-ep * 0.55, epY + 1); x.lineTo(-ep * 0.6, tailleY); x.moveTo(ep * 0.55, epY + 1); x.lineTo(ep * 0.6, tailleY); x.stroke();
    }
    if (t.accessoire === 'bouee') {
      var by = tailleY + 1;
      x.lineWidth = ep * 0.42; x.strokeStyle = ac; ovale(x, 0, by, ha * 1.6, ha * 0.55); x.stroke();
      x.strokeStyle = '#ffffff'; x.setLineDash ? x.setLineDash([ha * 0.6, ha * 0.9]) : 0; ovale(x, 0, by, ha * 1.6, ha * 0.55); x.stroke();
      if (x.setLineDash) x.setLineDash([]);
    }

    /* --- Chapeaux --- */
    var ch = couleurDe(t, 'chapeau'), hy = cy - ry * 0.55;
    if (t.chapeau === 'casquette') {
      x.fillStyle = tissu(x, ch, -rx, rx);
      x.beginPath(); x.moveTo(-rx * 1.02, hy + ry * 0.12); x.bezierCurveTo(-rx * 1.05, hy - ry * 0.9, rx * 1.05, hy - ry * 0.9, rx * 1.02, hy + ry * 0.12); x.closePath(); x.fill();
      x.fillStyle = nuance(ch, -0.25); ovale(x, rx * 0.15, hy + ry * 0.14, rx * 1.05, ry * 0.14); x.fill();
      x.fillStyle = '#ffffff'; ovale(x, 0, hy - ry * 0.32, rx * 0.25, ry * 0.16); x.fill();
    } else if (t.chapeau === 'paille' || t.chapeau === 'bob') {
      var large = t.chapeau === 'paille' ? 1.7 : 1.3, cP = t.chapeau === 'paille' ? '#e9cf8e' : ch;
      x.fillStyle = tissu(x, cP, -rx * large, rx * large); ovale(x, 0, hy + ry * 0.08, rx * large, ry * 0.22); x.fill();
      x.fillStyle = tissu(x, cP, -rx, rx);
      x.beginPath(); x.moveTo(-rx * 0.85, hy + ry * 0.05); x.bezierCurveTo(-rx * 0.9, hy - ry * 0.75, rx * 0.9, hy - ry * 0.75, rx * 0.85, hy + ry * 0.05); x.closePath(); x.fill();
      if (t.chapeau === 'paille') { x.fillStyle = ch; rr(x, -rx * 0.86, hy - ry * 0.12, rx * 1.72, ry * 0.16, 1); x.fill(); }
    } else if (t.chapeau === 'bandeau') {
      x.fillStyle = tissu(x, ch, -rx, rx); x.beginPath(); x.arc(cx, cy, rx * 1.0, Math.PI * 1.08, Math.PI * 1.92); x.arc(cx, cy, rx * 0.86, Math.PI * 1.9, Math.PI * 1.1, true); x.closePath(); x.fill();
      x.fillStyle = nuance(ch, 0.2); ovale(x, rx * 0.6, cy - ry * 0.78, rx * 0.25, rx * 0.18, -0.5); x.fill(); ovale(x, rx * 0.95, cy - ry * 0.65, rx * 0.22, rx * 0.15, 0.6); x.fill();
    } else if (t.chapeau === 'couronne') {
      x.fillStyle = tissu(x, '#f6cf3f', -rx * 0.7, rx * 0.7);
      x.beginPath(); x.moveTo(-rx * 0.65, hy); x.lineTo(-rx * 0.7, hy - ry * 0.5); x.lineTo(-rx * 0.35, hy - ry * 0.22); x.lineTo(0, hy - ry * 0.6);
      x.lineTo(rx * 0.35, hy - ry * 0.22); x.lineTo(rx * 0.7, hy - ry * 0.5); x.lineTo(rx * 0.65, hy); x.closePath(); x.fill();
      x.fillStyle = ch; ovale(x, 0, hy - ry * 0.12, rx * 0.09, rx * 0.09); x.fill();
    }
  }

  /* ===================== Le chien (petit boston-terrier), de profil vers la droite ===================== */
  function chien(x, t, pose) {
    pose = pose || {};
    var noir = '#23232a', noir2 = '#383842', blanc = '#f7f5f0', ombreB = '#d9d4cb';
    var queue = Math.sin(pose.queue || 0) * 0.5, pas = pose.pas || 0, saut = pose.saut || 0;
    x.fillStyle = 'rgba(0,0,0,0.18)'; ovale(x, 0, 0, 40 * (1 - saut * 0.3), 3.5); x.fill();
    x.save(); x.translate(0, -saut * 30);
    function patte(px, avant, decal) {
      var y0 = -30, w = 9;
      x.fillStyle = noir; membre(x, px, y0, px + decal, -4, w, 6.5); x.fill();
      x.fillStyle = blanc; membre(x, px + decal * 0.6, -14, px + decal, -3.5, 6.5, 6.3); x.fill();   /* chaussettes blanches */
      if (t.souliers === 'bottillons') { x.fillStyle = tissu(x, couleurDe(t, 'souliers'), px - 6, px + 6); rr(x, px + decal - 5, -9, 10.5, 9, 3); x.fill(); }
      else { x.fillStyle = blanc; ovale(x, px + decal + 1.5, -2.5, 5, 2.8); x.fill(); }
    }
    patte(-22, false, -pas * 4); patte(18, true, pas * 4);          /* pattes du fond */
    /* queue courte */
    x.strokeStyle = noir; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(-30, -42); x.quadraticCurveTo(-36, -48 - queue * 6, -37, -52 - queue * 8); x.stroke();
    /* corps */
    var gc = x.createLinearGradient(0, -58, 0, -24); gc.addColorStop(0, noir2); gc.addColorStop(1, noir);
    x.fillStyle = gc; x.beginPath(); x.moveTo(-32, -44);
    x.bezierCurveTo(-34, -60, 14, -62, 26, -52); x.bezierCurveTo(32, -46, 30, -32, 22, -28);
    x.bezierCurveTo(6, -24, -18, -26, -28, -30); x.bezierCurveTo(-34, -33, -33, -40, -32, -44); x.fill();
    /* poitrail blanc */
    x.fillStyle = blanc; x.beginPath(); x.moveTo(18, -55); x.bezierCurveTo(30, -50, 30, -34, 20, -28); x.bezierCurveTo(14, -30, 12, -42, 18, -55); x.fill();
    /* vêtements du corps */
    var hc = couleurDe(t, 'haut'), bcl = couleurDe(t, 'bas');
    if (t.bas !== 'aucun') {
      x.save(); x.beginPath(); x.rect(-40, -70, 26, 70); x.clip();
      x.fillStyle = tissu(x, bcl, -36, -10); x.beginPath(); x.moveTo(-33, -46); x.bezierCurveTo(-34, -57, -18, -59, -12, -58); x.lineTo(-12, -26); x.bezierCurveTo(-20, -26, -30, -30, -33, -38); x.fill();
      x.restore();
      x.fillStyle = tissu(x, bcl, -30, -14); membre(x, -22, -34, -22 - pas * 4 * 0.5, t.bas === 'pantalon' ? -10 : -24, 11, t.bas === 'pantalon' ? 8 : 10); x.fill();
    }
    if (t.haut !== 'aucun') {
      var gl = t.haut === 'gilet';
      x.fillStyle = tissu(x, gl ? '#f39c34' : hc, -10, 30);
      x.beginPath(); x.moveTo(-12, -58); x.bezierCurveTo(4, -62, 18, -60, 26, -52); x.bezierCurveTo(32, -45, 30, -32, 22, -28); x.bezierCurveTo(10, -25, -4, -25, -12, -26); x.closePath(); x.fill();
      x.strokeStyle = nuance(gl ? '#f39c34' : hc, -0.35); x.lineWidth = 0.8; x.stroke();
      if (t.haut === 'chandail') { x.strokeStyle = nuance(hc, 0.25); x.lineWidth = 1.2; for (var r = 0; r < 3; r++) { x.beginPath(); x.moveTo(-8 + r * 10, -59 + r); x.lineTo(-8 + r * 10, -26); x.stroke(); } }
      if (gl) { x.fillStyle = '#e9e9e9'; rr(x, 2, -60, 4, 34, 1.5); x.fill(); rr(x, 14, -58, 4, 30, 1.5); x.fill(); }
      if (t.haut === 'tshirt') { x.fillStyle = '#ffffff'; x.font = 'bold 11px sans-serif'; x.textAlign = 'center'; x.fillText('\u2665', 8, -38); }
    }
    patte(-14, false, pas * 4); patte(24, true, -pas * 4);          /* pattes de devant */
    /* tête */
    x.save(); x.translate(30, -64); x.rotate(pose.tete || 0);
    /* oreilles en chauve-souris */
    function oreille(ox, a) {
      x.save(); x.translate(ox, -10); x.rotate(a);
      x.fillStyle = noir; x.beginPath(); x.moveTo(-6, 4); x.quadraticCurveTo(-7, -14, 0, -20); x.quadraticCurveTo(7, -14, 6, 4); x.closePath(); x.fill();
      x.fillStyle = '#d98f8f'; x.beginPath(); x.moveTo(-3, 2); x.quadraticCurveTo(-3.5, -10, 0, -15); x.quadraticCurveTo(3.5, -10, 3, 2); x.closePath(); x.fill();
      x.restore();
    }
    oreille(-7, -0.35); oreille(9, 0.3);
    var gt = x.createRadialGradient(-4, -6, 2, 0, 0, 20); gt.addColorStop(0, noir2); gt.addColorStop(1, noir);
    x.fillStyle = gt; rr(x, -15, -14, 30, 26, 11); x.fill();
    /* liste blanche entre les yeux et museau blanc */
    x.fillStyle = blanc; x.beginPath(); x.moveTo(-2.5, -14); x.lineTo(2.5, -14); x.quadraticCurveTo(4, -2, 9, 4); x.lineTo(-9, 4); x.quadraticCurveTo(-4, -2, -2.5, -14); x.fill();
    x.fillStyle = blanc; ovale(x, 0, 6.5, 11, 7.5); x.fill();
    x.fillStyle = ombreB; ovale(x, 0, 9.5, 8, 3.5); x.fill();
    /* truffe */
    x.fillStyle = '#1b1b1f'; ovale(x, 0, 2.5, 4.6, 3); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.4)'; ovale(x, -1.4, 1.5, 1.3, 0.8); x.fill();
    /* bouche */
    x.strokeStyle = '#555'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(0, 5.5); x.lineTo(0, 8); x.moveTo(-5, 8.5); x.quadraticCurveTo(0, 11, 5, 8.5); x.stroke();
    if (pose.langue) { x.fillStyle = '#e8737a'; rr(x, -2.6, 9, 5.2, 6.5, 2.5); x.fill(); }
    /* gros yeux ronds */
    [-1, 1].forEach(function (s) {
      x.fillStyle = '#ffffff'; ovale(x, s * 7.5, -4, 4.4, 4.4); x.fill();
      x.fillStyle = '#4a2b17'; ovale(x, s * 7.5 + 0.6, -3.6, 3.5, 3.6); x.fill();
      x.fillStyle = '#0e0b0a'; ovale(x, s * 7.5 + 0.7, -3.5, 2, 2.1); x.fill();
      x.fillStyle = '#ffffff'; ovale(x, s * 7.5 - 0.6, -5, 1.1, 1.1); x.fill();
    });
    /* collier */
    var cc = couleurDe(t, 'cheveux');
    x.restore();
    x.fillStyle = cc; x.save(); x.translate(28, -50); x.rotate(-0.25); rr(x, -10, -2.5, 20, 5, 2.5); x.fill();
    x.fillStyle = '#f6cf3f'; ovale(x, 2, 4.5, 2.6, 2.6); x.fill(); x.restore();
    /* accessoires et chapeau sur la tête */
    x.save(); x.translate(30, -64); x.rotate(pose.tete || 0);
    var ac = couleurDe(t, 'accessoire');
    if (t.accessoire === 'lunettes') {
      x.fillStyle = 'rgba(20,25,35,0.85)'; x.strokeStyle = ac === COULEURS[8] ? '#222' : ac; x.lineWidth = 1.2;
      [-1, 1].forEach(function (s) { ovale(x, s * 7.5, -4, 5.6, 4.8); x.fill(); x.stroke(); });
      x.beginPath(); x.moveTo(-2, -5); x.lineTo(2, -5); x.stroke();
    }
    x.restore();
    if (t.accessoire === 'bandana') {
      x.fillStyle = tissu(x, ac, 18, 38); x.beginPath(); x.moveTo(17, -54); x.lineTo(39, -50); x.lineTo(28, -36); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; ovale(x, 27, -48, 1.2, 1.2); x.fill(); ovale(x, 31, -45, 1, 1); x.fill();
    }
    if (t.accessoire === 'fleurs') {
      for (var fl = 0; fl < 7; fl++) { var fa = -0.9 + fl * 0.3; x.fillStyle = fl % 2 ? '#ffffff' : ac; ovale(x, 28 + Math.cos(fa + 1.6) * 12, -50 + Math.sin(fa + 1.6) * 6, 3.2, 2.8); x.fill(); }
    }
    x.save(); x.translate(30, -64); x.rotate(pose.tete || 0);
    var chc = couleurDe(t, 'chapeau');
    if (t.chapeau === 'casquette') { x.fillStyle = tissu(x, chc, -12, 12); x.beginPath(); x.moveTo(-12, -11); x.bezierCurveTo(-12, -24, 12, -24, 12, -11); x.closePath(); x.fill(); x.fillStyle = nuance(chc, -0.25); ovale(x, 10, -11, 9, 2.2); x.fill(); }
    if (t.chapeau === 'paille' || t.chapeau === 'bob') {
      var pc = t.chapeau === 'paille' ? '#e9cf8e' : chc;
      x.fillStyle = tissu(x, pc, -20, 20); ovale(x, 0, -13, t.chapeau === 'paille' ? 20 : 15, 3.4); x.fill();
      x.beginPath(); x.moveTo(-9, -13); x.bezierCurveTo(-9, -25, 9, -25, 9, -13); x.closePath(); x.fill();
      if (t.chapeau === 'paille') { x.fillStyle = chc; rr(x, -9, -17, 18, 3, 1); x.fill(); }
    }
    if (t.chapeau === 'couronne') { x.fillStyle = '#f6cf3f'; x.beginPath(); x.moveTo(-8, -13); x.lineTo(-9, -23); x.lineTo(-4, -18); x.lineTo(0, -25); x.lineTo(4, -18); x.lineTo(9, -23); x.lineTo(8, -13); x.closePath(); x.fill(); x.fillStyle = chc; ovale(x, 0, -16, 1.6, 1.6); x.fill(); }
    x.restore();
    x.restore();
  }

  /* ===================== API ===================== */
  /* Dessine un membre de la famille. px, py : pieds ; h : hauteur à l'écran d'un adulte de taille normale. */
  function dessiner(x, qui, px, py, h, tenue, pose) {
    tenue = tenue || tenueDepart(qui);
    x.save(); x.translate(px, py);
    if (qui === 'chien') { var s = h * 0.0042; x.scale(s * (pose && pose.miroir ? -1 : 1), s); chien(x, tenue, pose); }
    else {
      var e = h * MORPHO[qui].h / 100, saut = (pose && pose.saut) || 0;
      x.translate(0, -saut * h * 0.12);
      x.scale(e, e); personne(x, qui, tenue, pose);
    }
    x.restore();
  }
  /* Hauteur relative de chacun (pour placer les bulles, les cibles). */
  function hauteur(qui) { return qui === 'chien' ? 0.33 : MORPHO[qui].h; }

  /* Petite image d'un choix pour le bouton de la garde-robe : le personnage lui-même, cadré sur la partie concernée. */
  var CADRE_P = { chapeau: [0.95, 0.3], haut: [0.66, 0.46], bas: [0.38, 0.5], souliers: [0.05, 0.2], accessoire: [0.82, 0.42], cheveux: [0.9, 0.34] };
  var CADRE_C = { chapeau: [40, 72, 72], haut: [6, 44, 110], bas: [6, 30, 100], souliers: [6, 24, 90], accessoire: [36, 56, 80], cheveux: [38, 50, 70] };
  function iconeChoix(x, qui, cat, val, couleur, w, base) {
    x.save(); x.clearRect(0, 0, w, w);
    if (val === 'aucun') {
      x.strokeStyle = '#c9d3dc'; x.lineWidth = w * 0.07; x.beginPath(); x.arc(w / 2, w / 2, w * 0.3, 0, Math.PI * 2); x.moveTo(w * 0.29, w * 0.71); x.lineTo(w * 0.71, w * 0.29); x.stroke();
      x.restore(); return;
    }
    if (cat === 'cheveux' && qui !== 'chien') {
      x.fillStyle = CHEVEUX[parseInt(val.slice(1), 10)]; ovale(x, w / 2, w / 2, w * 0.36, w * 0.36); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = w * 0.05; x.beginPath(); x.arc(w * 0.5, w * 0.5, w * 0.24, Math.PI * 1.1, Math.PI * 1.6); x.stroke();
      x.restore(); return;
    }
    var t = {}, k; base = base || tenueDepart(qui);
    for (k in base) t[k] = base[k];
    t[cat] = val; t[cat + 'C'] = couleur;
    if (cat === 'bas' && t.haut === 'robe') t.haut = 'tshirt';   /* sinon la robe cache le bas */
    x.beginPath(); x.rect(0, 0, w, w); x.clip();
    if (qui === 'chien') {
      var c = CADRE_C[cat], s = w / c[2], h = s / 0.0042;
      dessiner(x, 'chien', w / 2 - c[0] * s, w / 2 + c[1] * s, h, t, {});
    } else {
      var f = CADRE_P[cat], hc = w / f[1];
      dessiner(x, qui, w / 2, w / 2 + f[0] * hc, hc / MORPHO[qui].h, t, {});
    }
    x.restore();
  }

  window.ILE_PERSO = {
    MEMBRES: MEMBRES, CATEGORIES: CATEGORIES, COULEURS: COULEURS, CHEVEUX: CHEVEUX,
    choix: function (qui) { return qui === 'chien' ? CHOIX_CHIEN : CHOIX; },
    tenueDepart: tenueDepart,
    dessiner: dessiner,
    hauteur: hauteur,
    iconeChoix: iconeChoix,
    /* Corrige une tenue gardée (valeurs inconnues → valeur de départ). */
    valider: function (qui, t) {
      var d = tenueDepart(qui), c = qui === 'chien' ? CHOIX_CHIEN : CHOIX, r = {};
      CATEGORIES.forEach(function (k) {
        r[k] = t && c[k].indexOf(t[k]) >= 0 ? t[k] : d[k];
        var v = t ? parseInt(t[k + 'C'], 10) : NaN;
        r[k + 'C'] = v >= 0 && v < COULEURS.length ? v : d[k + 'C'];
      });
      return r;
    }
  };
})();
