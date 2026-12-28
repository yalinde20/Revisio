#!/usr/bin/env node
// Contrôle d'un paquet de cours (voir paquet.schema.json). Sans dépendance.
// Usage : node controles.mjs chemin/vers/paquet.json
// Sortie : erreurs (code 1) ou avertissements, puis un résumé.
// Ce script applique les règles essentielles du schéma. Le schéma reste la référence ;
// l'app web le validera avec ajv.
import { readFileSync } from 'node:fs';

const fichier = process.argv[2];
if (!fichier) {
  console.error('Usage : node controles.mjs paquet.json');
  process.exit(2);
}

let p;
try {
  p = JSON.parse(readFileSync(fichier, 'utf8'));
} catch (e) {
  console.error(`JSON illisible : ${e.message}`);
  process.exit(1);
}

const erreurs = [];
const avertissements = [];
const err = (m) => erreurs.push(m);
const warn = (m) => avertissements.push(m);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ORIGINES = ['cours', 'notes_perso', 'bonus'];
// Générateurs connus de l'app Revisio (src/app/core/engine/generateurs/index.ts)
const GENERATEURS = [
  'little-complet', 'little-reduction', 'little-regrets', 'little-separation', 'little-sous-circuits', 'little-cycles', 'little-euclidien',
  'integrale-main', 'integrale-sorties', 'integrale-mc-pa', 'integrale-mc-aa',
  'numpy-linspace', 'numpy-matrice', 'numpy-carre', 'numpy-vectorisation', 'numpy-indicateurs', 'numpy-axes', 'numpy-markov-site', 'numpy-markov-invariante',
];
// Études connues de l'app Revisio (src/app/core/etudes.ts)
const ETUDES = ['but-info-3', 'bts-me'];
const EXO_TYPES = ['question', 'prediction', 'requete', 'parsons', 'debogage', 'calcul', 'tableaux'];
const SRC_TYPES = ['pdf', 'docx', 'md', 'txt', 'image', 'autre'];

const CLES = {
  racine: ['schemaVersion', 'id', 'matiere', 'titre', 'etudes', 'groupe', 'description', 'genereLe', 'sources', 'cartes', 'qcm', 'exercices', 'fiche', 'carteMentale', 'pointsAVerifier'],
  carte: ['id', 'type', 'enonce', 'vrai', 'reponses', 'explication', 'tags', 'source', 'aVerifier', 'origine'],
  qcm: ['id', 'serie', 'enonce', 'options', 'difficulte', 'tags', 'source', 'aVerifier', 'origine'],
  exercice: ['id', 'type', 'titre', 'section', 'enonce', 'donnees', 'lignes', 'distracteurs', 'etapes', 'generateur', 'indices', 'correction', 'difficulte', 'tags', 'source', 'aVerifier', 'origine'],
  option: ['texte', 'correcte', 'explication'],
};

const chaine = (v) => typeof v === 'string' && v.trim().length > 0;
const cles = (o, permises, ou) => {
  for (const k of Object.keys(o)) if (!permises.includes(k)) err(`${ou} : clé inconnue « ${k} »`);
};

// Racine
if (typeof p !== 'object' || p === null || Array.isArray(p)) {
  err('la racine doit être un objet');
} else {
  cles(p, CLES.racine, 'racine');
  if (p.schemaVersion !== 1) err('schemaVersion doit valoir 1');
  if (!SLUG.test(p.id ?? '')) err(`id invalide « ${p.id} » (minuscules, chiffres et tirets)`);
  for (const k of ['matiere', 'titre', 'fiche', 'carteMentale']) if (!chaine(p[k])) err(`${k} manquant ou vide`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.genereLe ?? '')) err('genereLe doit être une date AAAA-MM-JJ');
  for (const k of ['sources', 'cartes', 'qcm', 'exercices', 'pointsAVerifier']) if (!Array.isArray(p[k])) err(`${k} doit être un tableau`);
  if (p.etudes === undefined) warn('etudes absent : le cours sera affiché à tout le monde, sous « Autres cours »');
  else if (!Array.isArray(p.etudes) || p.etudes.length === 0) err('etudes doit être une liste non vide');
  else {
    for (const e of p.etudes) if (!ETUDES.includes(e)) err(`etudes : « ${e} » inconnue (attendu : ${ETUDES.join(', ')})`);
    if (new Set(p.etudes).size !== p.etudes.length) err('etudes : doublon');
  }
  if (p.groupe !== undefined && (!chaine(p.groupe) || p.groupe.length > 40)) err('groupe doit être un texte de 1 à 40 caractères');
  // La carte mentale est affichée par markmap, qui n'échappe pas le HTML : aucun chevron autorisé (audit RT-01)
  if (typeof p.carteMentale === 'string' && /[<>]/.test(p.carteMentale)) err('carteMentale ne doit pas contenir de HTML (caractères < et >)');
}

