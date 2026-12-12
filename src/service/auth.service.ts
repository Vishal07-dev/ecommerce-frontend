// src/app/service/auth.service.ts

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { switchMap, tap, catchError, map, finalize, shareReplay } from 'rxjs/operators';
import { CartService } from './cartService/cart.service';
import { WishlistService } from "./wishList'/wishlist.service";
import { environment } from '../environment/environment';
import { jwtDecode } from 'jwt-decode';
import { ToastService } from '../ui/toast';

interface LoginResponse {
  accessToken: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl; // your backend URL
  private tokenKey = 'accessToken';
  private loggedInSubject = new BehaviorSubject<boolean>(this.hasValidToken());
  public loggedIn$ = this.loggedInSubject.asObservable(); // It's good practice to expose this

  constructor(private http: HttpClient, private router: Router, private cartService: CartService) { 
    
  }

  private userProfile: any = null;
  private wishlist = inject(WishlistService);
  private toast = inject(ToastService);

  // No changes needed to login, register, getprofile, etc.
  // ... (keep your existing login, register, etc. methods as they are)
  login(email: string, password: string): Observable<any> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/user/login`, { email, password }, { withCredentials: true }).pipe(
      switchMap(res => {
        this.setToken(res.accessToken);
        // Fold the guest bag into the account bag, then route the shopper on.
        return this.cartService.mergeGuestBag().pipe(
          switchMap(() => this.wishlist.mergeGuest()),
          map(() => {
            this.loggedInSubject.next(true);
            this.userProfile = res;
            this.toast.success('You’re signed in. Your bag and saved pieces came with you.', { id: 'auth', title: 'Welcome back' });
            const role = this.getUserRole();
            const returnUrl = this.cartService.takeReturnUrl();
            let accountReturn: string | null = null;
            try { accountReturn = sessionStorage.getItem('kora.account-return'); sessionStorage.removeItem('kora.account-return'); } catch { /* storage unavailable */ }
            // Team members land in Studio (unless they were heading somewhere specific).
            if (['owner', 'admin', 'staff'].includes(role ?? '') && !accountReturn) {
              this.router.navigate(['/admin']);
            } else if (accountReturn) {
              this.router.navigateByUrl(accountReturn);
            } else if (returnUrl) {
              this.router.navigateByUrl(returnUrl).then(() => this.cartService.open());
            } else {
              this.router.navigate(['/']);
            }
            return res;
          })
        );
      })
    );
  }
  
  
    register(name: string, email: string, password: string): Observable<any> {
      return this.http.post(`${this.apiUrl}/user/create`, { name, email, password });
    }
  
    getprofile(){ 
      return this.http.get(`${this.apiUrl}/user/profile`)
    }
  
    logout() {
  this.http.post(`${this.apiUrl}/user/logout`, {}, { withCredentials: true }).subscribe({
    next: () => {
      // Clear access token from localStorage
      localStorage.removeItem(this.tokenKey);
      this.cartService.resetLocal();
      this.wishlist.resetLocal();
      this.loggedInSubject.next(false);
      this.userProfile = null;
      this.router.navigate(['']);
      this.toast.info('You’re signed out. See you soon.', { id: 'auth', title: 'Signed out' });
    },
    error: (err) => {
      console.error('Logout failed', err);

      // Still clear local data on failure to avoid stale auth state
      localStorage.removeItem(this.tokenKey);
      this.cartService.resetLocal();
      this.wishlist.resetLocal();
      this.loggedInSubject.next(false);
      this.userProfile = null;
      this.router.navigate(['']);
      this.toast.info('You’re signed out. See you soon.', { id: 'auth', title: 'Signed out' });
    }
  });
}


    getToken(): string | null {
      return localStorage.getItem(this.tokenKey);
    }
  
    isNotLoggedIN(): boolean {
     return !this.getToken();
    }
  
    setToken(token: string) {
      localStorage.setItem(this.tokenKey, token);
    }
  
    // The original clearToken was empty, this is handled in logout now
    clearToken() {
      localStorage.removeItem(this.tokenKey);
    }
  
    isLoggedIn(): boolean {
      return this.hasValidToken();
    }
   
    private hasValidToken(): boolean {
      const token = this.getToken();
      if (!token) return false;
  
      try {
        const decoded: any = jwtDecode(token);
        const exp = decoded.exp;
        if (!exp) return false;
        const expiryTime = exp * 1000;
        return Date.now() < expiryTime;
      }
      catch {
        return false;
      }
    }
  
    getUserRole(): string | null {
      const token = this.getToken();
      if (!token) return null;
      try {
        const decoded: any = jwtDecode(token);
        return decoded.role;
      } catch {
        return null;
      }
    }

  updateuser(data:any){
    return this.http.put(`${this.apiUrl}/user/update/${data._id}`,data)
  }


  /** The one renewal in flight; every request that needs a fresh token waits on it. */
  private refresh$?: Observable<string | null>;

  /**
   * Renew the access token from the refresh cookie. Concurrent callers share
   * a single request, and every caller always gets an answer: the new token,
   * or null when the session can't be renewed. (Previously a second caller
   * got an observable that completed with nothing, which left pages waiting
   * forever, e.g. the home page stuck on "Loading…".)
   */
  refreshAccessToken(): Observable<string | null> {
    this.refresh$ ??= this.http.post<{ accessToken?: string }>(`${this.apiUrl}/user/refresh-token`, {}, { withCredentials: true }).pipe(
      map(res => {
        if (!res?.accessToken) return null;
        this.setToken(res.accessToken);
        this.loggedInSubject.next(true);
        return res.accessToken;
      }),
      catchError(() => of(null)),
      finalize(() => { this.refresh$ = undefined; }),
      shareReplay(1),
    );
    return this.refresh$;
  }

  /**
   * The session can't be renewed: forget it locally without leaving the page,
   * so public content keeps loading and the shopper can simply sign in again.
   */
  clearSession(): void {
    localStorage.removeItem(this.tokenKey);
    this.cartService.resetLocal();
    this.wishlist.resetLocal();
    this.userProfile = null;
    this.loggedInSubject.next(false);
  }
}