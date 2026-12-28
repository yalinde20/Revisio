// Tests des règles Firestore sur l'émulateur : npm run test:rules
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';

let env;
const EMAIL = 'eleve@example.com';

const carte = (surcharge = {}) => ({
  coursId: 'nosql-mongodb',
  carteId: 'carte-1',
  carte: { due: '2026-12-01T10:00:00.000Z', stability: 2.5, difficulty: 5.1, elapsed_days: 0, scheduled_days: 1, learning_steps: 0, reps: 1, lapses: 0, state: 2, last_review: '2026-11-30T10:00:00.000Z' },
  ...surcharge,
});
const resultat = (surcharge = {}) => ({ type: 'qcm', coursId: 'nosql-mongodb', elementId: 'q1', juste: true, date: '2026-11-30T10:00:00.000Z', ...surcharge });

// Compte vérifié dont l'e-mail est dans la liste blanche
const autorise = (uid = 'u1', email = EMAIL) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'revisio-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'autorises', EMAIL), { ajoutLe: '2026-11-30' });
    await setDoc(doc(db, 'catalogue', 'nosql-mongodb'), { id: 'nosql-mongodb', titre: 'NoSQL' });
    await setDoc(doc(db, 'cours', 'nosql-mongodb'), { id: 'nosql-mongodb' });
  });
});

describe('accès au contenu', () => {
  it('refuse un visiteur non connecté', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'catalogue', 'nosql-mongodb')));
    await assertFails(getDoc(doc(db, 'cours', 'nosql-mongodb')));
  });
  it("refuse un compte connecté dont l'e-mail n'est pas dans la liste blanche", async () => {
    const db = autorise('u2', 'inconnu@example.com');
    await assertFails(getDoc(doc(db, 'catalogue', 'nosql-mongodb')));
    await assertFails(getDoc(doc(db, 'cours', 'nosql-mongodb')));
  });
  it("refuse un e-mail autorisé mais non vérifié", async () => {
    const db = env.authenticatedContext('u1', { email: EMAIL, email_verified: false }).firestore();
    await assertFails(getDoc(doc(db, 'cours', 'nosql-mongodb')));
  });
  it('accepte un compte autorisé, même si Google renvoie des majuscules', async () => {
    await assertSucceeds(getDoc(doc(autorise(), 'catalogue', 'nosql-mongodb')));
    await assertSucceeds(getDoc(doc(autorise('u3', 'Eleve@Example.com'), 'cours', 'nosql-mongodb')));
  });
  it('interdit à un compte autorisé de modifier le contenu', async () => {
    const db = autorise();
    await assertFails(setDoc(doc(db, 'cours', 'nosql-mongodb'), { id: 'piratage' }));
    await assertFails(setDoc(doc(db, 'catalogue', 'autre'), { id: 'autre' }));
    await assertFails(deleteDoc(doc(db, 'cours', 'nosql-mongodb')));
  });
  it('interdit de lire ou de modifier la liste blanche', async () => {
    const db = autorise();
    await assertFails(getDoc(doc(db, 'autorises', EMAIL)));
    await assertFails(setDoc(doc(db, 'autorises', 'moi@example.com'), { ajoutLe: 'x' }));
  });
  it('refuse toute collection inconnue', async () => {
    await assertFails(setDoc(doc(autorise(), 'divers', 'x'), { a: 1 }));
  });
});

