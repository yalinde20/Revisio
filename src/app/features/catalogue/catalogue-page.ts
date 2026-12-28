import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { correspond, coursVisibles, etudesDisponibles, organiser } from '../../core/engine/organisation';
import { EntreeCatalogue } from '../../core/models/paquet';
import { CatalogueService } from '../../core/services/catalogue.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { ProgressionService } from '../../core/services/progression.service';

interface LigneCours {
  cours: EntreeCatalogue;
  nouvelles: number;
  aRevoir: number;
}

/** Groupes laissés ouverts, retenus sur l'appareil. */
const CLE_OUVERTS = 'revisio.groupesOuverts';

@Component({
  selector: 'app-catalogue-page',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    <h1 class="mb-4 text-2xl font-bold">Mes cours</h1>

    @if (erreur()) {
      <p class="carte text-red-700 dark:text-red-300" role="alert">{{ erreur() }}</p>
    } @else if (lignes() === null) {
      <p class="text-gray-500">Chargement…</p>
    } @else if (lignes()!.length === 0) {
      <p class="carte">Aucun cours pour l'instant.</p>
    } @else if (visibles().length === 0) {
      <p class="carte">
        Aucun cours affiché.
        <a routerLink="/parametres" class="text-indigo-700 underline dark:text-indigo-300">Choisir mes cours dans les paramètres</a>
      </p>
    } @else {
      <input
        type="search"
        class="mb-5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-base dark:border-gray-700 dark:bg-gray-900"
        placeholder="Rechercher un cours"
        aria-label="Rechercher un cours"
        [value]="recherche()"
        (input)="recherche.set($any($event.target).value)"
      />

      @if (enRecherche()) {
        @if (trouves().length === 0) {
          <p class="carte">
            Aucun cours trouvé. Il est peut-être masqué ou lié à d'autres études :
            <a routerLink="/parametres" class="text-indigo-700 underline dark:text-indigo-300">voir les paramètres</a>
          </p>
        } @else {
          <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: trouves() }" />
        }
      } @else {
        @if (aReviser().length > 0) {
          <section class="mb-6">
            <h2 class="mb-2 text-lg font-semibold">À réviser</h2>
            <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: aReviser() }" />
          </section>
        }

        @for (s of sections(); track s.id) {
          <section class="mb-6">
            <h2 class="mb-2 text-lg font-semibold">{{ s.nom }}</h2>
            <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: s.directs }" />
            @for (g of s.groupes; track g.nom) {
              <details class="mt-3" [open]="ouverts.has(s.id + '/' + g.nom)" (toggle)="retenir(s.id + '/' + g.nom, $event)">
                <summary class="carte flex cursor-pointer list-none items-center justify-between gap-3 hover:border-indigo-400 [&::-webkit-details-marker]:hidden">
                  <span class="font-semibold">{{ g.nom }}</span>
                  <span class="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    @if (totalARevoir(g.cours); as n) {
                      <span class="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">{{ n }} à revoir</span>
                    }
                    {{ g.cours.length }} cours
                    <svg class="fleche size-4 transition-transform" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="m5 8 5 5 5-5" />
                    </svg>
                  </span>
                </summary>
                <div class="mt-2 pl-3">
                  <ng-container [ngTemplateOutlet]="liste" [ngTemplateOutletContext]="{ $implicit: g.cours }" />
                </div>
              </details>
            }
          </section>
        }
      }
    }

    <ng-template #liste let-lignes>
      <ul class="space-y-3">
        @for (l of typer(lignes); track l.cours.id) {
          <li>
            <a [routerLink]="['/cours', l.cours.id]" class="carte block transition hover:border-indigo-400">
              <p class="text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                {{ l.cours.matiere }}
              </p>
              <h3 class="text-lg font-semibold">{{ l.cours.titre }}</h3>
              <p class="mt-2 flex flex-wrap gap-2 text-sm">
                @if (l.aRevoir > 0) {
                  <span class="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                    >{{ l.aRevoir }} à revoir</span
                  >
                }
                @if (l.nouvelles > 0) {
                  <span class="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-200"
                    >{{ l.nouvelles }} nouvelles</span
                  >
                }
                @if (l.aRevoir === 0 && l.nouvelles === 0) {
                  <span class="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-900 dark:bg-green-900/40 dark:text-green-200"
                    >À jour</span
                  >
                }
              </p>
            </a>
          </li>
        }
      </ul>
    </ng-template>
  `,
  styles: `
    details[open] .fleche {
      transform: rotate(180deg);
    }
  `,
})
export class CataloguePage implements OnInit {
  private readonly catalogue = inject(CatalogueService);
  private readonly progression = inject(ProgressionService);
  private readonly preferences = inject(PreferencesService);
  private readonly router = inject(Router);

  protected readonly lignes = signal<LigneCours[] | null>(null);
  protected readonly erreur = signal('');
  protected readonly recherche = signal('');
  protected readonly ouverts = lireOuverts();

  protected readonly visibles = computed(() => {
    const lignes = this.lignes() ?? [];
    const ids = new Set(coursVisibles(lignes.map((l) => l.cours), this.preferences.preferences()).map((c) => c.id));
    return lignes.filter((l) => ids.has(l.cours.id));
  });
  protected readonly aReviser = computed(() =>
    this.visibles().filter((l) => l.aRevoir > 0).sort((a, b) => b.aRevoir - a.aRevoir),
  );
  protected readonly sections = computed(() => organiser(this.visibles(), (l) => l.cours, this.preferences.etudes()));
  protected readonly enRecherche = computed(() => this.recherche().trim() !== '');
  protected readonly trouves = computed(() => this.visibles().filter((l) => correspond(l.cours, this.recherche())));

  /** Les variables d'un ng-template ne sont pas typées. */
  protected readonly typer = (lignes: unknown) => lignes as LigneCours[];

  async ngOnInit(): Promise<void> {
    try {
      const [cours] = await Promise.all([this.catalogue.catalogue(), this.preferences.pret()]);
      if (this.preferences.aChoisir() && etudesDisponibles(cours).length > 0) {
        await this.router.navigateByUrl('/bienvenue', { replaceUrl: true });
        return;
      }
      const maintenant = Date.now();
      const lignes: LigneCours[] = [];
      for (const c of cours) {
        const etats = await this.progression.etats(c.id);
        const aRevoir = [...etats.values()].filter((e) => e.due.getTime() <= maintenant).length;
        lignes.push({ cours: c, aRevoir, nouvelles: Math.max(0, c.nbCartes - etats.size) });
      }
      this.lignes.set(lignes);
    } catch {
      this.erreur.set('Impossible de charger les cours. Vérifie ta connexion et recharge la page.');
    }
  }

  protected totalARevoir(lignes: LigneCours[]): number {
    return lignes.reduce((n, l) => n + l.aRevoir, 0);
  }

  protected retenir(cle: string, evenement: Event): void {
    if ((evenement.target as HTMLDetailsElement).open) this.ouverts.add(cle);
    else this.ouverts.delete(cle);
    localStorage.setItem(CLE_OUVERTS, JSON.stringify([...this.ouverts]));
  }
}

function lireOuverts(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLE_OUVERTS) ?? '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch {
    return new Set();
  }
}
