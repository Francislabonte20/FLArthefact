/* L'île des lettres : la voix.
   Pour le prototype : la voix française intégrée à l'appareil (de préférence fr-CA).
   Plus tard : des fichiers audio enregistrés par le parent pourront remplacer chaque phrase (même identifiant). */
(function () {
  'use strict';

  var synth = window.speechSynthesis || null;
  var voixChoisie = null;
  var actif = true;
  var nomVoixPreferee = '';
  var file = Promise.resolve();
  var generation = 0;

  function listerVoix() {
    if (!synth) return [];
    var toutes = synth.getVoices() || [];
    return toutes.filter(function (v) { return /^fr/i.test(v.lang); });
  }

  function choisirVoix() {
    var fr = listerVoix();
    if (!fr.length) { voixChoisie = null; return; }
    var trouvee = null;
    if (nomVoixPreferee) fr.forEach(function (v) { if (v.name === nomVoixPreferee) trouvee = v; });
    if (!trouvee) fr.forEach(function (v) { if (!trouvee && /fr[-_]CA/i.test(v.lang)) trouvee = v; });
    if (!trouvee) fr.forEach(function (v) { if (!trouvee && /Am[eé]lie|Chantal|Nicolas/i.test(v.name)) trouvee = v; });
    voixChoisie = trouvee || fr[0];
  }
  if (synth) {
    choisirVoix();
    if ('onvoiceschanged' in synth) synth.onvoiceschanged = choisirVoix;
  }

  /* Dit une phrase. Renvoie une promesse résolue à la fin (ou après un délai de secours). */
  function direMaintenant(texte) {
    return new Promise(function (resolve) {
      if (!actif || !synth || !texte) { setTimeout(resolve, actif ? 250 : 120); return; }
      var fini = false;
      function terminer() { if (!fini) { fini = true; resolve(); } }
      try {
        var u = new SpeechSynthesisUtterance(texte);
        if (!voixChoisie) choisirVoix();
        if (voixChoisie) { u.voice = voixChoisie; u.lang = voixChoisie.lang; } else u.lang = 'fr-CA';
        u.rate = 0.86;
        u.pitch = 1.08;
        u.onend = terminer;
        u.onerror = terminer;
        synth.speak(u);
        /* Sur certains iPad, la fin n'est pas toujours signalée : délai de secours selon la longueur. */
        setTimeout(terminer, 1500 + texte.length * 95);
      } catch (e) { terminer(); }
    });
  }

  /* Met une phrase dans la file (les phrases se suivent sans se couper). */
  function dire(texte) {
    var g = generation;
    file = file.then(function () { return g === generation ? direMaintenant(texte) : null; });
    return file;
  }

  /* Coupe tout ce qui est en cours ou en attente. */
  function taire() {
    generation++;
    file = Promise.resolve();
    if (synth) { try { synth.cancel(); } catch (e) { /* rien */ } }
  }

  /* À appeler au premier toucher : iOS exige un geste avant de parler. */
  function deverrouiller() {
    if (!synth) return;
    try {
      var u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.speak(u);
    } catch (e) { /* rien */ }
  }

  function remplir(modele, valeurs) {
    return modele.replace(/\{(\w+)\}/g, function (m, k) { return valeurs && valeurs[k] != null ? valeurs[k] : ''; });
  }

  window.ILE_VOIX = {
    dire: dire,
    taire: taire,
    deverrouiller: deverrouiller,
    remplir: remplir,
    disponible: function () { return !!synth; },
    activer: function (oui) { actif = !!oui; if (!actif) taire(); },
    estActive: function () { return actif; },
    voixFrancaises: function () { return listerVoix().map(function (v) { return { nom: v.name, langue: v.lang }; }); },
    voixActuelle: function () { if (!voixChoisie) choisirVoix(); return voixChoisie ? voixChoisie.name + ' (' + voixChoisie.lang + ')' : 'aucune voix française trouvée'; },
    preferer: function (nom) { nomVoixPreferee = nom || ''; choisirVoix(); }
  };
})();
