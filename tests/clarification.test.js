'use strict';

/* La question de clarification est la seule façon d'obtenir une information que
   AUCUN modèle ne peut deviner : sous des fruits rouges, un yaourt (≈5 g/100 g)
   et un porridge (≈12 g/100 g) donnent la même photo, et plus de 20 g d'écart
   sur le total.

   Le champ est déclaré PAR LE MODÈLE, y compris l'enjeu en grammes qui décide
   si on dérange l'utilisateur. Il a donc tout intérêt à le gonfler pour
   justifier sa question. Tout est revalidé ici. */

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScript, plain } = require('./test-env');

const { Storage } = loadScript('js/storage.js');
const { Estimator } = loadScript('js/estimator.js', { Storage });
const c = Estimator.sanitizeClarification;

const bonne = {
  question: 'Sous les fruits rouges, c\'est du yaourt ou du porridge ?',
  options: ['Yaourt', 'Porridge', 'Autre'],
  impactCarbsG: 22
};

test('une question utile passe telle quelle', () => {
  const r = c(bonne);
  assert.equal(r.question, bonne.question);
  assert.deepEqual(plain(r.options), ['Yaourt', 'Porridge', 'Autre']);
  assert.equal(r.impactCarbsG, 22);
});

test('sous le seuil, on ne dérange pas', () => {
  /* Une question posée pour rien fait fermer l'application, et la suivante —
     celle qui aurait servi — ne sera plus lue. Le seuil protège les questions
     qui comptent, pas l'utilisateur. */
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: 9 })), null);
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: 0 })), null);
  assert.equal(Estimator.CLARIF_SEUIL_G, 10, 'le seuil est explicite, pas magique');
  assert.ok(c(Object.assign({}, bonne, { impactCarbsG: 10 })), 'la borne elle-même passe');
});

test('un enjeu annoncé absurde est ramené à un plafond', () => {
  // 900 g de glucides d'écart n'existe pas dans une assiette.
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: 900 })).impactCarbsG, 300);
});

test('un enjeu non chiffré ne vaut pas question', () => {
  // Sans nombre, rien ne permet de dire si ça mérite d'interrompre le repas.
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: null })), null);
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: 'beaucoup' })), null);
  assert.equal(c(Object.assign({}, bonne, { impactCarbsG: undefined })), null);
});

test('une question sans vrai choix n\'est pas une question', () => {
  // Une seule option, c'est une affirmation déguisée en question.
  assert.equal(c(Object.assign({}, bonne, { options: ['Yaourt'] })), null);
  assert.equal(c(Object.assign({}, bonne, { options: [] })), null);
  assert.equal(c(Object.assign({}, bonne, { options: 'Yaourt ou porridge' })), null);
});

test('les options vides ou démesurées sont écartées', () => {
  const r = c(Object.assign({}, bonne, {
    options: ['Yaourt', '', '   ', 'Porridge', 'x'.repeat(80)]
  }));
  assert.deepEqual(plain(r.options), ['Yaourt', 'Porridge']);
});

test('jamais plus de quatre options', () => {
  // Au-delà, ce n'est plus un choix rapide devant une assiette qui refroidit.
  const r = c(Object.assign({}, bonne, { options: ['a', 'b', 'c', 'd', 'e', 'f'] }));
  assert.equal(r.options.length, 4);
});

test('une question absente, vide ou interminable ne s\'affiche pas', () => {
  assert.equal(c(null), null);
  assert.equal(c(undefined), null);
  assert.equal(c({}), null);
  assert.equal(c(Object.assign({}, bonne, { question: '   ' })), null);
  assert.equal(c(Object.assign({}, bonne, { question: 'x'.repeat(250) })), null);
  assert.equal(c('yaourt ou porridge ?'), null, 'une chaîne n\'est pas une question valide');
});

/* Les deux tests suivants passent par le VRAI chemin d'estimation, avec un
   fetch simulé. Une première version testait recompute() sur un objet qui
   portait déjà le champ : il survivait par simple recopie, et débrancher
   sanitize() ne faisait rien échouer. Le test passait pour une mauvaise
   raison — exactement le genre de vert creux qu'on traque ici. */
function estimeAvec(reponseModele) {
  const sandbox = loadScript('js/estimator.js', {
    setTimeout: (fn) => { fn(); return 0; },
    fetch: () => Promise.resolve({
      ok: true, status: 200,
      text: () => Promise.resolve(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(reponseModele) }] } }]
      }))
    })
  });
  return sandbox.Estimator.estimateWith('gemini',
    [{ base64: 'AAAA', mediaType: 'image/jpeg' }], { imageCount: 1 },
    { apiKeys: { gemini: 'k' }, models: { gemini: 'gemini-3.1-flash-lite' } });
}

const REPAS = {
  seen: 'Un bol de préparation blanche avec des fruits rouges.',
  items: [{ name: 'porridge', estimatedMassG: 200, carbDensityPer100g: 12,
            carbsG: 24, confidence: 'medium' }],
  totalCarbsG: 24, rangeLowG: 18, rangeHighG: 30, overallConfidence: 'medium'
};

