import { Injectable, isDevMode } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

/**
 * Configuration web du projet Firebase « revisio-6da4f ». Ces valeurs ne sont pas secrètes :
 * elles identifient le projet et finissent dans le code envoyé au navigateur. Ce qui protège
 * les données, ce sont les règles Firestore (`firestore.rules`) et la liste blanche.
 */
const CONFIG = {
  apiKey: 'AIzaSyDO-72hubBHS8DxLy640CYaZoTSiqDxB5E',
  authDomain: 'revisio-6da4f.firebaseapp.com',
  projectId: 'revisio-6da4f',
  storageBucket: 'revisio-6da4f.firebasestorage.app',
  messagingSenderId: '630015439269',
  appId: '1:630015439269:web:62be2d99c57cf81c2cb84c',
};

/** Clé du stockage local qui active Firebase pendant le développement (`ng serve`). */
export const CLE_FIREBASE_EN_DEV = 'revisio.firebase';

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  /**
   * En production, toujours actif. En développement, désactivé par défaut : l'app lit alors
   * les cours dans `public/content/` et ne demande aucune connexion. Pour tester Firebase en
   * local : `localStorage.setItem('revisio.firebase', '1')` puis recharger.
   */
  readonly actif = !isDevMode() || localStorage.getItem(CLE_FIREBASE_EN_DEV) === '1';

  private appInstance?: FirebaseApp;
  private authInstance?: Auth;
  private dbInstance?: Firestore;

  private get app(): FirebaseApp {
    if (!this.appInstance) {
      // Sur Firebase Hosting, le service de connexion est servi par le même domaine que l'app :
      // indispensable pour que la redirection de connexion marche sur Safari et en PWA iPhone.
      const h = location.hostname;
      const surHebergement = h.endsWith('.web.app') || h.endsWith('.firebaseapp.com');
      this.appInstance = initializeApp({ ...CONFIG, authDomain: surHebergement ? location.host : CONFIG.authDomain });
    }
    return this.appInstance;
  }

  get auth(): Auth {
    return (this.authInstance ??= getAuth(this.app));
  }

  /** Firestore avec cache persistant : lecture hors ligne et écritures mises en file d'attente. */
  get db(): Firestore {
    return (this.dbInstance ??= initializeFirestore(this.app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    }));
  }
}
