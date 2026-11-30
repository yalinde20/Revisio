import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-refus-page',
  template: `
    <section class="carte mx-auto mt-8 max-w-sm text-center">
      <h1 class="mb-2 text-2xl font-bold">Accès non autorisé</h1>
      <p class="mb-1 text-sm text-gray-600 dark:text-gray-400">
        Le compte <strong>{{ auth.utilisateur()?.email }}</strong> n'est pas dans la liste des personnes invitées.
      </p>
      <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">Demande à Yoan de l'ajouter, ou connecte-toi avec un autre compte.</p>
      <button type="button" class="btn btn-secondaire w-full" (click)="changer()">Changer de compte</button>
    </section>
  `,
})
export class RefusPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected async changer(): Promise<void> {
    await this.auth.deconnecter();
    await this.router.navigateByUrl('/connexion');
  }
}
