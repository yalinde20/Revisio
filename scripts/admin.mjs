// Accès administrateur à Firestore pour les scripts (publier, autoriser). Ignore les règles Firestore.
// La clé du compte de service reste HORS des dépôts : ~/.revisio/serviceAccount.json
// (ou le chemin donné par la variable REVISIO_CLE). Son contenu n'est jamais affiché.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

export function ouvrirFirestore() {
  const chemin = process.env.REVISIO_CLE ?? join(homedir(), '.revisio', 'serviceAccount.json');
  if (!existsSync(chemin)) {
    console.error(`Clé introuvable : ${chemin}\nTélécharge-la depuis la console Firebase (Comptes de service) et range-la à cet endroit.`);
    process.exit(2);
  }
  const cle = JSON.parse(readFileSync(chemin, 'utf8'));
  if (cle.project_id !== 'revisio-6da4f') {
    console.error(`Cette clé est celle du projet « ${cle.project_id} », pas de revisio-6da4f. Abandon.`);
    process.exit(2);
  }
  initializeApp({ credential: cert(cle) });
  return getFirestore();
}
