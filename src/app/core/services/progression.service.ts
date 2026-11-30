import { Injectable, inject } from '@angular/core';
import { openDB, IDBPDatabase } from 'idb';
import { Card } from 'ts-fsrs';
import { CarteFsrsJson, deserialiser, planifier, serialiser } from '../engine/planification';
import { ResultatQcm } from '../engine/qcm';
import { AuthService } from './auth.service';

export interface LigneCarte {
  /** `${coursId}/${carteId}` */
  cle: string;
  coursId: string;
  carteId: string;
  carte: CarteFsrsJson;
}

/** Dernier résultat d'une question de QCM ou d'un exercice. */
export interface LigneResultat {
  /** `${coursId}/${elementId}` */
  cle: string;
  coursId: string;
  elementId: string;
  juste: boolean;
  date: string;
}

export type StoreResultat = 'qcm' | 'exercices';
export type StatutExercice = 'reussi' | 'a_revoir';

/** Écritures locales, relayées à la synchronisation. */
export type EvenementProgression =
  | { type: 'carte'; ligne: LigneCarte }
  | { type: 'resultat'; store: StoreResultat; ligne: LigneResultat }
  | { type: 'reinitialisation'; coursId: string };

/**
 * Progression de l'élève, stockée dans IndexedDB sur l'appareil (fonctionne hors ligne).
 * Une base par compte : deux personnes sur le même appareil ne mélangent pas leur progression.
 * La synchronisation avec Firestore passe par `ecouter` (écritures) et `tout` / `importer`.
 */
@Injectable({ providedIn: 'root' })
export class ProgressionService {
  private readonly auth = inject(AuthService);
  private readonly bases = new Map<string, Promise<IDBPDatabase>>();
  private readonly auditeurs = new Set<(e: EvenementProgression) => void>();

  /** S'abonne aux écritures locales. Renvoie la fonction de désabonnement. */
  ecouter(fn: (e: EvenementProgression) => void): () => void {
    this.auditeurs.add(fn);
    return () => this.auditeurs.delete(fn);
  }

  private emettre(e: EvenementProgression): void {
    for (const fn of this.auditeurs) fn(e);
  }

  private ouvrir(): Promise<IDBPDatabase> {
    const uid = this.auth.uid();
    const nom = uid ? `revisio-${uid}` : 'revisio';
    let base = this.bases.get(nom);
    if (!base) {
      base = openDB(nom, 2, {
        upgrade(db, ancienneVersion) {
          if (ancienneVersion < 1) {
            db.createObjectStore('cartes', { keyPath: 'cle' }).createIndex('coursId', 'coursId');
          }
          if (ancienneVersion < 2) {
            db.createObjectStore('qcm', { keyPath: 'cle' }).createIndex('coursId', 'coursId');
            db.createObjectStore('exercices', { keyPath: 'cle' }).createIndex('coursId', 'coursId');
          }
        },
      });
      this.bases.set(nom, base);
    }
    return base;
  }

  /** États FSRS de toutes les cartes déjà vues d'un cours, par identifiant de carte. */
  async etats(coursId: string): Promise<Map<string, Card>> {
    const db = await this.ouvrir();
    const lignes: LigneCarte[] = await db.getAllFromIndex('cartes', 'coursId', coursId);
    return new Map(lignes.map((l) => [l.carteId, deserialiser(l.carte)]));
  }

  /** Enregistre une réponse (juste ou fausse) et renvoie le nouvel état FSRS de la carte. */
  async noter(coursId: string, carteId: string, juste: boolean, maintenant = new Date()): Promise<Card> {
    const db = await this.ouvrir();
    const cle = `${coursId}/${carteId}`;
    const existante: LigneCarte | undefined = await db.get('cartes', cle);
    const nouvelle = planifier(existante ? deserialiser(existante.carte) : undefined, juste, maintenant);
    const ligne: LigneCarte = { cle, coursId, carteId, carte: serialiser(nouvelle) };
    await db.put('cartes', ligne);
    this.emettre({ type: 'carte', ligne });
    return nouvelle;
  }

  /** Dernier résultat de chaque question de QCM d'un cours. */
  async resultatsQcm(coursId: string): Promise<Map<string, ResultatQcm>> {
    return this.resultats('qcm', coursId);
  }

  async noterQcm(coursId: string, qcmId: string, juste: boolean, maintenant = new Date()): Promise<void> {
    await this.ecrireResultat('qcm', coursId, qcmId, juste, maintenant);
  }

  /** Statut de chaque exercice déjà auto-évalué. */
  async statutsExercices(coursId: string): Promise<Map<string, StatutExercice>> {
    const r = await this.resultats('exercices', coursId);
    return new Map([...r].map(([id, v]) => [id, v.juste ? 'reussi' : 'a_revoir'] as const));
  }

  async noterExercice(coursId: string, exerciceId: string, reussi: boolean, maintenant = new Date()): Promise<void> {
    await this.ecrireResultat('exercices', coursId, exerciceId, reussi, maintenant);
  }

  async reinitialiser(coursId: string): Promise<void> {
    const db = await this.ouvrir();
    for (const nom of ['cartes', 'qcm', 'exercices'] as const) {
      const cles = await db.getAllKeysFromIndex(nom, 'coursId', coursId);
      const tx = db.transaction(nom, 'readwrite');
      await Promise.all([...cles.map((k) => tx.store.delete(k)), tx.done]);
    }
    this.emettre({ type: 'reinitialisation', coursId });
  }

  /** Toute la progression de l'appareil (pour la synchronisation). */
  async tout(): Promise<{ cartes: LigneCarte[]; resultats: { store: StoreResultat; ligne: LigneResultat }[] }> {
    const db = await this.ouvrir();
    const cartes: LigneCarte[] = await db.getAll('cartes');
    const resultats: { store: StoreResultat; ligne: LigneResultat }[] = [];
    for (const store of ['qcm', 'exercices'] as const) {
      const lignes: LigneResultat[] = await db.getAll(store);
      resultats.push(...lignes.map((ligne) => ({ store, ligne })));
    }
    return { cartes, resultats };
  }

  /** Écrit des lignes venues de Firestore, sans les renvoyer à la synchronisation. */
  async importer(cartes: LigneCarte[], resultats: { store: StoreResultat; ligne: LigneResultat }[]): Promise<void> {
    const db = await this.ouvrir();
    const tx = db.transaction(['cartes', 'qcm', 'exercices'], 'readwrite');
    for (const c of cartes) tx.objectStore('cartes').put(c);
    for (const r of resultats) tx.objectStore(r.store).put(r.ligne);
    await tx.done;
  }

  private async resultats(store: StoreResultat, coursId: string): Promise<Map<string, ResultatQcm>> {
    const db = await this.ouvrir();
    const lignes: LigneResultat[] = await db.getAllFromIndex(store, 'coursId', coursId);
    return new Map(lignes.map((l) => [l.elementId, { juste: l.juste, date: l.date }]));
  }

  private async ecrireResultat(
    store: StoreResultat,
    coursId: string,
    elementId: string,
    juste: boolean,
    maintenant: Date,
  ): Promise<void> {
    const db = await this.ouvrir();
    const ligne: LigneResultat = { cle: `${coursId}/${elementId}`, coursId, elementId, juste, date: maintenant.toISOString() };
    await db.put(store, ligne);
    this.emettre({ type: 'resultat', store, ligne });
  }
}
