import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Etude, etudesDisponibles } from '../../core/engine/organisation';
import { CatalogueService } from '../../core/services/catalogue.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { ChoixEtudes } from '../../shared/choix-etudes';

/** Premier passage : choix des études, pour n'afficher que les cours utiles. */
@Component({
  selector: 'app-bienvenue-page',
  imports: [ChoixEtudes],
  template: `
    <section class="carte mx-auto mt-4 max-w-md">
      <h1 class="mb-1 text-2xl font-bold">Quelles études suis-tu ?</h1>
      <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
        L'accueil n'affichera que les cours correspondants. Tu peux en choisir plusieurs, et changer d'avis dans les paramètres.
      </p>
      @if (erreur()) {
        <p class="text-red-700 dark:text-red-300" role="alert">{{ erreur() }}</p>
      } @else {
        <app-choix-etudes [disponibles]="disponibles()" [choisies]="choisies()" (choix)="choisies.set($event)" />
        <button type="button" class="btn btn-primaire mt-4 w-full" [disabled]="choisies().length === 0" (click)="valider()">
          Voir mes cours
        </button>
      }
    </section>
  `,
})
export class BienvenuePage implements OnInit {
  private readonly catalogue = inject(CatalogueService);
  private readonly preferences = inject(PreferencesService);
  private readonly router = inject(Router);

  protected readonly disponibles = signal<Etude[]>([]);
  protected readonly choisies = signal<string[]>([]);
  protected readonly erreur = signal('');

  async ngOnInit(): Promise<void> {
    try {
      const catalogue = await this.catalogue.catalogue();
      await this.preferences.pret();
      this.choisies.set(this.preferences.etudes());
      this.disponibles.set(etudesDisponibles(catalogue));
    } catch {
      this.erreur.set('Impossible de charger les études. Vérifie ta connexion et recharge la page.');
    }
  }

  protected async valider(): Promise<void> {
    this.preferences.modifier({ etudes: this.choisies() });
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
