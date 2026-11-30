import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services/auth.service';

/** Laisse passer les comptes autorisés, renvoie les autres vers la connexion ou la page de refus. */
export const accesGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.pret();
  switch (auth.acces()) {
    case 'autorise':
      return true;
    case 'refuse':
      return router.parseUrl('/refuse');
    default:
      return router.parseUrl('/connexion');
  }
};
