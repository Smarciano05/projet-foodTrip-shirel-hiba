import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { FOOD_DESTINATIONS } from '../../core/data/food-destinations';
import { MealApi, MealSummary } from '../../core/services/meal-api';
import { RecipeSearchState } from '../../core/services/recipe-search-state';
import { ToastService } from '../../core/services/toast';
import { FavoritesStore } from '../journal/favorites-store';

@Component({
  selector: 'app-recipes',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './recipes.html',
  styleUrl: './recipes.scss'
})
export class Recipes implements OnInit {
  private readonly mealApi = inject(MealApi);
  private readonly searchState = inject(RecipeSearchState);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly favorites = inject(FavoritesStore);
  private searchId = 0;

  readonly areas = FOOD_DESTINATIONS;
  readonly categories = signal<string[]>([]);
  readonly ingredients = signal<string[]>([]);
  readonly recipes = signal<MealSummary[]>([]);
  readonly searched = signal(false);
  readonly loading = signal(false);
  readonly loadingFilters = signal(true);
  readonly error = signal('');
  readonly surprising = signal(false);

  name = '';
  selectedArea = '';
  selectedCategory = '';
  selectedIngredient = '';

  ngOnInit(): void {
    const saved = this.searchState.restore();
    this.name = saved.name;
    this.selectedArea = saved.area;
    this.selectedCategory = saved.category;
    this.selectedIngredient = saved.ingredient;
    this.recipes.set(saved.recipes);
    this.searched.set(saved.searched);
    this.favorites.refresh();

    // Arrivée depuis la roulette : /recipes?area=Italian
    const area = this.route.snapshot.queryParamMap.get('area');
    if (area && FOOD_DESTINATIONS.some((destination) => destination.area === area)) {
      this.name = '';
      this.selectedIngredient = '';
      this.selectedCategory = '';
      this.selectedArea = area;
      this.searchRecipes();
    }

    forkJoin({
      categories: this.mealApi.categories(),
      ingredients: this.mealApi.ingredients(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          this.categories.set(options.categories);
          this.ingredients.set(options.ingredients);
          this.loadingFilters.set(false);
        },
        error: () => {
          this.loadingFilters.set(false);
          this.error.set('Impossible de charger les filtres. Tu peux toujours rechercher par nom.');
        },
      });
  }

  searchRecipes(): void {
    const name = this.name.trim();
    const filters = [
      name ? this.mealApi.search(name) : null,
      this.selectedIngredient ? this.mealApi.byIngredient(this.selectedIngredient) : null,
      this.selectedArea ? this.mealApi.byArea(this.selectedArea) : null,
      this.selectedCategory ? this.mealApi.byCategory(this.selectedCategory) : null,
    ].filter((request) => request !== null);

    if (!filters.length) {
      this.error.set('Saisis un nom ou sélectionne au moins un filtre pour lancer la recherche.');
      return;
    }

    const currentSearchId = ++this.searchId;
    this.loading.set(true);
    this.searched.set(true);
    this.error.set('');
    this.searchState.saveCriteria({
      name,
      area: this.selectedArea,
      category: this.selectedCategory,
      ingredient: this.selectedIngredient,
    });
    this.searchState.saveResults([], true);

    forkJoin(filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultSets) => {
          if (currentSearchId !== this.searchId) return;

          const [primary, ...otherSets] = resultSets;
          const otherIds = otherSets.map(
            (set) => new Set(set.map((recipe) => recipe.idMeal)),
          );
          const matches = primary.filter((recipe) =>
            otherIds.every((ids) => ids.has(recipe.idMeal)),
          );

          this.recipes.set(matches);
          this.searchState.saveResults(matches, true);
          this.loading.set(false);
        },
        error: () => {
          if (currentSearchId !== this.searchId) return;
          this.loading.set(false);
          this.error.set('La recherche de recettes a échoué. Vérifie ta connexion et réessaie.');
          this.recipes.set([]);
          this.searchState.saveResults([], true);
        },
      });
  }

  clearFilters(): void {
    this.searchId++;
    this.name = '';
    this.selectedArea = '';
    this.selectedCategory = '';
    this.selectedIngredient = '';
    this.loading.set(false);
    this.recipes.set([]);
    this.searched.set(false);
    this.error.set('');
    this.searchState.clear();
  }

  areaLabel(area: string): string {
    const destination = FOOD_DESTINATIONS.find((country) => country.area === area);
    return destination ? `${destination.flag} ${destination.name}` : area;
  }

  /** Raccourci : recherche directe par catégorie. */
  searchCategory(category: string): void {
    this.selectedCategory = this.selectedCategory === category ? '' : category;
    if (!this.selectedCategory && !this.name.trim() && !this.selectedArea && !this.selectedIngredient) {
      this.clearFilters();
      return;
    }
    this.searchRecipes();
  }

  /** Ouvre une recette au hasard (TheMealDB random.php). */
  surpriseMe(): void {
    this.surprising.set(true);
    this.mealApi
      .random()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([meal]) => {
          this.surprising.set(false);
          if (meal) {
            this.router.navigate(['/details-recipes', meal.idMeal], { queryParams: { from: 'recipes' } });
          }
        },
        error: () => {
          this.surprising.set(false);
          this.toast.error('Impossible de tirer une recette au hasard. Réessaie.');
        },
      });
  }

  toggleFavorite(recipe: MealSummary): void {
    this.favorites.toggle(recipe, recipe.strArea ? this.areaLabel(recipe.strArea) : '');
  }
}
