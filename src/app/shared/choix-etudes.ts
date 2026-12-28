import { Component, input, output } from '@angular/core';
import { Etude } from '../core/engine/organisation';

/** Liste de cases à cocher des études. */
@Component({
  selector: 'app-choix-etudes',
  template: `
    <ul class="space-y-2">
      @for (e of disponibles(); track e.id) {
        <li>
          <label
            class="flex min-h-12 items-center gap-3 rounded-xl border border-gray-300 px-4 py-2 has-checked:border-indigo-600 has-checked:bg-indigo-50 dark:border-gray-700 dark:has-checked:border-indigo-400 dark:has-checked:bg-indigo-950"
          >
            <input
              type="checkbox"
              class="size-5 shrink-0 accent-indigo-600"
              [checked]="choisies().includes(e.id)"
              [disabled]="auMoinsUne() && choisies().length === 1 && choisies()[0] === e.id"
              (change)="basculer(e.id)"
            />
            <span class="font-medium">{{ e.nom }}</span>
          </label>
        </li>
      }
    </ul>
  `,
})
export class ChoixEtudes {
  readonly disponibles = input.required<Etude[]>();
  readonly choisies = input.required<string[]>();
  /** Empêche de décocher la dernière étude. */
  readonly auMoinsUne = input(false);
  readonly choix = output<string[]>();

  protected basculer(id: string): void {
    const c = this.choisies();
    this.choix.emit(c.includes(id) ? c.filter((x) => x !== id) : [...c, id]);
  }
}
