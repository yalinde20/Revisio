import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { SynchroService } from './core/services/synchro.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="mx-auto flex min-h-dvh max-w-2xl flex-col px-4">
      <header class="flex items-center justify-between py-4">
        <a routerLink="/" class="text-xl font-bold tracking-tight text-indigo-700 dark:text-indigo-300">Revisio</a>
        @if (auth.acces() === 'autorise') {
          <a
            routerLink="/parametres"
            class="-mr-2 inline-flex size-11 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            aria-label="Paramètres"
            title="Paramètres"
          >
            <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
              <circle cx="16" cy="7" r="3" />
              <circle cx="8" cy="17" r="3" />
            </svg>
          </a>
        }
      </header>
      <main class="flex-1 pb-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class App {
  protected readonly auth = inject(AuthService);

  constructor() {
    // Démarre la surveillance de la connexion dès l'ouverture de l'app
    void this.auth.pret();
    // Instancie la synchronisation de la progression (active seulement avec Firebase)
    inject(SynchroService);
  }
}
