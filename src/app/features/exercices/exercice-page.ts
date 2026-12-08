import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { genererExercice } from '../../core/engine/generateurs';
import { graineAleatoire } from '../../core/engine/generateurs/alea';
import { LigneParsons, preparerParsons, verifierParsons } from '../../core/engine/parsons';
import { Exercice, Paquet } from '../../core/models/paquet';
import { ResultatEtape, Saisies, cleCase, cleChamp, saisiesInitiales, solutionEtape, verifierEtape } from '../../core/engine/tableaux';
import { CatalogueService } from '../../core/services/catalogue.service';
import { ProgressionService } from '../../core/services/progression.service';
import { CodeCopier } from '../../shared/code-copier';
import { rendreMarkdown } from '../../core/util/markdown';
import { LIBELLES_TYPE_EXERCICE } from './libelles';

@Component({
  selector: 'app-exercice-page',
  imports: [RouterLink, CodeCopier],
  template: `
    <a [routerLink]="['/cours', coursId, 'exercices']" class="text-sm text-indigo-700 hover:underline dark:text-indigo-300">← Exercices</a>

    @if (erreur()) {
      <p class="carte mt-4 text-red-700 dark:text-red-300" role="alert">{{ erreur() }}</p>
    } @else if (exercice(); as e) {
      <p class="mt-3 text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
        {{ libelles[e.type] }} · difficulté {{ e.difficulte }}/3
      </p>
      <h1 class="mb-4 text-2xl font-bold">{{ e.titre }}</h1>
      @if (e.generateur && valeursTirees()) {
        <p class="mb-4 flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
          <span>Les valeurs sont tirées au hasard à chaque ouverture.</span>
          <button type="button" class="btn btn-secondaire" (click)="nouvellesValeurs()">Nouvelles valeurs</button>
        </p>
      }

      <section class="carte mb-4">
        <div class="markdown" appCodeCopier [innerHTML]="html(e.enonce)"></div>
        @if (e.donnees) {
          <div class="markdown mt-3" appCodeCopier [innerHTML]="html(e.donnees)"></div>
        }
        @if (e.aVerifier) {
          <p class="mt-3 text-xs text-amber-700 dark:text-amber-300">⚠ Point à vérifier avec l'enseignant.</p>
        }
      </section>

      @if (e.indices?.length) {
        <section class="mb-4">
          @for (indice of e.indices!.slice(0, indicesVus()); track $index) {
            <p class="carte mb-2 text-sm"><strong>Indice {{ $index + 1 }} :</strong> {{ indice }}</p>
          }
          @if (indicesVus() < e.indices!.length) {
            <button type="button" class="btn btn-secondaire" (click)="indicesVus.set(indicesVus() + 1)">
              Un indice ({{ indicesVus() }}/{{ e.indices!.length }})
            </button>
          }
        </section>
      }

      @if (e.type === 'parsons') {
        <section class="carte mb-4">
          <h2 class="mb-2 font-semibold">Ta solution</h2>
          <ol class="mb-3 min-h-12 space-y-1 rounded-xl border border-dashed border-gray-300 p-2 dark:border-gray-700">
            @for (l of choisies(); track l.id; let i = $index) {
              <li>
                <button
                  type="button"
                  class="w-full rounded-lg px-3 py-2 text-left font-mono text-sm"
                  [class]="classeLigne(i)"
                  [disabled]="verification() !== null"
                  (click)="retirer(l)"
                  [attr.aria-label]="'Retirer la ligne ' + (i + 1) + ' : ' + l.texte"
                >
                  {{ l.texte }}
                </button>
              </li>
            } @empty {
              <li class="px-1 text-sm text-gray-500">Touche les lignes ci-dessous dans le bon ordre.</li>
            }
          </ol>
          <h2 class="mb-2 font-semibold">Lignes disponibles</h2>
          <div class="mb-3 flex flex-col gap-1">
            @for (l of restantes(); track l.id) {
              <button type="button" class="rounded-lg border border-gray-300 bg-white px-3 py-2 text-left font-mono text-sm dark:border-gray-700 dark:bg-gray-900" [disabled]="verification() !== null" (click)="choisir(l)">
                {{ l.texte }}
              </button>
            }
          </div>
          @if (verification(); as v) {
            <p class="mb-3 rounded-xl p-3 font-semibold" [class]="v.reussi ? 'bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200' : 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200'" role="status">
              {{ v.reussi ? 'Bon ordre !' : 'Pas tout à fait : les lignes en rouge sont mal placées ou en trop.' }}
            </p>
            @if (!v.reussi) {
              <button type="button" class="btn btn-secondaire w-full" (click)="recommencerParsons()">Réessayer</button>
            }
          } @else {
            <div class="grid grid-cols-2 gap-3">
              <button type="button" class="btn btn-secondaire" [disabled]="choisies().length === 0" (click)="vider()">Tout retirer</button>
              <button type="button" class="btn btn-primaire" [disabled]="choisies().length === 0" (click)="verifier()">Vérifier</button>
            </div>
          }
        </section>
      } @else if (e.type === 'tableaux' && e.etapes) {
        @for (et of e.etapes.slice(0, etape() + 1); track $index; let n = $index) {
          <section class="carte mb-4">
            <h2 class="mb-2 font-semibold">Étape {{ n + 1 }} sur {{ e.etapes.length }}</h2>
            <div class="markdown mb-3" appCodeCopier [innerHTML]="html(et.consigne)"></div>
            @for (g of et.tableaux ?? []; track $index; let gi = $index) {
              <div class="mb-4 overflow-x-auto">
                @if (g.titre) {
                  <p class="mb-1 text-sm font-medium">{{ g.titre }}</p>
                }
                <table class="border-collapse text-center font-mono text-sm">
                  <thead>
                    <tr>
                      <th></th>
                      @for (c of g.colonnes; track $index) {
                        <th class="px-1 pb-1 font-semibold">{{ c }}</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of g.lignes; track $index; let i = $index) {
                      <tr>
                        <th class="pr-2 text-right font-semibold">{{ l }}</th>
                        @for (c of g.colonnes; track $index; let j = $index) {
                          <td class="p-0.5">
                            @if (g.attendu[i][j] === null) {
                              <div class="h-9 w-10 sm:w-12 rounded bg-gray-200 dark:bg-gray-800" aria-hidden="true"></div>
                            } @else if (g.fixes?.[i]?.[j]) {
                              <div class="flex h-9 w-10 sm:w-12 items-center justify-center rounded bg-gray-100 dark:bg-gray-800">{{ g.attendu[i][j] }}</div>
                            } @else {
                              <input
                                type="text"
                                autocomplete="off"
                                autocapitalize="off"
                                spellcheck="false"
                                class="h-9 w-10 sm:w-12 rounded border text-center"
                                [class]="classeSaisie(n, cle(gi, i, j))"
                                [value]="saisie(n, cle(gi, i, j))"
                                [disabled]="n < etape() || etapeValidee(n)"
                                (input)="saisir(n, cle(gi, i, j), $any($event.target).value)"
                                [attr.aria-label]="(g.titre ?? 'Tableau') + ', ligne ' + l + ', colonne ' + c"
                              />
                            }
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
            @for (ch of et.champs ?? []; track $index; let k = $index) {
              <label class="mb-2 flex flex-wrap items-center gap-2">
                <span class="text-sm font-medium">{{ ch.etiquette }}</span>
                <input
                  type="text"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  class="h-9 w-32 rounded border px-2 text-center font-mono text-sm"
                  [class]="classeSaisie(n, champ(k))"
                  [value]="saisie(n, champ(k))"
                  [disabled]="n < etape() || etapeValidee(n)"
                  (input)="saisir(n, champ(k), $any($event.target).value)"
                />
              </label>
            }
            @if (n === etape()) {
              @if (retours()[n]; as r) {
                @if (r.reussi) {
                  <p class="mb-3 rounded-xl bg-green-100 p-3 font-semibold text-green-900 dark:bg-green-900/40 dark:text-green-200" role="status">Tout est juste.</p>
                } @else {
                  <p class="mb-3 rounded-xl bg-red-100 p-3 font-semibold text-red-900 dark:bg-red-900/40 dark:text-red-200" role="status">{{ nbFausses(n) }} case(s) à corriger, en rouge. Corrige puis revérifie.</p>
                }
              }
              @if (et.explication && etapeValidee(n)) {
                <div class="markdown mb-3" appCodeCopier [innerHTML]="html(et.explication)"></div>
              }
              @if (etapeValidee(n)) {
                <button type="button" class="btn btn-primaire w-full" (click)="suivante(e.etapes.length)">
                  {{ n === e.etapes.length - 1 ? 'Terminer' : 'Étape suivante' }}
                </button>
              } @else {
                <div class="grid grid-cols-2 gap-3">
                  <button type="button" class="btn btn-secondaire" (click)="voirSolution(n)">Voir la solution</button>
                  <button type="button" class="btn btn-primaire" (click)="verifierCourante(n)">Vérifier</button>
                </div>
              }
            }
          </section>
        }
      } @else {
        <section class="carte mb-4">
          <label class="mb-2 block font-semibold" for="reponse">Ta réponse</label>
          <textarea
            id="reponse"
            rows="6"
            class="w-full rounded-xl border border-gray-300 bg-white p-3 font-mono text-sm dark:border-gray-700 dark:bg-gray-950"
            placeholder="Écris ta réponse avant de regarder la correction, même si elle est fausse : c'est ce qui fait mémoriser."
            (input)="brouillon.set($any($event.target).value)"
          ></textarea>
        </section>
      }

      @if (!correctionVisible() && e.type !== 'tableaux') {
        <button
          type="button"
          class="btn btn-primaire w-full"
          [disabled]="e.type !== 'parsons' && brouillon().trim() === ''"
          (click)="correctionVisible.set(true)"
        >
          Voir la correction
        </button>
        @if (e.type !== 'parsons' && brouillon().trim() === '') {
          <p class="mt-2 text-center text-sm text-gray-500">Écris d'abord ta réponse.</p>
        }
      } @else if (correctionVisible()) {
        <section class="carte mb-4">
          <h2 class="mb-2 font-semibold">Correction</h2>
          @if (e.type === 'tableaux' && e.etapes) {
            <p class="mb-3 text-sm">Étapes réussies du premier coup : <strong>{{ e.etapes.length - ratees().size }} sur {{ e.etapes.length }}</strong>.</p>
          }
          @if (e.type === 'parsons' && e.lignes) {
            <ol class="mb-3 list-decimal space-y-1 pl-6 font-mono text-sm">
              @for (l of e.lignes; track $index) {
                <li>{{ l }}</li>
              }
            </ol>
          }
          <div class="markdown" appCodeCopier [innerHTML]="html(e.correction)"></div>
          <p class="mt-3 text-xs text-gray-500">Source : {{ e.source.fichier }}@if (e.source.lieu) {, {{ e.source.lieu }}}</p>
        </section>

        <section class="carte">
          <h2 class="mb-2 font-semibold">Tu y es arrivé ?</h2>
          <div class="grid grid-cols-2 gap-3">
            <button type="button" class="btn btn-secondaire" (click)="noter(false)">À revoir</button>
            <button type="button" class="btn btn-primaire" (click)="noter(true)">Réussi</button>
          </div>
        </section>
      }
    } @else {
      <p class="mt-4 text-gray-500">Chargement…</p>
    }
  `,
})
export class ExercicePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogue = inject(CatalogueService);
  private readonly progression = inject(ProgressionService);

  protected readonly coursId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly libelles = LIBELLES_TYPE_EXERCICE;
  protected readonly html = rendreMarkdown;

  private paquet?: Paquet;
  /** Exercice tel que publié dans le paquet (avant tirage des valeurs). */
  private base?: Exercice;
  protected readonly exercice = signal<Exercice | null>(null);
  /** Vrai si les valeurs affichées viennent d'un tirage (sinon contenu statique du paquet). */
  protected readonly valeursTirees = signal(false);
  protected readonly erreur = signal('');
  protected readonly indicesVus = signal(0);
  protected readonly brouillon = signal('');
  protected readonly correctionVisible = signal(false);

  // Exercices « tableaux » : étape courante, saisies par étape, résultats de la dernière vérification
  protected readonly etape = signal(0);
  private readonly saisies = signal<Record<number, Saisies>>({});
  protected readonly retours = signal<Record<number, ResultatEtape | undefined>>({});
  protected readonly validees = signal<ReadonlySet<number>>(new Set());
  protected readonly ratees = signal<ReadonlySet<number>>(new Set());
  protected readonly cle = cleCase;
  protected readonly champ = cleChamp;

  protected readonly disponibles = signal<LigneParsons[]>([]);
  protected readonly choisies = signal<LigneParsons[]>([]);
  protected readonly verification = signal<{ positions: boolean[]; reussi: boolean } | null>(null);
  protected readonly restantes = computed(() => {
    const prises = new Set(this.choisies().map((l) => l.id));
    return this.disponibles().filter((l) => !prises.has(l.id));
  });

  async ngOnInit(): Promise<void> {
    try {
      this.paquet = await this.catalogue.paquet(this.coursId);
      const e = this.paquet.exercices.find((x) => x.id === this.route.snapshot.paramMap.get('exoId'));
      if (!e) throw new Error('exercice introuvable');
      this.base = e;
      this.demarrer(e);
    } catch {
      this.erreur.set("Cet exercice est introuvable ou n'a pas pu être chargé.");
    }
  }

  /** Prépare l'exercice : tire de nouvelles valeurs si un générateur est défini, et remet l'état à zéro. */
  private demarrer(base: Exercice): void {
    const genere = base.generateur ? genererExercice(base, graineAleatoire()) : null;
    const e = genere ?? base;
    this.valeursTirees.set(genere !== null);
    this.indicesVus.set(0);
    this.brouillon.set('');
    this.correctionVisible.set(false);
    this.etape.set(0);
    this.retours.set({});
    this.validees.set(new Set());
    this.ratees.set(new Set());
    this.choisies.set([]);
    this.verification.set(null);
    this.disponibles.set(e.type === 'parsons' && e.lignes ? preparerParsons(e.lignes, e.distracteurs) : []);
    this.saisies.set(e.type === 'tableaux' && e.etapes ? Object.fromEntries(e.etapes.map((et, n) => [n, saisiesInitiales(et)])) : {});
    this.exercice.set(e);
  }

  protected nouvellesValeurs(): void {
    if (this.base) this.demarrer(this.base);
  }

  protected choisir(l: LigneParsons): void {
    this.choisies.update((c) => [...c, l]);
  }

  protected retirer(l: LigneParsons): void {
    this.choisies.update((c) => c.filter((x) => x.id !== l.id));
  }

  protected vider(): void {
    this.choisies.set([]);
  }

  protected verifier(): void {
    const e = this.exercice();
    if (e?.type !== 'parsons' || !e.lignes) return;
    this.verification.set(verifierParsons(e.lignes, this.choisies()));
  }

  protected recommencerParsons(): void {
    this.verification.set(null);
    this.choisies.set([]);
  }


  protected saisie(n: number, cle: string): string {
    return this.saisies()[n]?.[cle] ?? '';
  }

  protected saisir(n: number, cle: string, valeur: string): void {
    this.saisies.update((s) => ({ ...s, [n]: { ...s[n], [cle]: valeur } }));
    // Effacer la couleur de la seule case modifiée
    this.retours.update((r) => {
      const courant = r[n];
      if (!courant || !(cle in courant.resultats)) return r;
      const { [cle]: _retiree, ...reste } = courant.resultats;
      return { ...r, [n]: { resultats: reste, reussi: false } };
    });
  }

  protected etapeValidee(n: number): boolean {
    return this.validees().has(n);
  }

  protected classeSaisie(n: number, cle: string): string {
    const ok = this.retours()[n]?.resultats[cle];
    if (ok === undefined) return 'border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-950';
    return ok ? 'border-green-500 bg-green-100 dark:bg-green-900/40' : 'border-red-500 bg-red-100 dark:bg-red-900/40';
  }

  protected nbFausses(n: number): number {
    return Object.values(this.retours()[n]?.resultats ?? {}).filter((ok) => !ok).length;
  }

  protected verifierCourante(n: number): void {
    const et = this.exercice()?.etapes?.[n];
    if (!et) return;
    const r = verifierEtape(et, this.saisies()[n] ?? {});
    this.retours.update((x) => ({ ...x, [n]: r }));
    if (r.reussi) this.validees.update((v) => new Set(v).add(n));
    else this.ratees.update((v) => new Set(v).add(n));
  }

  protected voirSolution(n: number): void {
    const et = this.exercice()?.etapes?.[n];
    if (!et) return;
    this.saisies.update((s) => ({ ...s, [n]: solutionEtape(et) }));
    this.retours.update((x) => ({ ...x, [n]: verifierEtape(et, solutionEtape(et)) }));
    this.validees.update((v) => new Set(v).add(n));
    this.ratees.update((v) => new Set(v).add(n));
  }

  protected suivante(total: number): void {
    if (this.etape() >= total - 1) this.correctionVisible.set(true);
    else this.etape.update((n) => n + 1);
  }

  protected classeLigne(i: number): string {
    const v = this.verification();
    if (!v) return 'bg-indigo-50 dark:bg-indigo-900/30';
    return v.positions[i] ? 'bg-green-100 dark:bg-green-900/40' : 'bg-red-100 dark:bg-red-900/40';
  }

  protected async noter(reussi: boolean): Promise<void> {
    const e = this.exercice();
    if (!e) return;
    await this.progression.noterExercice(this.coursId, e.id, reussi);
    await this.router.navigate(['/cours', this.coursId, 'exercices']);
  }
}
