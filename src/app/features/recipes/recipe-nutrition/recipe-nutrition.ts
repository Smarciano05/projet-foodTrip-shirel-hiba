import { Component, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LineStatus, Nutrients, NutritionService, RecipeNutrition } from '../../../core/services/nutrition';

/**
 * Bonus : valeurs nutritionnelles d'une recette et de chacun de ses ingrédients
 * (USDA FoodData Central).
 */
@Component({
  selector: 'app-recipe-nutrition',
  imports: [DecimalPipe],
  templateUrl: './recipe-nutrition.html',
  styleUrl: './recipe-nutrition.scss',
})
export class RecipeNutritionPanel {
  private nutritionService = inject(NutritionService);

  /** Ingrédients de la recette (nom + mesure TheMealDB) */
  ingredients = input.required<Array<{ name: string; measure: string }>>();

  nutrition = signal<RecipeNutrition | null>(null);
  loadingNutrition = signal(false);
  nutritionError = signal('');
  servings = signal(4);
  expandedLine = signal<number | null>(null);

  readonly nutrientRows: Array<{ key: keyof Nutrients; label: string; unit: string }> = [
    { key: 'kcal', label: 'Énergie', unit: 'kcal' },
    { key: 'protein', label: 'Protéines', unit: 'g' },
    { key: 'carbs', label: 'Glucides', unit: 'g' },
    { key: 'sugars', label: 'dont sucres', unit: 'g' },
    { key: 'fat', label: 'Lipides', unit: 'g' },
    { key: 'fiber', label: 'Fibres', unit: 'g' },
    { key: 'sodium', label: 'Sodium', unit: 'mg' },
  ];

  /** Apports pour une portion */
  perServing = computed<Nutrients | null>(() => {
    const result = this.nutrition();
    if (!result) return null;
    const count = this.servings();
    const total = result.total;
    return {
      kcal: total.kcal / count,
      protein: total.protein / count,
      fat: total.fat / count,
      carbs: total.carbs / count,
      fiber: total.fiber / count,
      sugars: total.sugars / count,
      sodium: total.sodium / count,
    };
  });

  /** Répartition de l'énergie entre macronutriments (en %) */
  macroSplit = computed(() => {
    const total = this.nutrition()?.total;
    if (!total) return null;
    const protein = total.protein * 4;
    const carbs = total.carbs * 4;
    const fat = total.fat * 9;
    const sum = protein + carbs + fat;
    if (!sum) return null;
    return {
      protein: Math.round((protein / sum) * 100),
      carbs: Math.round((carbs / sum) * 100),
      fat: Math.max(0, 100 - Math.round((protein / sum) * 100) - Math.round((carbs / sum) * 100)),
    };
  });

  computeNutrition(): void {
    if (this.loadingNutrition()) return;
    this.loadingNutrition.set(true);
    this.nutritionError.set('');
    this.nutritionService.recipe(this.ingredients()).subscribe({
      next: (result) => {
        this.nutrition.set(result);
        this.loadingNutrition.set(false);
        if (result.rateLimited) {
          this.nutritionError.set(
            "Le quota de l'API USDA est atteint : certains ingrédients n'ont pas pu être analysés. Réessaie plus tard (les résultats déjà obtenus sont mémorisés).",
          );
        } else if (!result.counted) {
          this.nutritionError.set("Aucun ingrédient de cette recette n'a pu être quantifié.");
        }
      },
      error: () => {
        this.loadingNutrition.set(false);
        this.nutritionError.set('Le service USDA ne répond pas. Réessaie dans un instant.');
      },
    });
  }

  changeServings(delta: number): void {
    this.servings.update((count) => Math.min(12, Math.max(1, count + delta)));
  }

  toggleLine(index: number): void {
    this.expandedLine.update((current) => (current === index ? null : index));
  }

  lineStatusLabel(status: LineStatus): string {
    switch (status) {
      case 'unquantified': return 'Quantité non précisée';
      case 'not-found': return 'Absent de la base USDA';
      case 'rate-limited': return 'Quota USDA atteint';
      case 'error': return 'Erreur de chargement';
      default: return '';
    }
  }
}
