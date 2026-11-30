#!/usr/bin/env node
// Gère la liste blanche (collection autorises, un document par e-mail en minuscules).
// Usage : npm run autoriser -- eleve@gmail.com        ajoute
//         npm run autoriser -- --retirer eleve@gmail.com
//         npm run autoriser -- --liste
import { ouvrirFirestore } from './admin.mjs';

const args = process.argv.slice(2);
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

if (args.length === 0) {
  console.error('Usage : npm run autoriser -- email   |   --retirer email   |   --liste');
  process.exit(2);
}

const db = ouvrirFirestore();

if (args[0] === '--liste') {
  const docs = await db.collection('autorises').get();
  console.log(docs.empty ? 'Liste vide.' : docs.docs.map((d) => d.id).sort().join('\n'));
  process.exit(0);
}

const retirer = args[0] === '--retirer';
const email = (retirer ? args[1] : args[0])?.trim().toLowerCase();
if (!email || !EMAIL.test(email)) {
  console.error('Adresse e-mail invalide.');
  process.exit(2);
}
if (retirer) {
  await db.doc(`autorises/${email}`).delete();
  console.log(`Retiré : ${email}`);
} else {
  await db.doc(`autorises/${email}`).set({ ajouteLe: new Date().toISOString() });
  console.log(`Autorisé : ${email}`);
}
