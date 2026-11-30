import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { firstValueFrom } from 'rxjs';
import { EntreeCatalogue, Paquet } from '../models/paquet';
import { FirebaseService } from './firebase.service';

const ID_VALIDE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Accès au contenu des cours.
 * - Production : Firestore. `catalogue/{id}` décrit chaque cours, `cours/{id}` contient le paquet.
 *   Les règles réservent la lecture aux e-mails de la liste blanche.
 * - Développement (`ng serve`, sans Firebase) : fichiers de `public/content/`, jamais déployés.
 */
@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FirebaseService);
  private readonly cache = new Map<string, Promise<Paquet>>();

  async catalogue(): Promise<EntreeCatalogue[]> {
    if (!this.fb.actif) return firstValueFrom(this.http.get<EntreeCatalogue[]>('content/index.json'));
    const instantane = await getDocs(collection(this.fb.db, 'catalogue'));
    return instantane.docs
      .map((d) => d.data() as EntreeCatalogue)
      .sort((a, b) => a.matiere.localeCompare(b.matiere, 'fr') || a.titre.localeCompare(b.titre, 'fr'));
  }

  paquet(id: string): Promise<Paquet> {
    // L'identifiant vient de l'URL : on le contraint avant de construire un chemin
    if (!ID_VALIDE.test(id)) return Promise.reject(new Error('Identifiant de cours invalide'));
    let p = this.cache.get(id);
    if (!p) {
      p = this.charger(id);
      p.catch(() => this.cache.delete(id));
      this.cache.set(id, p);
    }
    return p;
  }

  private async charger(id: string): Promise<Paquet> {
    if (!this.fb.actif) return firstValueFrom(this.http.get<Paquet>(`content/${id}.json`));
    const d = await getDoc(doc(this.fb.db, 'cours', id));
    if (!d.exists()) throw new Error('Cours introuvable');
    return d.data() as Paquet;
  }
}
