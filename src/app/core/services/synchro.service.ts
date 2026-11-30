import { Injectable, effect, inject } from '@angular/core';
import { collection, deleteDoc, doc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { fusionner, horodatage } from '../engine/synchro';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';
import { EvenementProgression, LigneCarte, LigneResultat, ProgressionService, StoreResultat } from './progression.service';

/** Identifiant de document Firestore : pas de « / » autorisé. */
const idDoc = (cle: string) => cle.replace('/', '__');

interface ResultatDistant extends LigneResultat {
  type: StoreResultat;
}

/**
 * Synchronise la progression de l'appareil (IndexedDB) avec Firestore, par compte :
 * `utilisateurs/{uid}/cartes` et `utilisateurs/{uid}/resultats`.
 * - À la connexion et au retour du réseau : fusion (la version la plus récente gagne).
 * - À chaque réponse : écriture dans Firestore, mise en file d'attente hors ligne par le cache
 *   persistant de Firestore.
 */
@Injectable({ providedIn: 'root' })
export class SynchroService {
  private readonly fb = inject(FirebaseService);
  private readonly auth = inject(AuthService);
  private readonly progression = inject(ProgressionService);
  private enCours?: Promise<void>;

  constructor() {
    if (!this.fb.actif) return;
    this.progression.ecouter((e) => void this.pousser(e));
    window.addEventListener('online', () => void this.synchroniser());
    effect(() => {
      if (this.auth.acces() === 'autorise' && this.auth.uid()) void this.synchroniser();
    });
  }

  /** Fusionne la progression locale et distante. Appels simultanés regroupés. */
  synchroniser(): Promise<void> {
    this.enCours ??= this.fusionnerTout()
      .catch((e) => console.warn('Synchronisation impossible pour le moment', e))
      .finally(() => (this.enCours = undefined));
    return this.enCours;
  }

  private chemin(sous: 'cartes' | 'resultats'): ReturnType<typeof collection> {
    return collection(this.fb.db, 'utilisateurs', this.auth.uid()!, sous);
  }

  private async fusionnerTout(): Promise<void> {
    if (!this.auth.uid()) return;
    const local = await this.progression.tout();

    const cartesDistantes = (await getDocs(this.chemin('cartes'))).docs.map((d) => {
      const { coursId, carteId, carte } = d.data() as Omit<LigneCarte, 'cle'>;
      return { cle: `${coursId}/${carteId}`, coursId, carteId, carte } satisfies LigneCarte;
    });
    const fusionCartes = fusionner(local.cartes, cartesDistantes, (l) => horodatage(l.carte.last_review));

    const resultatsDistants = (await getDocs(this.chemin('resultats'))).docs.map((d) => {
      const { type, coursId, elementId, juste, date } = d.data() as ResultatDistant;
      return { store: type, ligne: { cle: `${coursId}/${elementId}`, coursId, elementId, juste, date } };
    });
    const cle = (r: { store: StoreResultat; ligne: LigneResultat }) => `${r.store}:${r.ligne.cle}`;
    const fusionResultats = fusionner(
      local.resultats.map((r) => ({ ...r, cle: cle(r) })),
      resultatsDistants.map((r) => ({ ...r, cle: cle(r) })),
      (r) => horodatage(r.ligne.date),
    );

    await this.progression.importer(
      fusionCartes.versLocal,
      fusionResultats.versLocal.map(({ store, ligne }) => ({ store, ligne })),
    );

    // Écritures par lots de 400 (limite Firestore : 500 opérations)
    const ecritures: { ref: ReturnType<typeof doc>; data: Record<string, unknown> }[] = [
      ...fusionCartes.versDistant.map((l) => ({
        ref: doc(this.chemin('cartes'), idDoc(l.cle)),
        data: this.donneesCarte(l),
      })),
      ...fusionResultats.versDistant.map((r) => ({
        ref: doc(this.chemin('resultats'), idDoc(`${r.store}__${r.ligne.cle}`)),
        data: this.donneesResultat(r.store, r.ligne),
      })),
    ];
    for (let i = 0; i < ecritures.length; i += 400) {
      const lot = writeBatch(this.fb.db);
      for (const { ref, data } of ecritures.slice(i, i + 400)) lot.set(ref, data);
      await lot.commit();
    }
  }

  private donneesCarte(l: LigneCarte): Record<string, unknown> {
    return { coursId: l.coursId, carteId: l.carteId, carte: l.carte };
  }

  private donneesResultat(type: StoreResultat, l: LigneResultat): Record<string, unknown> {
    return { type, coursId: l.coursId, elementId: l.elementId, juste: l.juste, date: l.date };
  }

  private async pousser(e: EvenementProgression): Promise<void> {
    if (!this.auth.uid()) return;
    try {
      if (e.type === 'carte') {
        await setDoc(doc(this.chemin('cartes'), idDoc(e.ligne.cle)), this.donneesCarte(e.ligne));
      } else if (e.type === 'resultat') {
        await setDoc(doc(this.chemin('resultats'), idDoc(`${e.store}__${e.ligne.cle}`)), this.donneesResultat(e.store, e.ligne));
      } else {
        await this.effacerCours(e.coursId);
      }
    } catch (err) {
      console.warn("Écriture distante impossible, elle sera refaite à la prochaine synchronisation", err);
    }
  }

  private async effacerCours(coursId: string): Promise<void> {
    for (const sous of ['cartes', 'resultats'] as const) {
      const lignes = await getDocs(query(this.chemin(sous), where('coursId', '==', coursId)));
      await Promise.all(lignes.docs.map((d) => deleteDoc(d.ref)));
    }
  }
}
