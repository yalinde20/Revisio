import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-connexion-page',
  template: `
    <section class="carte mx-auto mt-8 max-w-sm text-center">
      <h1 class="mb-2 text-2xl font-bold">Connexion</h1>
      <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
        Revisio est réservé aux personnes invitées. Connecte-toi avec le compte Google dont l'adresse a été ajoutée à la liste.
      </p>
      <button type="button" class="btn btn-primaire w-full" (click)="connecter()">Continuer avec Google</button>
      @if (auth.erreur()) {
        <p class="mt-3 text-sm text-red-700 dark:text-red-300" role="alert">{{ auth.erreur() }}</p>
      }
    </section>
  `,
})
export class ConnexionPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    await this.auth.pret();
    if (this.auth.acces() === 'autorise') await this.router.navigateByUrl('/');
    else if (this.auth.acces() === 'refuse') await this.router.navigateByUrl('/refuse');
  }

  protected async connecter(): Promise<void> {
    await this.auth.connecter();
    await this.router.navigateByUrl('/');
  }
}
