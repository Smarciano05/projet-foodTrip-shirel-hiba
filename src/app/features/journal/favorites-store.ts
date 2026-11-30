import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { ToastService } from '../../core/services/toast';
import { Favorite } from './journal.model';
import { JournalService } from './journal.service';

export interface FavoriteCandidate {
  idMeal: string;
  strMeal: string;
  strMealThumb?: string;
}

/**
 * État partagé des plats favoris de l'utilisateur connecté,
 * utilisé par les boutons « cœur » (roulette, recherche, fiche recette).
 */
@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private journal = inject(JournalService);
  private auth = inject(Auth);
  private toast = inject(ToastService);
  private router = inject(Router);

  private readonly items = signal<Favorite[]>([]);
  private readonly busy = signal<ReadonlySet<string>>(new Set());

  readonly ids = computed(() => new Set(this.items().map((item) => item.idMeal)));

  constructor() {
    // Recharge (ou vide) la liste quand l'utilisateur change
    effect(() => {
      if (this.auth.user()) {
        this.refresh();
      } else {
        this.items.set([]);
      }
    });
  }

  refresh(): void {
    if (!this.auth.isLoggedIn()) return;
    this.journal.list<Favorite>('favorites').subscribe({
      next: (items) => this.items.set(items),
      error: () => {
        /* silencieux : le bouton reste utilisable */
      },
    });
  }

  isFavorite(idMeal: string): boolean {
    return this.ids().has(idMeal);
  }

  isBusy(idMeal: string): boolean {
    return this.busy().has(idMeal);
  }

  toggle(meal: FavoriteCandidate, country = ''): void {
    if (!this.auth.isLoggedIn()) {
      this.toast.info('Connecte-toi pour enregistrer tes plats favoris.');
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    if (this.isBusy(meal.idMeal)) return;

    const existing = this.items().find((item) => item.idMeal === meal.idMeal);
    this.setBusy(meal.idMeal, true);

    if (existing?.id) {
      const id = existing.id;
      this.journal.remove('favorites', id).subscribe({
        next: () => {
          this.items.update((list) => list.filter((item) => item.id !== id));
          this.setBusy(meal.idMeal, false);
          this.toast.info(`${meal.strMeal} retiré de tes favoris.`);
        },
        error: () => {
          this.setBusy(meal.idMeal, false);
          this.toast.error('Impossible de retirer ce favori.');
        },
      });
      return;
    }

    this.journal
      .addFavorite({
        idMeal: meal.idMeal,
        name: meal.strMeal,
        image: meal.strMealThumb ?? '',
        country,
      })
      .subscribe({
        next: (saved) => {
          this.items.update((list) =>
            list.some((item) => item.idMeal === saved.idMeal) ? list : [...list, saved],
          );
          this.setBusy(meal.idMeal, false);
          this.toast.success(`${meal.strMeal} ajouté à ton carnet ❤`);
        },
        error: () => {
          this.setBusy(meal.idMeal, false);
          this.toast.error("Impossible d'ajouter ce favori.");
        },
      });
  }

  /** Synchronise après un ajout fait ailleurs (ex. roulette). */
  remember(favorite: Favorite): void {
    this.items.update((list) =>
      list.some((item) => item.idMeal === favorite.idMeal) ? list : [...list, favorite],
    );
  }

  private setBusy(idMeal: string, value: boolean): void {
    this.busy.update((set) => {
      const next = new Set(set);
      if (value) next.add(idMeal);
      else next.delete(idMeal);
      return next;
    });
  }
}
