#!/usr/bin/env node
// Publie un paquet de cours dans Firestore : cours/{id} (contenu) et catalogue/{id} (fiche du cours).
// Usage : npm run publier -- chemin/vers/paquet.json
//         npm run publier -- --fiches a/paquet.json b/paquet.json   (catalogue seul : études, groupe, titre)
//         npm run publier -- --retirer <id-du-cours>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ouvrirFirestore } from './admin.mjs';
import { entreeCatalogue } from './entree-catalogue.mjs';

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

// Contrôle du paquet d'abord : on ne publie jamais un paquet invalide
function valider(fichier) {
  try {
    execFileSync('node', ['scripts/valider-paquet.mjs', fichier], { stdio: 'inherit' });
  } catch {
    console.error(`Paquet invalide (${fichier}) : rien n'a été publié.`);
    process.exit(1);
  }
}

// Met à jour seulement les fiches du catalogue, en un seul lot. Le contenu des cours n'est pas touché,
// et un cours absent du catalogue fait échouer tout le lot.
if (args[0] === '--fiches') {
  const fichiers = args.slice(1);
  if (fichiers.length === 0) {
    console.error('Usage : npm run publier -- --fiches a/paquet.json [b/paquet.json ...]');
    process.exit(2);
  }
  fichiers.forEach(valider);
  const db = ouvrirFirestore();
  const lot = db.batch();
  for (const f of fichiers) {
    const entree = entreeCatalogue(JSON.parse(readFileSync(f, 'utf8')));
    lot.update(db.doc(`catalogue/${entree.id}`), entree);
  }
  await lot.commit();
  console.log(`${fichiers.length} fiche(s) du catalogue mises à jour.`);
  process.exit(0);
}

const fichier = args[0];
valider(fichier);

const paquet = JSON.parse(readFileSync(fichier, 'utf8'));
const taille = Buffer.byteLength(JSON.stringify(paquet));
if (taille > MAX_OCTETS) {
  console.error(`Paquet trop gros (${taille} octets, maximum ${MAX_OCTETS}). Il faut le découper en plusieurs cours.`);
  process.exit(1);
}

const db = ouvrirFirestore();
const lot = db.batch();
lot.set(db.doc(`cours/${paquet.id}`), paquet);
lot.set(db.doc(`catalogue/${paquet.id}`), entreeCatalogue(paquet));
await lot.commit();
console.log(`Publié : « ${paquet.titre} » (${paquet.id}), ${Math.round(taille / 1024)} Kio.`);
