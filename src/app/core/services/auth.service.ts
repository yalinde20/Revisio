import { Injectable, computed, inject, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { clearIndexedDbPersistence, collection, getDocsFromServer, limit, query, terminate } from 'firebase/firestore';
import { FirebaseService } from './firebase.service';

/**
 * - inconnu : pas encore déterminé
 * - anonyme : personne n'est connecté
 * - refuse : connecté, mais l'e-mail n'est pas dans la liste blanche (`autorises`)
 * - autorise : connecté et autorisé (ou mode local de développement)
 */
export type Acces = 'inconnu' | 'anonyme' | 'refuse' | 'autorise';

const cleAutorise = (uid: string) => `revisio.autorise.${uid}`;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly fb = inject(FirebaseService);

  readonly utilisateur = signal<User | null>(null);
  readonly acces = signal<Acces>('inconnu');
  readonly erreur = signal('');
  readonly uid = computed(() => this.utilisateur()?.uid ?? null);

  private demarrage?: Promise<void>;

  /** Se résout quand l'état de connexion et l'autorisation sont connus. */
  pret(): Promise<void> {
    this.demarrage ??= this.demarrer();
    return this.demarrage;
  }

  private demarrer(): Promise<void> {
    if (!this.fb.actif) {
      this.acces.set('autorise');
      return Promise.resolve();
    }
    // Résultat d'une connexion par redirection (PWA, Safari) : on ne garde que l'erreur éventuelle
    getRedirectResult(this.fb.auth).catch(() => this.erreur.set('La connexion a échoué. Réessaie.'));
    return new Promise<void>((resolve) => {
      let premiere = true;
      onAuthStateChanged(this.fb.auth, async (u) => {
        this.utilisateur.set(u);
        this.acces.set(u ? await this.verifierAcces(u.uid) : 'anonyme');
        if (premiere) {
          premiere = false;
          resolve();
        }
      });
    });
  }

  /**
   * Teste une lecture du catalogue : les règles Firestore ne l'autorisent qu'aux e-mails de la
   * liste blanche. Hors ligne, on se fie au dernier résultat connu pour CE compte sur cet appareil.
   * La réponse doit venir du serveur : le cache Firestore est partagé par tous les comptes du
   * navigateur et ne prouve rien (audit RT-05).
   */
  private async verifierAcces(uid: string): Promise<Acces> {
    try {
      await getDocsFromServer(query(collection(this.fb.db, 'catalogue'), limit(1)));
      localStorage.setItem(cleAutorise(uid), '1');
      return 'autorise';
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'permission-denied') {
        localStorage.removeItem(cleAutorise(uid));
        return 'refuse';
      }
      return localStorage.getItem(cleAutorise(uid)) === '1' ? 'autorise' : 'refuse';
    }
  }

  async connecter(): Promise<void> {
    this.erreur.set('');
    const fournisseur = new GoogleAuthProvider();
    fournisseur.setCustomParameters({ prompt: 'select_account' });
    // PWA installée (iPhone) : les fenêtres surgissantes sont bloquées, on redirige
    const installee = window.matchMedia('(display-mode: standalone)').matches;
    try {
      if (installee) await signInWithRedirect(this.fb.auth, fournisseur);
      else await signInWithPopup(this.fb.auth, fournisseur);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        this.erreur.set('La connexion a échoué. Réessaie.');
      }
    }
  }

  /**
   * Déconnecte, puis vide le cache Firestore (cours mis en cache) et recharge l'app : sur un poste
   * partagé, le compte suivant ne retrouve pas le contenu du précédent (audit RT-05).
   * La progression locale (IndexedDB, une base par compte) est conservée pour la prochaine connexion.
   */
  async deconnecter(): Promise<void> {
    if (!this.fb.actif) return;
    const db = this.fb.db;
    await signOut(this.fb.auth);
    try {
      await terminate(db);
      await clearIndexedDbPersistence(db);
    } catch {
      // Cache utilisé par un autre onglet : la déconnexion reste effective, seul le vidage est reporté
    }
    location.assign('/connexion');
  }
}
