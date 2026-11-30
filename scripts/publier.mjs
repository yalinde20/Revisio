#!/usr/bin/env node
// Publie un paquet de cours dans Firestore : cours/{id} (contenu) et catalogue/{id} (fiche du cours).
// Usage : npm run publier -- chemin/vers/paquet.json
//         npm run publier -- --retirer <id-du-cours>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ouvrirFirestore } from './admin.mjs';

const MAX_OCTETS = 900_000; // Firestore limite un document à 1 Mio

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage : npm run publier -- paquet.json   |   npm run publier -- --retirer <id>');
  process.exit(2);
}

if (args[0] === '--retirer') {
  const id = args[1];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id ?? '')) {
    console.error('Identifiant de cours invalide.');
    process.exit(2);
  }
  const db = ouvrirFirestore();
  await Promise.all([db.doc(`cours/${id}`).delete(), db.doc(`catalogue/${id}`).delete()]);
  console.log(`Cours « ${id} » retiré (la progression des élèves est conservée).`);
  process.exit(0);
}

const fichier = args[0];
// Contrôle du paquet d'abord : on ne publie jamais un paquet invalide
try {
  execFileSync('node', ['scripts/valider-paquet.mjs', fichier], { stdio: 'inherit' });
} catch {
  console.error('Paquet invalide : rien n\'a été publié.');
  process.exit(1);
}

const paquet = JSON.parse(readFileSync(fichier, 'utf8'));
const taille = Buffer.byteLength(JSON.stringify(paquet));
if (taille > MAX_OCTETS) {
  console.error(`Paquet trop gros (${taille} octets, maximum ${MAX_OCTETS}). Il faut le découper en plusieurs cours.`);
  process.exit(1);
}

const catalogue = {
  id: paquet.id,
  matiere: paquet.matiere,
  titre: paquet.titre,
  genereLe: paquet.genereLe,
  nbCartes: paquet.cartes.length,
  nbQcm: paquet.qcm.length,
  nbExercices: paquet.exercices.length,
};

const db = ouvrirFirestore();
const lot = db.batch();
lot.set(db.doc(`cours/${paquet.id}`), paquet);
lot.set(db.doc(`catalogue/${paquet.id}`), catalogue);
await lot.commit();
console.log(`Publié : « ${paquet.titre} » (${paquet.id}), ${Math.round(taille / 1024)} Kio.`);