const sources = Array.isArray(p?.sources) ? p.sources : [];
if (sources.length === 0) err('au moins une source est requise');
const fichiersConnus = new Set();
sources.forEach((s, i) => {
  if (!chaine(s?.fichier)) return err(`sources[${i}] : fichier manquant`);
  if (/[\\/]/.test(s.fichier)) err(`sources[${i}] : « ${s.fichier} » est un chemin, mettre le nom du fichier seul`);
  if (!SRC_TYPES.includes(s.type)) err(`sources[${i}] : type invalide « ${s.type} »`);
  fichiersConnus.add(s.fichier);
});

const ids = new Map();
let sansLieu = 0;
function verifierCommun(x, ou) {
  if (!SLUG.test(x?.id ?? '')) err(`${ou} : id invalide « ${x?.id} »`);
  else if (ids.has(x.id)) err(`${ou} : id « ${x.id} » déjà utilisé par ${ids.get(x.id)}`);
  else ids.set(x.id, ou);
  if (!chaine(x?.source?.fichier)) err(`${ou} : source.fichier manquant`);
  else if (!fichiersConnus.has(x.source.fichier)) err(`${ou} : source « ${x.source.fichier} » absente de sources[]`);
  else if (!chaine(x.source.lieu)) sansLieu++;
  if (x?.origine !== undefined && !ORIGINES.includes(x.origine)) err(`${ou} : origine invalide « ${x.origine} »`);
  if (x?.aVerifier !== undefined && typeof x.aVerifier !== 'boolean') err(`${ou} : aVerifier doit être un booléen`);
}

// Cartes
let nbVrai = 0;
let nbFaux = 0;
(p?.cartes ?? []).forEach((c, i) => {
  const ou = `cartes[${i}]`;
  cles(c, CLES.carte, ou);
  verifierCommun(c, ou);
  if (!chaine(c.enonce)) err(`${ou} : enonce vide`);
  if (!chaine(c.explication)) err(`${ou} : explication vide`);
  if (c.type === 'vrai_faux') {
    if (typeof c.vrai !== 'boolean') err(`${ou} : vrai (booléen) requis pour un vrai_faux`);
    else c.vrai ? nbVrai++ : nbFaux++;
    if ('reponses' in c) err(`${ou} : reponses interdit pour un vrai_faux`);
  } else if (c.type === 'reponse_courte') {
    if (!Array.isArray(c.reponses) || c.reponses.length === 0 || !c.reponses.every(chaine)) err(`${ou} : reponses (liste non vide) requis pour une reponse_courte`);
    if ('vrai' in c) err(`${ou} : vrai interdit pour une reponse_courte`);
  } else err(`${ou} : type invalide « ${c.type} »`);
});

// QCM
(p?.qcm ?? []).forEach((q, i) => {
  const ou = `qcm[${i}]`;
  cles(q, CLES.qcm, ou);
  verifierCommun(q, ou);
  if (!chaine(q.enonce)) err(`${ou} : enonce vide`);
  if (q.serie !== undefined && !(Number.isInteger(q.serie) && q.serie >= 1)) err(`${ou} : serie doit être un entier à partir de 1`);
  if (![1, 2, 3].includes(q.difficulte)) err(`${ou} : difficulte doit valoir 1, 2 ou 3`);
  const o = q.options;
  if (!Array.isArray(o) || o.length < 3 || o.length > 6) return err(`${ou} : entre 3 et 6 options`);
  o.forEach((x, j) => {
    cles(x, CLES.option, `${ou}.options[${j}]`);
    if (!chaine(x.texte)) err(`${ou}.options[${j}] : texte vide`);
    if (typeof x.correcte !== 'boolean') err(`${ou}.options[${j}] : correcte (booléen) requis`);
    if (!chaine(x.explication)) err(`${ou}.options[${j}] : explication vide`);
  });
  const bonnes = o.filter((x) => x.correcte === true).length;
  if (bonnes === 0) err(`${ou} : aucune bonne réponse`);
  if (bonnes === o.length) err(`${ou} : toutes les options sont correctes`);
  const textes = o.map((x) => x.texte?.trim().toLowerCase());
  if (new Set(textes).size !== textes.length) err(`${ou} : deux options identiques`);
});

