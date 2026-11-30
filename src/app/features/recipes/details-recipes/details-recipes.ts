import { Component, OnInit, DestroyRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeResourceUrl, Title } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { MealApi } from '../../../core/services/meal-api';
import { FOOD_DESTINATIONS } from '../../../core/data/food-destinations';
import { FavoritesStore } from '../../journal/favorites-store';
import { ToastService } from '../../../core/services/toast';
import { RecipeNutritionPanel } from '../recipe-nutrition/recipe-nutrition';

interface Meal {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strArea: string;
  strCategory: string;
  strInstructions: string;
  strYoutube: string;
  strSource?: string;
  strTags?: string | null;
  [key: string]: any;
}

const BACK_ROUTES: Record<string, { url: string; label: string }> = {
  recipes: { url: '/recipes', label: 'Retour aux recettes' },
  journal: { url: '/journal', label: 'Retour au carnet' },
  roulette: { url: '/roulette', label: 'Retour à la roulette' },
};

@Component({
  selector: 'app-details-recipes',
  standalone: true,
  imports: [CommonModule, RouterLink, RecipeNutritionPanel],
  templateUrl: './details-recipes.html',
  styleUrl: './details-recipes.scss',
})
export class DetailsRecipe implements OnInit {
  private route = inject(ActivatedRoute);
  private mealApi = inject(MealApi);
  private destroyRef = inject(DestroyRef);
  private sanitizer = inject(DomSanitizer);
  private title = inject(Title);
  readonly favorites = inject(FavoritesStore);
  private toast = inject(ToastService);

  meal = signal<Meal | null>(null);
  loading = signal(true);
  error = signal(false);
  backRoute = signal('/roulette');
  backLabel = signal('Retour à la roulette');

  /** Ingrédients cochés par l'utilisateur (liste de préparation) */
  checked = signal<ReadonlySet<number>>(new Set());

  ingredients = computed(() => {
    const recipe = this.meal();
    if (!recipe) return [];

    return Array.from({ length: 20 }, (_, index) => {
      const number = index + 1;
      return {
        name: recipe[`strIngredient${number}`]?.trim() ?? '',
        measure: recipe[`strMeasure${number}`]?.trim() ?? '',
      };
    }).filter((item) => item.name);
  });

  /** Instructions découpées en étapes lisibles */
  steps = computed(() => {
    const text = this.meal()?.strInstructions ?? '';
    return text
      .split(/\r?\n+/)
      .map((line) => line.replace(/^\s*(step\s*\d+[:.)-]?|\d+[.)-])\s*/i, '').trim())
      .filter((line) => line.length > 2);
  });

  tags = computed(() =>
    (this.meal()?.strTags ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  );

  /** Vidéo YouTube intégrée (identifiant vérifié avant usage) */
  videoUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.meal()?.strYoutube ?? '';
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
    return match
      ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${match[1]}`)
      : null;
  });

  areaLabel = computed(() => {
    const area = this.meal()?.strArea ?? '';
    const destination = FOOD_DESTINATIONS.find((item) => item.area === area);
    return destination ? `${destination.flag} ${destination.name}` : area;
  });

  progress = computed(() => {
    const total = this.ingredients().length;
    return total ? Math.round((this.checked().size / total) * 100) : 0;
  });

  ngOnInit(): void {
    this.favorites.refresh();

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const back = BACK_ROUTES[params.get('from') ?? ''] ?? BACK_ROUTES['roulette'];
        this.backRoute.set(back.url);
        this.backLabel.set(back.label);
      });

    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');

          this.loading.set(true);
          this.error.set(false);
          this.meal.set(null);
          this.checked.set(new Set());

          if (!id) {
            this.loading.set(false);
            this.error.set(true);
            return of([]);
          }

          return this.mealApi.lookup(id).pipe(
            catchError(() => {
              this.error.set(true);
              return of([]);
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((meals) => {
        this.meal.set(meals[0] ?? null);
        if (!meals.length) this.error.set(true);
        if (meals[0]) this.title.setTitle(`${meals[0].strMeal} · Food Trip`);
      });
  }

  toggleIngredient(index: number): void {
    this.checked.update((set) => {
      const next = new Set(set);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  toggleFavorite(): void {
    const meal = this.meal();
    if (meal) this.favorites.toggle(meal, this.areaLabel());
  }

  ingredientImage(name: string): string {
    return `https://www.themealdb.com/images/ingredients/${encodeURIComponent(name)}-small.png`;
  }

  hideImage(event: Event): void {
    (event.target as HTMLImageElement).style.visibility = 'hidden';
  }

  // ---------- Bonus : liste de courses ----------
  /** Ingrédients pas encore cochés (= à acheter) */
  shoppingItems = computed(() =>
    this.ingredients().filter((_, index) => !this.checked().has(index)),
  );

  private shoppingText(): string {
    const meal = this.meal();
    const lines = this.shoppingItems().map((item) =>
      `☐ ${item.name}${item.measure ? ' — ' + item.measure : ''}`,
    );
    return `Liste de courses · ${meal?.strMeal ?? ''}\n\n${lines.join('\n')}\n\n— Food Trip`;
  }

  copyShoppingList(): void {
    const text = this.shoppingText();
    if (!navigator.clipboard) {
      this.toast.error('Copie impossible sur ce navigateur : utilise le téléchargement.');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => this.toast.success(`Liste de courses copiée (${this.shoppingItems().length} article(s)).`),
      () => this.toast.error('Copie refusée par le navigateur : utilise le téléchargement.'),
    );
  }

  downloadShoppingList(): void {
    const blob = new Blob([this.shoppingText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = (this.meal()?.strMeal ?? 'recette').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `courses-${slug}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  scrollToVideo(): void {
    document.getElementById('video')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  print(): void {
    window.print();
  }
}
