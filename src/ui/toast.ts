import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  /** Route to open, such as '/wish'. */
  link?: string;
  /** Or something to do, such as undoing the last change. */
  run?: () => void;
}

export interface ToastOptions {
  /** Small label above the message, such as "Saved". Defaults by kind. */
  title?: string;
  /** Milliseconds on screen. 0 keeps it until dismissed. */
  duration?: number;
  /** Product photo shown beside the message. */
  image?: string;
  action?: ToastAction;
  /** A toast with the same id replaces the one on screen instead of stacking. */
  id?: string;
}

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
  title: string;
  duration: number;
  image?: string;
  action?: ToastAction;
  leaving: boolean;
  /** Changes when a toast is replaced, so its timer starts over. */
  stamp: number;
}

const TITLES: Record<ToastKind, string> = { success: 'Done', error: 'Something went wrong', info: 'Note' };
const MAX = 3;
const EXIT_MS = 220;

/**
 * Site-wide notices ("toasts"). One store, shown by <app-toaster> in the app
 * shell. Errors stay longer than confirmations, and a notice with a button
 * stays long enough to reach it.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  success(message: string, options: ToastOptions = {}): string { return this.show('success', message, options); }
  error(message: string, options: ToastOptions = {}): string { return this.show('error', message, options); }
  info(message: string, options: ToastOptions = {}): string { return this.show('info', message, options); }

  show(kind: ToastKind, message: string, options: ToastOptions = {}): string {
    const id = options.id ?? `t${++this.seq}`;
    const fallback = kind === 'error' ? 8000 : options.action ? 6500 : 4500;
    const toast: Toast = {
      id, kind, message,
      title: options.title ?? TITLES[kind],
      duration: options.duration ?? fallback,
      image: options.image,
      action: options.action,
      leaving: false,
      stamp: ++this.seq,
    };
    this.toasts.update(list => {
      const others = list.filter(t => t.id !== id);
      const next = [...others, toast];
      // Too many on screen: the oldest steps aside.
      const overflow = next.filter(t => !t.leaving).length - MAX;
      return overflow > 0 ? next.map((t, i) => (i < overflow ? { ...t, leaving: true } : t)) : next;
    });
    this.sweep();
    return id;
  }

  dismiss(id: string): void {
    this.toasts.update(list => list.map(t => (t.id === id ? { ...t, leaving: true } : t)));
    this.sweep();
  }

  clear(): void {
    this.toasts.update(list => list.map(t => ({ ...t, leaving: true })));
    this.sweep();
  }

  /** Removes toasts once their exit transition has played. */
  private sweep(): void {
    setTimeout(() => this.toasts.update(list => list.filter(t => !t.leaving)), EXIT_MS);
  }
}
