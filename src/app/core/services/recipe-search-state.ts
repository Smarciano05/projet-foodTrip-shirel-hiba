import { Injectable } from '@angular/core';
import { MealSummary } from './meal-api';

export interface RecipeSearchSnapshot {
  name: string;
  area: string;
  category: string;
  ingredient: string;
  recipes: MealSummary[];
  searched: boolean;
}

@Injectable({ providedIn: 'root' })
export class RecipeSearchState {
  private snapshot: RecipeSearchSnapshot = {
    name: '',
    area: '',
    category: '',
    ingredient: '',
    recipes: [],
    searched: false,
  };

  restore(): RecipeSearchSnapshot {
    return {
      ...this.snapshot,
      recipes: [...this.snapshot.recipes],
    };
  }

  saveCriteria(criteria: Pick<RecipeSearchSnapshot, 'name' | 'area' | 'category' | 'ingredient'>): void {
    this.snapshot = { ...this.snapshot, ...criteria };
  }

  saveResults(recipes: MealSummary[], searched: boolean): void {
    this.snapshot = { ...this.snapshot, recipes: [...recipes], searched };
  }

  clear(): void {
    this.snapshot = {
      name: '',
      area: '',
      category: '',
      ingredient: '',
      recipes: [],
      searched: false,
    };
  }
}
