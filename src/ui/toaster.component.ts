import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Toast, ToastService } from './toast';
import { thumb, cld } from './image';

/**
 * The toast stack. An ink slip, like the label sewn into a garment: a mono
 * label, the message, an optional photo and one action, with a hairline that
 * runs down the time left. Hovering, focusing or leaving the tab pauses it.
 *
 * Screen readers: confirmations are announced politely, errors at once.
 */
@Component({
  selector: 'app-toaster',
  template: `
    <section class="toaster" aria-label="Notifications" aria-live="polite" [class.is-paused]="hidden()" (keydown.escape)="dismissLast()">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class.is-leaving]="t.leaving" [attr.data-kind]="t.kind"
             [attr.role]="t.kind === 'error' ? 'alert' : null" aria-atomic="true">
          @if (t.image) {
            <img class="toast-img" [src]="photo(t.image)" alt="" width="44" height="55" />
          } @else {
            <span class="toast-mark" aria-hidden="true">
              @switch (t.kind) {
                @case ('success') { <svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg> }
                @case ('error') { <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 4.5v4.5M8 11.5v.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> }
                @default { <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 7.5v4M8 4.5v.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> }
              }
            </span>
          }
          <div class="toast-body">
            <p class="toast-title type-label">{{ t.title }}</p>
            <p class="toast-msg">{{ t.message }}</p>
            @if (t.action) {
              <button type="button" class="toast-action" (click)="act(t)">{{ t.action.label }}</button>
            }
          </div>
          <button type="button" class="toast-close" (click)="toasts.dismiss(t.id)" aria-label="Dismiss notification">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </button>
          @if (t.duration > 0) {
            @for (s of [t.stamp]; track s) {
              <span class="toast-timer" aria-hidden="true" [style.animation-duration.ms]="t.duration"
                    (animationend)="toasts.dismiss(t.id)"></span>
            }
          }
        </div>
      }
    </section>
  `,
})
export class ToasterComponent {
  readonly toasts = inject(ToastService);
  private router = inject(Router);
  /** Timers stand still while the tab is in the background. */
  readonly hidden = signal(false);

  constructor() {
    document.addEventListener('visibilitychange', () => this.hidden.set(document.hidden));
  }

  photo(src: string): string { return cld(thumb(src), 120); }

  act(t: Toast): void {
    t.action?.run?.();
    if (t.action?.link) this.router.navigateByUrl(t.action.link);
    this.toasts.dismiss(t.id);
  }

  dismissLast(): void {
    const live = this.toasts.toasts().filter(t => !t.leaving);
    if (live.length) this.toasts.dismiss(live[live.length - 1].id);
  }
}
