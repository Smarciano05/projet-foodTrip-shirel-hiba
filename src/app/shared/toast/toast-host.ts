import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast';

@Component({
  selector: 'app-toast-host',
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast toast--{{ toast.kind }}" role="status">
          <span class="toast__icon" aria-hidden="true">
            {{ toast.kind === 'success' ? '✓' : toast.kind === 'error' ? '!' : 'i' }}
          </span>
          <p>{{ toast.message }}</p>
          <button type="button" class="toast__close" (click)="toasts.dismiss(toast.id)" aria-label="Fermer la notification">
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      z-index: 2000;
      right: 24px;
      bottom: 24px;
      display: grid;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
    }

    .toast {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 14px 14px 16px;
      color: var(--cream);
      background: var(--ink);
      border-radius: var(--radius);
      box-shadow: var(--shadow-lg);
      animation: toast-in 0.35s var(--ease) both;

      p {
        flex: 1;
        font-size: 0.92rem;
        line-height: 1.4;
      }
    }

    .toast__icon {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      width: 26px;
      height: 26px;
      font-weight: 700;
      font-size: 0.85rem;
      border-radius: 50%;
      background: var(--saffron);
      color: var(--ink);
    }

    .toast--success .toast__icon {
      background: #7fbf7f;
    }

    .toast--error .toast__icon {
      background: var(--paprika);
      color: #fff;
    }

    .toast__close {
      padding: 0 6px;
      font-size: 1.3rem;
      line-height: 1;
      color: inherit;
      background: none;
      border: 0;
      opacity: 0.6;

      &:hover {
        opacity: 1;
      }
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.97);
      }
    }

    @media (max-width: 640px) {
      .toasts {
        right: 16px;
        bottom: 16px;
      }
    }
  `,
})
export class ToastHost {
  protected toasts = inject(ToastService);
}