test('la question arrive jusqu\'au résultat, en passant par la normalisation', () => {
  return estimeAvec(Object.assign({}, REPAS, { clarification: bonne }))
    .then(function (r) {
      assert.ok(r.clarification, 'le champ doit être branché sur sanitize()');
      assert.equal(r.clarification.impactCarbsG, 22);
      assert.equal(r.clarification.options.length, 3);
    });
});

test('une question sous le seuil n\'atteint jamais l\'écran', () => {
  return estimeAvec(Object.assign({}, REPAS, {
    clarification: Object.assign({}, bonne, { impactCarbsG: 4 })
  })).then(function (r) {
    assert.equal(r.clarification, null);
  });
});

test('un repas sans question ne fabrique rien', () => {
  return estimeAvec(REPAS).then(function (r) {
    assert.equal(r.clarification, null);
  });
});

test('les doublons et les réponses génériques ne suffisent pas à former un choix', () => {
  assert.equal(c({ ...bonne, options: ['Sucré', ' sucre ', 'Autre…', 'Je ne sais pas'] }), null);
  const withDup = { ...bonne, options: ['Sucré', 'sucré', 'Non sucré', 'Autre'] };
  assert.deepEqual(plain(Estimator.chooseClarification([{ clarification: withDup }], [], {}).options),
    ['Sucré', 'Non sucré']);
});

const fruit = {
  question: 'À gauche des raisins, quels sont ces morceaux ?',
  options: ['Saucisse', 'Dattes', 'Pruneaux'], impactCarbsG: 18
};
const drink = {
  question: 'Quel est le type de boisson ?',
  options: ['Cola sucré', 'Cola sans sucre'], impactCarbsG: 36
};
const opinions = [
  { items: [{ name: 'Saucisse' }, { name: 'Cola' }], totalCarbsG: 38, clarification: drink },
  { items: [{ name: 'Dattes' }, { name: 'Cola' }], totalCarbsG: 38, clarification: fruit }
];
const gaps = [
  { nom: 'Dattes séchées', ecart: 31, absentDe: [0] },
  { nom: 'Cola', ecart: 29, absentDe: [] }
];
const photo = { imageCount: 1 };

test('la question suit le plus grand écart par aliment même à totaux égaux', () => {
  const before = JSON.stringify(opinions);
  assert.equal(Estimator.chooseClarification(opinions, gaps, photo).question, fruit.question);
  assert.equal(Estimator.chooseClarification(opinions, [], photo).question, drink.question);
  assert.equal(JSON.stringify(opinions), before, 'aucune des deux estimations ne change');
});

test('préférer identifier un aliment à présupposer son identité', () => {
  const cuisson = { ...drink, question: 'Comment les dattes sont-elles préparées ?',
    options: ['Crues', 'Cuites'] };
  const compare = [{ ...opinions[0], clarification: cuisson }, opinions[1]];
  assert.equal(Estimator.chooseClarification(compare, gaps, photo).question, fruit.question);
});

test('un aliment absent d’un avis peut déclencher une question ouverte, sans identité inventée', () => {
  const compare = [opinions[0], { ...opinions[1], clarification: null, totalCarbsG: 65 }];
  const q = Estimator.chooseClarification(compare, gaps, photo);
  assert.match(q.question, /Dattes séchées/);
  assert.doesNotMatch(q.question, /Saucisse|Cola/);
  assert.deepEqual(plain(q.options), []);
  assert.equal(q.gapG, 31);
  assert.equal(q.impactCarbsG, undefined, 'un écart entre colonnes ne prédit pas la correction');
  assert.equal(Estimator.chooseClarification(compare, gaps, { ...photo, clarificationAnswered: true }), null);
});

test('ne pas inventer une question sur un simple changement de nom ou une précision déjà fournie', () => {
  const a = { items: [{ name: 'Riz basmati' }], totalCarbsG: 40 };
  const b = { items: [{ name: 'Riz blanc' }], totalCarbsG: 20 };
  const g = [{ nom: 'Riz basmati', ecart: 40, absentDe: [1] }];
  assert.equal(Estimator.chooseClarification([a, b], g, photo), null);
  const autre = { ...b, items: [{ name: 'Semoule' }] };
  assert.equal(Estimator.chooseClarification([a, autre], g, { ...photo, notes: 'riz cuit' }), null);
  assert.equal(Estimator.chooseClarification([a, autre], g, { imageCount: 0 }), null);
  assert.equal(Estimator.chooseClarification([a, { ...autre, totalCarbsG: 31 }], g, photo), null);
  assert.equal(Estimator.chooseClarification([a, autre], [{ ...g[0], ecart: 9 }], photo), null);
});

test('photo et texte envoient la correction une fois, sans reposer la question', () => {
  for (const imageCount of [0, 2]) {
    const ctx = { imageCount, clarificationAnswered: true,
      notes: 'Sous les fruits ? → Porridge aux noisettes' };
    const prompt = Estimator.buildPrompt(ctx);
    assert.equal(prompt.split('Porridge aux noisettes').length, 2);
    assert.match(prompt, /"clarification" à null/);
    assert.match(prompt, /sans doublon/);
    assert.equal(Estimator.sanitize({ ...REPAS, clarification: bonne }, ctx).clarification, null);
  }
});