// QCM : plusieurs séries (QCM 1, 2, 3...), aux formulations différentes
const seriesQcm = new Map();
const enoncesQcm = new Map();
for (const q of p?.qcm ?? []) {
  const n = q?.serie ?? 1;
  seriesQcm.set(n, (seriesQcm.get(n) ?? 0) + 1);
  const cle = String(q?.enonce ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (cle) enoncesQcm.set(cle, (enoncesQcm.get(cle) ?? 0) + 1);
}
if ((p?.qcm ?? []).length > 0 && seriesQcm.size < 3) warn(`${seriesQcm.size} série(s) de QCM : en prévoir au moins 3 (champ serie, formulations différentes d'une série à l'autre)`);
for (const [n, nb] of seriesQcm) if (nb < 8) warn(`QCM ${n} : seulement ${nb} questions (viser 8 ou plus)`);
const doublonsQcm = [...enoncesQcm.values()].filter((nb) => nb > 1).length;
if (doublonsQcm > 0) warn(`${doublonsQcm} énoncé(s) de QCM identiques : reformuler la question d'une série à l'autre`);

// Exercices de type tableaux : grilles cohérentes, solutions présentes
function verifierEtapes(etapes, ou) {
  if (!Array.isArray(etapes) || etapes.length === 0) return err(`${ou} : tableaux demande au moins une étape (etapes)`);
  etapes.forEach((et, n) => {
    const eo = `${ou}.etapes[${n}]`;
    cles(et ?? {}, ['consigne', 'tableaux', 'champs', 'explication'], eo);
    if (!chaine(et?.consigne)) err(`${eo} : consigne vide`);
    if (!(et?.tableaux?.length > 0) && !(et?.champs?.length > 0)) err(`${eo} : au moins un tableau ou un champ`);
    (et?.tableaux ?? []).forEach((g, k) => {
      const go = `${eo}.tableaux[${k}]`;
      cles(g ?? {}, ['titre', 'lignes', 'colonnes', 'attendu', 'fixes', 'tolerance'], go);
      if (!Array.isArray(g?.lignes) || !Array.isArray(g?.colonnes) || !Array.isArray(g?.attendu)) return err(`${go} : lignes, colonnes et attendu requis`);
      if (g.attendu.length !== g.lignes.length) err(`${go} : attendu a ${g.attendu.length} lignes pour ${g.lignes.length} en-têtes`);
      g.attendu.forEach((l, i) => {
        if (!Array.isArray(l) || l.length !== g.colonnes.length) err(`${go} : la ligne ${i} d'attendu doit avoir ${g.colonnes.length} cases`);
        else l.forEach((v, j) => { if (v !== null && !chaine(v)) err(`${go} : attendu[${i}][${j}] doit être un texte non vide ou null`); });
      });
      if (g.tolerance !== undefined && !(typeof g.tolerance === 'number' && g.tolerance >= 0)) err(`${go} : tolerance doit être un nombre positif ou nul`);
      if (g.fixes !== undefined) {
        if (!Array.isArray(g.fixes) || g.fixes.length !== g.lignes.length || g.fixes.some((l) => !Array.isArray(l) || l.length !== g.colonnes.length)) err(`${go} : fixes doit avoir la même forme que attendu`);
        else g.fixes.forEach((l, i) => l.forEach((f, j) => { if (f && g.attendu[i]?.[j] === null) err(`${go} : fixes[${i}][${j}] vrai sur une case grisée`); }));
      }
    });
    (et?.champs ?? []).forEach((c, k) => {
      const co = `${eo}.champs[${k}]`;
      cles(c ?? {}, ['etiquette', 'reponses', 'tolerance'], co);
      if (!chaine(c?.etiquette)) err(`${co} : etiquette vide`);
      if (!Array.isArray(c?.reponses) || c.reponses.length === 0 || !c.reponses.every(chaine)) err(`${co} : reponses (liste non vide) requis`);
    });
  });
}

// Exercices
(p?.exercices ?? []).forEach((e, i) => {
  const ou = `exercices[${i}]`;
  cles(e, CLES.exercice, ou);
  verifierCommun(e, ou);
  if (!EXO_TYPES.includes(e.type)) err(`${ou} : type invalide « ${e.type} »`);
  for (const k of ['titre', 'enonce', 'correction']) if (!chaine(e[k])) err(`${ou} : ${k} vide`);
  if (![1, 2, 3].includes(e.difficulte)) err(`${ou} : difficulte doit valoir 1, 2 ou 3`);
  if (e.section !== undefined && !chaine(e.section)) err(`${ou} : section doit être un texte non vide`);
  if (e.type === 'parsons' && (!Array.isArray(e.lignes) || e.lignes.length < 2)) err(`${ou} : parsons demande au moins 2 lignes`);
  if (e.type !== 'parsons' && ('lignes' in e || 'distracteurs' in e)) err(`${ou} : lignes et distracteurs réservés au type parsons`);
  if (e.type === 'tableaux') verifierEtapes(e.etapes, ou);
  else if ('etapes' in e) err(`${ou} : etapes réservé au type tableaux`);
  if ('generateur' in e) {
    if (e.type !== 'tableaux') err(`${ou} : generateur réservé au type tableaux`);
    else if (typeof e.generateur?.type !== 'string' || !GENERATEURS.includes(e.generateur.type)) {
      err(`${ou} : generateur.type inconnu « ${e.generateur?.type} » (attendu : ${GENERATEURS.join(', ')})`);
    }
  }
});

// Points à vérifier
(p?.pointsAVerifier ?? []).forEach((v, i) => {
  if (!chaine(v?.texte)) err(`pointsAVerifier[${i}] : texte vide`);
});

// Avertissements de qualité
const nbCartes = (p?.cartes ?? []).length;
if (nbCartes > 0 && nbVrai + nbFaux > 4) {
  const part = nbVrai / (nbVrai + nbFaux);
  if (part > 0.65 || part < 0.35) warn(`vrai/faux déséquilibré : ${nbVrai} vrais pour ${nbFaux} faux (viser 40 à 60 % de vrais, sinon la réponse se devine)`);
}
// QCM : la bonne réponse ne doit pas se deviner à sa longueur (seulement les questions à une seule bonne réponse)
{
  let nb = 0;
  let plusLongue = 0;
  for (const q of p?.qcm ?? []) {
    const o = Array.isArray(q?.options) ? q.options : [];
    if (o.filter((x) => x?.correcte === true).length !== 1) continue;
    const longueurs = o.map((x) => String(x?.texte ?? '').length);
    nb++;
    if (longueurs[o.findIndex((x) => x?.correcte === true)] >= Math.max(...longueurs)) plusLongue++;
  }
  if (nb >= 8 && plusLongue / nb > 0.4) {
    warn(`QCM : la bonne réponse est la plus longue dans ${plusLongue} questions sur ${nb} (${Math.round((100 * plusLongue) / nb)} %, viser 40 % au plus) : rallonger des distracteurs ou raccourcir la bonne réponse`);
  }
}
if (nbCartes === 0 && (p?.qcm ?? []).length === 0 && (p?.exercices ?? []).length === 0) warn('paquet sans carte, sans QCM et sans exercice');
if (sansLieu > 0) warn(`${sansLieu} éléments sans source.lieu (page ou slide à indiquer)`);
const aVerifier = [...(p?.cartes ?? []), ...(p?.qcm ?? []), ...(p?.exercices ?? [])].filter((x) => x?.aVerifier).length;

for (const m of avertissements) console.warn(`avertissement : ${m}`);
for (const m of erreurs) console.error(`erreur : ${m}`);
console.log(
  `${erreurs.length === 0 ? 'OK' : 'ÉCHEC'} : ${nbCartes} cartes (${nbVrai} vrai, ${nbFaux} faux), ` +
    `${(p?.qcm ?? []).length} QCM en ${seriesQcm.size} série(s), ${(p?.exercices ?? []).length} exercices, ${aVerifier} éléments à vérifier, ` +
    `${(p?.pointsAVerifier ?? []).length} points à vérifier avec l'enseignant`
);
process.exit(erreurs.length === 0 ? 0 : 1);
