import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../service/auth.service';

/**
 * Adds the shopper's access token to API requests and keeps it fresh.
 *
 * - Token expired: wait for the ONE shared renewal (AuthService), then send
 *   the request with the new token. If renewal fails, the session is cleared
 *   quietly and the request still goes out without a token, so public data
 *   (products, the home page) always loads.
 * - Server says 401 on a token we thought was valid: renew once and retry.
 *
 * Every request always ends in a response or an error, never in silence.
 */
export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
  const auth = inject(AuthService);
  const token = auth.getToken();

  if (!token || req.url.includes('/user/refresh-token') || req.url.includes('/user/login')) {
    return next(req);
  }

  const send = (t: string | null) =>
    next(t ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` }, withCredentials: true }) : req);

  // Expired on our side: renew first (shared with every other waiting request).
  if (!auth.isLoggedIn()) {
    return auth.refreshAccessToken().pipe(
      switchMap(fresh => {
        if (!fresh) auth.clearSession();
        return send(fresh);
      }),
    );
  }

  // Looks valid: send it, and recover once if the server disagrees.
  return send(token).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) return throwError(() => err);
      return auth.refreshAccessToken().pipe(
        switchMap(fresh => {
          if (fresh) return send(fresh);
          auth.clearSession();
          return throwError(() => err);
        }),
      );
    }),
  );
};
