/* L'île des lettres : l'île en 3D (décor et récompenses) avec un mode allégé sans 3D.
   La lettre à tracer n'est jamais en 3D : elle reste à plat, devant, dans sa propre couche. */
(function () {
  'use strict';

  /* ===== Dessins simples (SVG) utilisés pour l'écoute et pour le mode allégé ===== */
  var ICONES = {
    iguane:
      '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M18 62 Q4 70 6 84 Q10 74 24 68 Z" fill="#3f9b3a"/>' +
      '<ellipse cx="44" cy="60" rx="26" ry="11" fill="#5cc24f"/>' +
      '<path d="M26 50 l4 -7 l4 7 l4 -8 l4 8 l4 -8 l4 8 l4 -7 l4 7 Z" fill="#2f7d2b"/>' +
      '<ellipse cx="74" cy="54" rx="13" ry="9" fill="#5cc24f"/>' +
      '<path d="M83 52 Q94 55 86 60 Z" fill="#5cc24f"/>' +
      '<circle cx="77" cy="51" r="2.6" fill="#1b1b1b"/><circle cx="78" cy="50" r="0.9" fill="#fff"/>' +
      '<ellipse cx="66" cy="62" rx="5" ry="4" fill="#e8a33b"/>' +
      '<path d="M30 68 l-5 10 h7 M56 69 l3 10 h6" stroke="#3f9b3a" stroke-width="5" stroke-linecap="round" fill="none"/>' +
      '</svg>',
    voilier:
      '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M4 84 Q16 78 28 84 T52 84 T76 84 T100 84 V100 H0 V84 Z" fill="#2fb3d6"/>' +
      '<path d="M16 70 H86 L76 84 H26 Z" fill="#b5683a"/>' +
      '<rect x="49" y="12" width="3.5" height="58" fill="#7a4a2a"/>' +
      '<path d="M54 16 L54 66 L84 66 Z" fill="#ffffff" stroke="#d9d9d9"/>' +
      '<path d="M47 22 L47 66 L22 66 Z" fill="#ffd34d"/>' +
      '<path d="M52 12 L64 16 L52 20 Z" fill="#e84a5f"/>' +
      '</svg>',
    yacht:
      '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M0 86 Q14 80 28 86 T56 86 T84 86 T100 86 V100 H0 Z" fill="#2fb3d6"/>' +
      '<path d="M6 64 H94 L84 84 H18 Z" fill="#ffffff" stroke="#cfd8dc"/>' +
      '<rect x="14" y="70" width="70" height="4" fill="#1f4e79"/>' +
      '<path d="M26 64 V50 H70 L80 64 Z" fill="#f4f7f9" stroke="#cfd8dc"/>' +
      '<path d="M36 50 V40 H62 L68 50 Z" fill="#ffffff" stroke="#cfd8dc"/>' +
      '<rect x="32" y="54" width="9" height="6" rx="1.5" fill="#1f4e79"/><rect x="45" y="54" width="9" height="6" rx="1.5" fill="#1f4e79"/><rect x="58" y="54" width="9" height="6" rx="1.5" fill="#1f4e79"/>' +
      '<rect x="49" y="30" width="2.5" height="10" fill="#90a4ae"/>' +
      '</svg>'
  };

  /* Place de chaque récompense sur l'île : en 3D (x, y, z) et en mode allégé (pourcentages de l'écran). */
  var PLACES = {
    iguane: { p3: [-1.9, 0.62, 1.7], p2: { left: 30, top: 66 } },
    voilier: { p3: [4.6, 0.05, 1.2], p2: { left: 74, top: 70 } },
    yacht: { p3: [-4.5, 0.05, -0.6], p2: { left: 12, top: 72 } }
  };

  var conteneur, mode = 'allege', qualite = 'auto', surChangementMode = null;
  var THREE = window.THREE;
  var renderer, scene, camera, horloge, mer, merBase, soleil, lumDir, lumHemi;
  var objets = {}, animations = [], enPause = false, boucleActive = false;
  var mesures = [], ratioPixels = 1, ratioMax = 1.5, enSieste = false;
  var allegee = null;

  /* ---------- Outils 3D ---------- */
  function mat(couleur, opts) {
    var o = { color: couleur, flatShading: true };
    if (opts) for (var k in opts) o[k] = opts[k];
    return new THREE.MeshLambertMaterial(o);
  }
  function maille(geo, couleur, x, y, z, opts) {
    var m = new THREE.Mesh(geo, mat(couleur, opts));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  function construireIle() {
    var ile = new THREE.Group();
    /* Sable */
    var sable = maille(new THREE.CylinderGeometry(3.3, 3.8, 0.6, 20), 0xf3d9a4, 0, 0.05, 0);
    ile.add(sable);
    /* Colline */
    var colline = maille(new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x6cc160, 0.6, 0.3, -1.1);
    colline.scale.set(1.1, 0.75, 0.8);
    ile.add(colline);
    /* Petit village coloré (carnaval) */
    var couleurs = [0xff6f91, 0xffc75f, 0x4dc9f6, 0xa66cff, 0xff9671];
    for (var i = 0; i < 5; i++) {
      var maison = new THREE.Group();
      maison.add(maille(new THREE.BoxGeometry(0.42, 0.36, 0.42), couleurs[i], 0, 0.18, 0));
      var toit = maille(new THREE.ConeGeometry(0.36, 0.28, 4), 0xc0392b, 0, 0.5, 0);
      toit.rotation.y = Math.PI / 4;
      maison.add(toit);
      var ang = -0.5 + i * 0.55;
      maison.position.set(1.4 + Math.cos(ang) * 1.3, 0.62 + Math.sin(i) * 0.05, -0.4 + Math.sin(ang) * 0.9);
      maison.rotation.y = -ang;
      ile.add(maison);
    }
    /* Palmiers */
    function palmier(x, z, h, pente) {
      var g = new THREE.Group();
      var tronc = maille(new THREE.CylinderGeometry(0.07, 0.11, h, 6), 0x9c6b3c, 0, h / 2, 0);
      g.add(tronc);
      for (var f = 0; f < 6; f++) {
        var feuille = maille(new THREE.ConeGeometry(0.16, 1.1, 4), 0x2e9e4f, 0, h, 0);
        feuille.scale.set(1, 1, 0.25);
        feuille.rotation.z = Math.PI / 2.6;
        var pivot = new THREE.Group();
        pivot.position.set(0, h, 0);
        feuille.position.set(0.45, -0.12, 0);
        pivot.add(feuille);
        pivot.rotation.y = (f / 6) * Math.PI * 2;
        g.add(pivot);
      }
      g.add(maille(new THREE.SphereGeometry(0.1, 6, 4), 0x6b4423, 0.08, h - 0.08, 0.05));
      g.position.set(x, 0.32, z);
      g.rotation.z = pente;
      return g;
    }
    ile.add(palmier(-2.4, 0.4, 1.8, 0.18));
    ile.add(palmier(-1.2, -1.6, 2.1, -0.08));
    ile.add(palmier(2.6, 1.2, 1.6, -0.2));
    /* Rochers (dont celui de l'iguane) */
    var roche = maille(new THREE.DodecahedronGeometry(0.42, 0), 0x9e9e9e, -1.9, 0.38, 1.7);
    roche.scale.set(1.3, 0.6, 1);
    ile.add(roche);
    ile.add(maille(new THREE.DodecahedronGeometry(0.25, 0), 0x8d8d8d, -1.2, 0.36, 2.3));
    /* Mangrove : petits arbustes près du lagon */
    for (var k = 0; k < 3; k++) {
      ile.add(maille(new THREE.IcosahedronGeometry(0.32, 0), 0x2f7d4a, -3.0 + k * 0.35, 0.5, -1.2 - k * 0.3));
    }
    return ile;
  }

  function construireMer() {
    var segs = qualite === 'basse' ? 8 : 22;
    var geo = new THREE.PlaneGeometry(70, 70, segs, segs);
    geo.rotateX(-Math.PI / 2);
    mer = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x23b5d3, flatShading: true }));
    mer.position.y = -0.1;
    merBase = geo.attributes.position.array.slice(0);
    scene.add(mer);
    /* Lagon clair autour de l'île */
    var lagon = new THREE.Mesh(new THREE.CircleGeometry(5.4, 24), new THREE.MeshLambertMaterial({ color: 0x7fe3e0 }));
    lagon.rotation.x = -Math.PI / 2;
    lagon.position.y = -0.04;
    scene.add(lagon);
    /* Récif : petits coraux */
    var coraux = [0xff8a80, 0xffd180, 0xea80fc];
    for (var i = 0; i < 6; i++) {
      var a = i * 1.05 + 0.3;
      var c = maille(new THREE.IcosahedronGeometry(0.16, 0), coraux[i % 3], Math.cos(a) * 4.6, -0.02, Math.sin(a) * 4.6 + 0.6);
      scene.add(c);
    }
  }

  /* ---------- Récompenses ---------- */
  function construireIguane() {
    var g = new THREE.Group();
    var vert = 0x5cc24f, fonce = 0x2f7d2b;
    var corps = maille(new THREE.SphereGeometry(0.3, 10, 8), vert, 0, 0.22, 0);
    corps.scale.set(1.6, 0.7, 0.8);
    g.add(corps);
    var tete = maille(new THREE.SphereGeometry(0.17, 10, 8), vert, 0.55, 0.32, 0);
    tete.scale.set(1.3, 0.9, 0.9);
    g.add(tete);
    g.userData.tete = tete;
    var queue = maille(new THREE.ConeGeometry(0.12, 1.1, 6), fonce, -0.95, 0.2, 0);
    queue.rotation.z = Math.PI / 2 + 0.15;
    g.add(queue);
    for (var i = 0; i < 6; i++) {
      var pic = maille(new THREE.ConeGeometry(0.04, 0.13, 4), fonce, -0.35 + i * 0.14, 0.43, 0);
      g.add(pic);
    }
    [[0.25, 0.2], [0.25, -0.2], [-0.28, 0.2], [-0.28, -0.2]].forEach(function (p) {
      var patte = maille(new THREE.CylinderGeometry(0.04, 0.05, 0.22, 5), vert, p[0], 0.08, p[1]);
      g.add(patte);
    });
    [0.11, -0.11].forEach(function (z) {
      g.add(maille(new THREE.SphereGeometry(0.035, 6, 4), 0x111111, 0.68, 0.38, z));
    });
    g.add(maille(new THREE.SphereGeometry(0.07, 6, 4), 0xe8a33b, 0.5, 0.2, 0));
    return g;
  }

  function coque(longueurC, largeur, hauteur, couleur) {
    var forme = new THREE.Shape();
    forme.moveTo(-longueurC / 2, hauteur);
    forme.lineTo(longueurC / 2 + 0.2, hauteur);
    forme.lineTo(longueurC / 2 - 0.15, 0);
    forme.lineTo(-longueurC / 2 + 0.1, 0);
    forme.lineTo(-longueurC / 2, hauteur);
    var geo = new THREE.ExtrudeGeometry(forme, { depth: largeur, bevelEnabled: false });
    geo.translate(0, 0, -largeur / 2);
    return new THREE.Mesh(geo, mat(couleur));
  }

  function construireVoilier() {
    var g = new THREE.Group();
    g.add(coque(1.2, 0.42, 0.24, 0xb5683a));
    g.add(maille(new THREE.CylinderGeometry(0.025, 0.03, 1.4, 6), 0x7a4a2a, 0.05, 0.9, 0));
    var forme = new THREE.Shape();
    forme.moveTo(0, 0); forme.lineTo(0, 1.15); forme.lineTo(0.6, 0); forme.lineTo(0, 0);
    var voile = new THREE.Mesh(new THREE.ShapeGeometry(forme), mat(0xffffff, { side: THREE.DoubleSide }));
    voile.position.set(0.09, 0.32, 0);
    g.add(voile);
    var forme2 = new THREE.Shape();
    forme2.moveTo(0, 0); forme2.lineTo(0, 0.95); forme2.lineTo(-0.45, 0); forme2.lineTo(0, 0);
    var foc = new THREE.Mesh(new THREE.ShapeGeometry(forme2), mat(0xffd34d, { side: THREE.DoubleSide }));
    foc.position.set(0.0, 0.32, 0.01);
    g.add(foc);
    var drapeau = maille(new THREE.BoxGeometry(0.18, 0.1, 0.01), 0xe84a5f, 0.15, 1.58, 0);
    g.add(drapeau);
    return g;
  }

  function construireYacht() {
    var g = new THREE.Group();
    g.add(coque(1.6, 0.55, 0.3, 0xffffff));
    g.add(maille(new THREE.BoxGeometry(1.5, 0.05, 0.56), 0x1f4e79, 0.05, 0.22, 0));
    g.add(maille(new THREE.BoxGeometry(0.85, 0.22, 0.45), 0xf4f7f9, -0.05, 0.41, 0));
    g.add(maille(new THREE.BoxGeometry(0.75, 0.06, 0.46), 0x1f4e79, -0.05, 0.43, 0));
    g.add(maille(new THREE.BoxGeometry(0.45, 0.16, 0.36), 0xffffff, -0.1, 0.6, 0));
    g.add(maille(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4), 0x90a4ae, -0.1, 0.83, 0));
    return g;
  }

  var CONSTRUCTEURS = { iguane: construireIguane, voilier: construireVoilier, yacht: construireYacht };

  /* ---------- Animations ---------- */
  function animer(duree, maj) {
    return new Promise(function (resolve) {
      animations.push({ t0: performance.now(), duree: duree, maj: maj, fin: resolve });
      demarrerBoucle();
    });
  }
  function adoucir(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rebond(t) {
    var n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
    if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
    t -= 2.625 / d1; return n1 * t * t + 0.984375;
  }

  function etincelles(x, y, z) {
    var n = qualite === 'basse' ? 30 : 70;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(n * 3), vit = [];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vit.push([(Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4]);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff176, size: 0.14, transparent: true }));
    scene.add(pts);
    animer(1400, function (t) {
      var a = geo.attributes.position.array;
      for (var i = 0; i < n; i++) {
        a[i * 3] = x + vit[i][0] * t;
        a[i * 3 + 1] = y + vit[i][1] * t - 4.5 * t * t;
        a[i * 3 + 2] = z + vit[i][2] * t;
      }
      geo.attributes.position.needsUpdate = true;
      pts.material.opacity = 1 - t;
    }).then(function () { scene.remove(pts); geo.dispose(); pts.material.dispose(); });
  }

  function placerObjet3D(nom) {
    if (objets[nom]) return objets[nom];
    var o = CONSTRUCTEURS[nom]();
    var p = PLACES[nom].p3;
    o.position.set(p[0], p[1], p[2]);
    o.userData.base = p.slice();
    o.userData.phase = Math.random() * 6;
    o.rotation.y = nom === 'iguane' ? -0.6 : 0.5;
    scene.add(o);
    objets[nom] = o;
    return o;
  }

  /* ---------- Boucle de rendu ---------- */
  function demarrerBoucle() {
    if (boucleActive || mode !== 'webgl') return;
    boucleActive = true;
    requestAnimationFrame(image);
  }

  var derniere = 0;
  function image(t) {
    if (mode !== 'webgl') { boucleActive = false; return; }
    if (enPause && !animations.length) { boucleActive = false; return; }
    var dt = derniere ? t - derniere : 16;
    derniere = t;
    var s = t / 1000;

    /* Vagues douces */
    if (qualite !== 'basse' && mer) {
      var a = mer.geometry.attributes.position.array;
      for (var i = 0; i < a.length; i += 3) {
        a[i + 1] = merBase[i + 1] + Math.sin(merBase[i] * 0.5 + s * 1.3) * 0.06 + Math.cos(merBase[i + 2] * 0.6 + s) * 0.05;
      }
      mer.geometry.attributes.position.needsUpdate = true;
    }
    /* Mouvements des récompenses réveillées */
    for (var nom in objets) {
      var o = objets[nom];
      if (o.userData.enAnimation) continue;
      var b = o.userData.base, ph = o.userData.phase;
      if (nom === 'voilier') {
        var ang = s * 0.12 + ph;
        o.position.set(Math.cos(ang) * 5.3, 0.05 + Math.sin(s * 2 + ph) * 0.05, Math.sin(ang) * 3.6 + 0.4);
        o.rotation.y = -ang;
        o.rotation.z = Math.sin(s * 1.5 + ph) * 0.06;
      } else if (nom === 'yacht') {
        o.position.y = b[1] + Math.sin(s * 1.6 + ph) * 0.04;
        o.rotation.z = Math.sin(s * 1.2 + ph) * 0.03;
      } else if (nom === 'iguane' && o.userData.tete) {
        o.userData.tete.position.y = 0.32 + Math.max(0, Math.sin(s * 2.2 + ph)) * 0.08;
      }
    }
    /* Animations ponctuelles */
    var now = performance.now();
    for (var k = animations.length - 1; k >= 0; k--) {
      var an = animations[k];
      var p = Math.min(1, (now - an.t0) / an.duree);
      an.maj(p);
      if (p >= 1) { animations.splice(k, 1); an.fin(); }
    }
    renderer.render(scene, camera);
    surveillerPerformance(dt);
    requestAnimationFrame(image);
  }

  /* Ajuste la qualité tout seul. Si c'est trop lent même au plus bas, passe en mode allégé. */
  function surveillerPerformance(dt) {
    if (dt > 250) { mesures = []; return; }      /* onglet en arrière-plan : on ignore */
    mesures.push(dt);
    if (mesures.length < 90) return;
    var moy = mesures.reduce(function (x, y) { return x + y; }, 0) / mesures.length;
    mesures = [];
    if (moy > 40) {
      if (ratioPixels > 0.75) {
        ratioPixels = Math.max(0.75, ratioPixels - 0.25);
        renderer.setPixelRatio(ratioPixels);
        redimensionner();
      } else if (moy > 55 && qualite === 'auto') {
        passerAllege('lent');
      }
    } else if (moy < 20 && ratioPixels < ratioMax) {
      ratioPixels = Math.min(ratioMax, ratioPixels + 0.25);
      renderer.setPixelRatio(ratioPixels);
      redimensionner();
    }
  }

  function redimensionner() {
    if (mode === 'webgl' && renderer) {
      var w = conteneur.clientWidth || window.innerWidth, h = conteneur.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      /* En portrait, on recule pour garder toute l'île à l'écran. */
      var recul = camera.aspect < 1 ? 1 / Math.max(camera.aspect, 0.45) : 1;
      camera.position.set(0, 6.2 * Math.min(recul, 1.8), 11.5 * Math.min(recul, 1.9));
      camera.lookAt(0, 0.4, 0);
      camera.updateProjectionMatrix();
      if (enPause) renderer.render(scene, camera);
    }
  }

  function webglPossible() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  function initWebGL() {
    var canvas = document.createElement('canvas');
    canvas.className = 'scene-3d';
    conteneur.appendChild(canvas);
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: qualite !== 'basse', alpha: true, powerPreference: 'low-power' });
    ratioMax = Math.min(window.devicePixelRatio || 1, 1.75);
    ratioPixels = Math.min(ratioMax, 1.25);
    renderer.setPixelRatio(ratioPixels);
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    lumHemi = new THREE.HemisphereLight(0xffffff, 0x88c6ff, 0.75);
    scene.add(lumHemi);
    lumDir = new THREE.DirectionalLight(0xfff2d6, 0.75);
    lumDir.position.set(4, 8, 6);
    scene.add(lumDir);
    soleil = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    soleil.position.set(-8, 6.5, -16);
    scene.add(soleil);
    construireMer();
    scene.add(construireIle());
    redimensionner();
    window.addEventListener('resize', redimensionner);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); passerAllege('contexte'); });
  }

  /* ---------- Mode allégé (sans 3D) ---------- */
  var DECOR = window.ILE_DECOR || null;
  function initAllege() {
    if (DECOR) { DECOR.init(conteneur); allegee = null; return; }
    allegee = document.createElement('div');
    allegee.className = 'ile-allegee';
    allegee.innerHTML = '<div class="soleil-2d"></div><div class="mer-2d"></div><div class="sable-2d"></div><div class="colline-2d"></div>';
    conteneur.appendChild(allegee);
  }
  function placerObjet2D(nom, arrivee) {
    if (DECOR) { DECOR.placer(nom); return null; }
    if (!allegee) return null;
    var el = allegee.querySelector('[data-objet="' + nom + '"]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'recompense-2d';
      el.setAttribute('data-objet', nom);
      el.innerHTML = ICONES[nom] || '';
      el.style.left = PLACES[nom].p2.left + '%';
      el.style.top = PLACES[nom].p2.top + '%';
      allegee.appendChild(el);
    }
    if (arrivee) {
      el.classList.remove('arrive');
      void el.offsetWidth;
      el.classList.add('arrive');
    }
    return el;
  }

  function passerAllege(raison) {
    if (mode === 'allege') return;
    mode = 'allege';
    boucleActive = false;
    animations.forEach(function (a) { a.fin(); });
    animations = [];
    var acquis = Object.keys(objets);
    if (renderer) {
      try { renderer.dispose(); } catch (e) { /* rien */ }
      if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
    renderer = null; objets = {};
    initAllege();
    acquis.forEach(function (n) { placerObjet2D(n, false); });
    if (enSieste) allegee.classList.add('sieste');
    if (surChangementMode) surChangementMode(mode, raison);
  }

  /* ---------- API ---------- */
  window.ILE_SCENE = {
    ICONES: ICONES,
    init: function (el, options) {
      conteneur = el;
      options = options || {};
      qualite = options.qualite || 'auto';
      surChangementMode = options.surChangementMode || null;
      if (qualite === '3d' && THREE && webglPossible()) {
        try {
          mode = 'webgl';
          initWebGL();
          demarrerBoucle();
        } catch (e) {
          mode = 'webgl';
          passerAllege('erreur');
        }
      } else {
        mode = 'allege';
        initAllege();
      }
      return mode;
    },
    mode: function () { return mode; },
    infos: function () { return mode === 'webgl' ? '3D, finesse ' + ratioPixels.toFixed(2) : (DECOR ? DECOR.infos() : 'allégé (sans 3D)'); },
    forcerAllege: function () { passerAllege('choix'); },
    pause: function () {
      if (DECOR && mode !== 'webgl') DECOR.pause();
      enPause = true;
    },
    reprendre: function () {
      if (DECOR && mode !== 'webgl') DECOR.reprendre();
      enPause = false;
      derniere = 0;
      mesures = [];
      demarrerBoucle();
    },
    /* Montre sans animation les récompenses déjà gagnées. */
    placerAcquis: function (noms) {
      noms.forEach(function (n) {
        if (mode === 'webgl') placerObjet3D(n); else placerObjet2D(n, false);
      });
      if (mode === 'webgl' && renderer) renderer.render(scene, camera);
    },
    /* L'objet s'anime puis rejoint sa place sur l'île. */
    reveiller: function (nom) {
      if (mode !== 'webgl') {
        if (DECOR) return DECOR.reveiller(nom);
        placerObjet2D(nom, true);
        return new Promise(function (r) { setTimeout(r, 1800); });
      }
      enPause = false;
      var o = placerObjet3D(nom);
      var fin = o.userData.base;
      var dep = [0, 1.6, 4.2];
      o.userData.enAnimation = true;
      o.position.set(dep[0], dep[1], dep[2]);
      o.scale.set(0.01, 0.01, 0.01);
      etincelles(dep[0], dep[1], dep[2]);
      var rotDep = o.rotation.y;
      return animer(1200, function (t) {
        var e = 0.01 + rebond(t) * 1.79;
        o.scale.set(e, e, e);
        o.rotation.y = rotDep + t * Math.PI * 2;
      }).then(function () {
        return animer(1500, function (t) {
          var k = adoucir(t);
          o.position.set(dep[0] + (fin[0] - dep[0]) * k, dep[1] + (fin[1] - dep[1]) * k + Math.sin(k * Math.PI) * 0.8, dep[2] + (fin[2] - dep[2]) * k);
          var e = 1.8 - 0.8 * k;
          o.scale.set(e, e, e);
        });
      }).then(function () {
        o.userData.enAnimation = false;
        o.scale.set(1, 1, 1);
      });
    },
    /* Toucher une récompense sur l'île (île dessinée seulement). */
    toucher: function (x, y) { return (DECOR && mode !== 'webgl' && DECOR.toucher) ? DECOR.toucher(x, y) : null; },
    inviter: function (oui) { if (DECOR && mode !== 'webgl' && DECOR.inviter) DECOR.inviter(oui); },
    saluer: function (nom) { if (DECOR && mode !== 'webgl' && DECOR.saluer) DECOR.saluer(nom); },
    /* Lumière du soir pour la pause naturelle. */
    sieste: function (oui) {
      enSieste = !!oui;
      document.body.classList.toggle('sieste', enSieste);
      if (allegee) allegee.classList.toggle('sieste', enSieste);
      if (DECOR && mode !== 'webgl') DECOR.sieste(enSieste);
      if (mode === 'webgl' && lumDir) {
        lumDir.intensity = enSieste ? 0.35 : 0.75;
        lumHemi.intensity = enSieste ? 0.45 : 0.75;
        soleil.material.color.setHex(enSieste ? 0xff8a65 : 0xffe066);
        soleil.position.y = enSieste ? 1.5 : 6.5;
        demarrerBoucle();
      }
    }
  };
})();
