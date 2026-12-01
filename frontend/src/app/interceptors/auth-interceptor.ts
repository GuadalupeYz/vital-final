import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth';

const RUTAS_PUBLICAS = ['/auth/login', '/auth/register'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.getToken();
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError((err: HttpErrorResponse) => {
      const esAuth = RUTAS_PUBLICAS.some(ruta => req.url.endsWith(ruta));
      if (token && !esAuth) {
        // Sesión vencida o inválida: se limpia y se vuelve al login
        if (err.status === 401) {
          auth.logout();
          router.navigate(['/login'], { queryParams: { sesion: 'expirada' } });
        } else if (err.status === 403 && err.error?.message === 'Cuenta suspendida') {
          auth.logout();
          router.navigate(['/login'], { queryParams: { sesion: 'suspendida' } });
        }
      }
      return throwError(() => err);
    }),
  );
};
