import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Auth } from './auth';
import { safeStorage } from './storage';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const isApi = req.url.startsWith('/api');
  const token = safeStorage.get('token');
  if (token && isApi) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  const auth = inject(Auth);
  return next(req).pipe(
    catchError((error: unknown) => {
      // Session expirée ou invalide : on déconnecte proprement
      // (sauf pour /login où un 401 signifie « mauvais identifiants »)
      if (
        isApi &&
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !req.url.startsWith('/api/login') &&
        auth.isLoggedIn()
      ) {
        auth.expireSession();
      }
      return throwError(() => error);
    }),
  );
};
