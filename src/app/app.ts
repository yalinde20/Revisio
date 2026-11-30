import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { APP_VERSION } from './core/version';
import { AuthService } from './core/services/auth.service';
import { SynchroService } from './core/services/synchro.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="mx-auto flex min-h-dvh max-w-2xl flex-col px-4">
      <header class="flex items-center justify-between py-4">
        <a routerLink="/" class="text-xl font-bold tracking-tight text-indigo-700 dark:text-indigo-300">Revisio</a>
        <span class="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          @if (auth.utilisateur(); as u) {
            <span class="max-w-40 truncate" [title]="u.email ?? ''">{{ u.email }}</span>
            <button type="button" class="underline hover:text-gray-900 dark:hover:text-gray-100" (click)="deconnecter()">Déconnexion</button>
          }
          <span>v{{ version }}</span>
        </span>
      </header>
      <main class="flex-1 pb-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class App {
  protected readonly version = APP_VERSION;
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    // Démarre la surveillance de la connexion dès l'ouverture de l'app
    void this.auth.pret();
    // Instancie la synchronisation de la progression (active seulement avec Firebase)
    inject(SynchroService);
  }

  protected async deconnecter(): Promise<void> {
    await this.auth.deconnecter();
    await this.router.navigateByUrl('/connexion');
  }
}
