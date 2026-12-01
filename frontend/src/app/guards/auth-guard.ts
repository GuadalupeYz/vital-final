import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, Rol } from '../services/auth';

// Requires a valid session; if the route defines data.roles, the user's role must be included
// (otherwise the user goes back to the start page of their own role)
export const authGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    auth.logout();
    return router.createUrlTree(['/login']);
  }

  const roles = route.data?.['roles'] as Rol[] | undefined;
  const rol = auth.getRol();
  if (roles && (!rol || !roles.includes(rol))) return router.createUrlTree([auth.rutaInicio()]);

  return true;
};

// Public-only pages (login, registro): a logged-in user is sent to their role's start page
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? router.createUrlTree([auth.rutaInicio()]) : true;
};