describe('progression : cartes', () => {
  it('permet à un compte autorisé de lire et écrire ses propres cartes', async () => {
    const db = autorise();
    await assertSucceeds(setDoc(doc(db, 'utilisateurs', 'u1', 'cartes', 'c1'), carte()));
    await assertSucceeds(getDoc(doc(db, 'utilisateurs', 'u1', 'cartes', 'c1')));
    await assertSucceeds(deleteDoc(doc(db, 'utilisateurs', 'u1', 'cartes', 'c1')));
  });
  it("interdit de lire ou d'écrire la progression d'un autre utilisateur", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'utilisateurs', 'u2', 'cartes', 'c1'), carte()));
    const db = autorise('u1');
    await assertFails(getDoc(doc(db, 'utilisateurs', 'u2', 'cartes', 'c1')));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u2', 'cartes', 'c1'), carte()));
    await assertFails(deleteDoc(doc(db, 'utilisateurs', 'u2', 'cartes', 'c1')));
  });
  it("interdit la progression à un compte qui n'est plus (ou pas) autorisé", async () => {
    const db = autorise('u9', 'inconnu@example.com');
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u9', 'cartes', 'c1'), carte()));
  });
  it('refuse les documents mal formés', async () => {
    const db = autorise();
    const ref = doc(db, 'utilisateurs', 'u1', 'cartes', 'c1');
    await assertFails(setDoc(ref, { ...carte(), pirate: 'x'.repeat(10) }));
    await assertFails(setDoc(ref, carte({ carte: { ...carte().carte, state: 9 } })));
    await assertFails(setDoc(ref, carte({ carte: { ...carte().carte, reps: 'beaucoup' } })));
    await assertFails(setDoc(ref, carte({ carte: { ...carte().carte, extra: 1 } })));
    await assertFails(setDoc(ref, carte({ coursId: 'x'.repeat(5000) })));
    await assertFails(setDoc(ref, carte({ carte: 'pas une carte' })));
    await assertFails(setDoc(ref, { coursId: 'a', carteId: 'b' }));
  });
});

describe('progression : résultats', () => {
  it('accepte un résultat valide du propriétaire', async () => {
    await assertSucceeds(setDoc(doc(autorise(), 'utilisateurs', 'u1', 'resultats', 'r1'), resultat()));
    await assertSucceeds(setDoc(doc(autorise(), 'utilisateurs', 'u1', 'resultats', 'r2'), resultat({ type: 'exercices' })));
  });
  it("refuse celui d'un autre utilisateur et les formes invalides", async () => {
    const db = autorise();
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u2', 'resultats', 'r1'), resultat()));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u1', 'resultats', 'r1'), resultat({ type: 'cartes' })));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u1', 'resultats', 'r1'), resultat({ juste: 'oui' })));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u1', 'resultats', 'r1'), { ...resultat(), extra: 1 }));
  });
});

describe("réglages d'affichage", () => {
  const reglages = (surcharge = {}) => ({ etudes: ['bts-me'], masques: ['nosql-mongodb'], majLe: '2026-12-28T10:00:00.000Z', ...surcharge });
  it('permet au propriétaire de lire et écrire ses réglages, listes vides comprises', async () => {
    const ref = doc(autorise(), 'utilisateurs', 'u1', 'reglages', 'affichage');
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, reglages()));
    await assertSucceeds(setDoc(ref, reglages({ masques: [] })));
    await assertSucceeds(getDoc(ref));
  });
  it("refuse ceux d'un autre, un compte non autorisé et un autre document", async () => {
    const db = autorise();
    await assertFails(getDoc(doc(db, 'utilisateurs', 'u2', 'reglages', 'affichage')));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u2', 'reglages', 'affichage'), reglages()));
    await assertFails(setDoc(doc(db, 'utilisateurs', 'u1', 'reglages', 'autre'), reglages()));
    await assertFails(setDoc(doc(autorise('u9', 'inconnu@example.com'), 'utilisateurs', 'u9', 'reglages', 'affichage'), reglages()));
  });
  it('refuse les documents mal formés ou trop gros', async () => {
    const ref = doc(autorise(), 'utilisateurs', 'u1', 'reglages', 'affichage');
    await assertFails(setDoc(ref, reglages({ extra: 1 })));
    await assertFails(setDoc(ref, reglages({ etudes: 'bts-me' })));
    await assertFails(setDoc(ref, reglages({ masques: Array(501).fill('a') })));
    await assertFails(setDoc(ref, reglages({ etudes: ['x'.repeat(5000)] })));
    await assertFails(setDoc(ref, { etudes: [], masques: [] }));
  });
});
