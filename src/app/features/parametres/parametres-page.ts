import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { coursDesEtudes, etudesDisponibles, organiser } from '../../core/engine/organisation';
import { EntreeCatalogue } from '../../core/models/paquet';
import { AuthService } from '../../core/services/auth.service';
import { CatalogueService } from '../../core/services/catalogue.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { APP_VERSION } from '../../core/version';
import { ChoixEtudes } from '../../shared/choix-etudes';

@Component({
  selector: 'app-parametres-page',
  imports: [ChoixEtudes, NgTemplateOutlet, RouterLink],
  template: `
    <a routerLink="/" class="text-sm text-indigo-700 hover:underline dark:text-indigo-300">← Mes cours</a>
    <h1 class="mt-3 text-2xl font-bold">Paramètres</h1>
    <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">Tes choix sont enregistrés automatiquement.</p>

    @if (erreur()) {
      <p class="carte mb-4 text-red-700 dark:text-red-300" role="alert">{{ erreur() }}</p>
    } @else if (catalogue() === null) {
      <p class="mb-4 text-gray-500">Chargement…</p>
    } @else {
      @if (disponibles().length > 0) {
        <section class="carte mb-4">
          <h2 class="mb-3 text-lg font-semibold">Mes études</h2>
          <app-choix-etudes
            [disponibles]="disponibles()"
            [choisies]="preferences.etudes()"
            [auMoinsUne]="true"
            (choix)="preferences.modifier({ etudes: $event })"
          />
        </section>
      }

      <section class="carte mb-4">
        <h2 class="text-lg font-semibold">Cours affichés</h2>
        <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
          Décoche un cours pour le masquer de l'accueil. Ta progression est conservée.
        </p>
        @for (s of sections(); track s.id) {
          @if (sections().length > 1) {
            <h3 class="mt-4 font-semibold">{{ s.nom }}</h3>
          }
          <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: s.directs }" />
          @for (g of s.groupes; track g.nom) {
            <h4 class="mt-3 text-sm font-medium text-gray-600 dark:text-gray-400">{{ g.nom }}</h4>
            <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: g.cours }" />
          }
        }
      </section>
    }

    <section class="carte">
      <h2 class="mb-2 text-lg font-semibold">Compte</h2>
      @if (auth.utilisateur(); as u) {
        <p class="mb-3 text-sm text-gray-600 wrap-anywhere dark:text-gray-400">Connecté avec {{ u.email }}</p>
        <button type="button" class="btn btn-secondaire w-full" (click)="deconnecter()">Déconnexion</button>
      }
      <p class="mt-3 text-xs text-gray-500 dark:text-gray-400">Revisio v{{ version }}</p>
    </section>

    <ng-template #liste let-cours>
      <ul>
        @for (c of typer(cours); track c.id) {
          <li>
            <label class="flex min-h-11 items-center gap-3 py-1.5">
              <input
                type="checkbox"
                class="size-5 shrink-0 accent-indigo-600"
                [checked]="!preferences.masques().has(c.id)"
                (change)="basculer(c.id)"
              />
              <span [class.text-gray-500]="preferences.masques().has(c.id)">{{ c.titre }}</span>
            </label>
          </li>
        }
      </ul>
    </ng-template>
  `,
})
export class ParametresPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly preferences = inject(PreferencesService);
  private readonly service = inject(CatalogueService);
  private readonly router = inject(Router);

  protected readonly version = APP_VERSION;
  protected readonly catalogue = signal<EntreeCatalogue[] | null>(null);
  protected readonly erreur = signal('');
  protected readonly disponibles = computed(() => etudesDisponibles(this.catalogue() ?? []));
  protected readonly sections = computed(() => {
    const etudes = this.preferences.etudes();
    return organiser(coursDesEtudes(this.catalogue() ?? [], etudes), (c) => c, etudes);
  });

  /** Les variables d'un ng-template ne sont pas typées. */
  protected readonly typer = (cours: unknown) => cours as EntreeCatalogue[];

  async ngOnInit(): Promise<void> {
    try {
      const catalogue = await this.service.catalogue();
      await this.preferences.pret();
      this.catalogue.set(catalogue);
    } catch {
      this.erreur.set('Impossible de charger les cours. Vérifie ta connexion et recharge la page.');
    }
  }

  protected basculer(id: string): void {
    const masques = this.preferences.masques();
    this.preferences.modifier({ masques: masques.has(id) ? [...masques].filter((x) => x !== id) : [...masques, id] });
  }

  protected async deconnecter(): Promise<void> {
    await this.auth.deconnecter();
    await this.router.navigateByUrl('/connexion');
  }
}
