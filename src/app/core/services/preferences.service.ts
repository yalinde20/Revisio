import { Injectable, computed, inject, signal } from '@angular/core';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import { Preferences, lirePreferences } from '../engine/organisation';
import { horodatage } from '../engine/synchro';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';

/** Au-delà, on affiche l'app sans attendre la réponse du serveur. */
const DELAI_MS = 5000;

/**
 * Études suivies et cours masqués. Gardés sur l'appareil (localStorage, une clé par compte) et
 * synchronisés dans `utilisateurs/{uid}/reglages/affichage` : la version la plus récente gagne.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly fb = inject(FirebaseService);
  private readonly auth = inject(AuthService);

  /** `null` : jamais choisies, ou pas encore connues sur cet appareil. */
  readonly preferences = signal<Preferences | null>(null);
  /** Vrai seulement si l'on est sûr que l'élève n'a rien choisi (le serveur a répondu). */
  readonly aChoisir = signal(false);
  readonly etudes = computed(() => this.preferences()?.etudes ?? []);
  readonly masques = computed(() => new Set(this.preferences()?.masques ?? []));

  private charge?: { cle: string; promesse: Promise<void> };

  private get cle(): string {
    return `revisio.preferences.${this.auth.uid() ?? 'local'}`;
  }

  /** Se résout dès que l'affichage est possible : tout de suite si l'appareil connaît déjà les réglages. */
  pret(): Promise<void> {
    const cle = this.cle;
    if (this.charge?.cle !== cle) this.charge = { cle, promesse: this.charger(cle) };
    return this.charge.promesse;
  }

  modifier(changement: Partial<Pick<Preferences, 'etudes' | 'masques'>>): void {
    const p: Preferences = {
      etudes: this.etudes(),
      masques: [...this.masques()],
      ...changement,
      majLe: new Date().toISOString(),
    };
    this.appliquer(this.cle, p);
    void this.envoyer(p);
  }

  private async charger(cle: string): Promise<void> {
    const local = this.lireLocal(cle);
    this.preferences.set(local);
    this.aChoisir.set(false);
    if (!this.fb.actif || !this.auth.uid()) {
      this.aChoisir.set(!local);
      return;
    }
    const synchro = this.synchroniser(cle);
    if (!local) await Promise.race([synchro, new Promise<void>((r) => setTimeout(r, DELAI_MS))]);
  }

  private async synchroniser(cle: string): Promise<void> {
    try {
      const distant = lirePreferences((await getDocFromServer(this.document())).data());
      if (this.cle !== cle) return;
      // Relu après l'attente : l'élève a pu modifier ses réglages entre-temps
      const local = this.preferences();
      if (distant && horodatage(distant.majLe) > horodatage(local?.majLe)) this.appliquer(cle, distant);
      else if (local && horodatage(local.majLe) > horodatage(distant?.majLe)) await this.envoyer(local);
      else if (!local) this.aChoisir.set(true);
    } catch (e) {
      console.warn('Réglages : synchronisation impossible pour le moment', e);
    }
  }

  private document() {
    return doc(this.fb.db, 'utilisateurs', this.auth.uid()!, 'reglages', 'affichage');
  }

  private appliquer(cle: string, p: Preferences): void {
    this.preferences.set(p);
    this.aChoisir.set(false);
    localStorage.setItem(cle, JSON.stringify(p));
  }

  /** Hors ligne, Firestore garde l'écriture en attente jusqu'au retour du réseau. */
  private async envoyer(p: Preferences): Promise<void> {
    if (!this.fb.actif || !this.auth.uid()) return;
    try {
      await setDoc(this.document(), { ...p });
    } catch (e) {
      console.warn('Réglages : envoi impossible, nouvel essai à la prochaine ouverture', e);
    }
  }

  private lireLocal(cle: string): Preferences | null {
    try {
      return lirePreferences(JSON.parse(localStorage.getItem(cle) ?? 'null'));
    } catch {
      return null;
    }
  }
}
