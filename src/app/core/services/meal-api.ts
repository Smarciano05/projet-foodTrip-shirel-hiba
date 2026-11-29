import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
//récupérera les recettes.

export interface MealSummary {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strArea?: string;
  strCategory?: string;
}

export interface MealDetails extends MealSummary {
  strArea: string;
  strCategory: string;
  strInstructions: string;
  strYoutube: string;
  [key: string]: any;
}

export interface MealArea {
  strArea: string;
  strCountry: string;
}

@Injectable({ providedIn: 'root' })
export class MealApi {
  private http = inject(HttpClient);
  private base = 'https://www.themealdb.com/api/json/v1/1';

  private meals<T = MealSummary>(
    url: string,
    params: Record<string, string> = {},
  ): Observable<T[]> {
    return this.http
      .get<{ meals: T[] | null }>(`${this.base}/${url}`, { params })
      .pipe(map((res) => res.meals ?? []));
  }

  areas(): Observable<MealArea[]> {
    return this.http
      .get<{ meals: MealArea[] | null }>(`${this.base}/list.php?a=list`)
      .pipe(map((res) => res.meals ?? []));
  }

  categories(): Observable<string[]> {
    return this.http
      .get<{ meals: Array<{ strCategory: string }> | null }>(`${this.base}/list.php?c=list`)
      .pipe(map((res) => (res.meals ?? []).map(({ strCategory }) => strCategory)));
  }

  ingredients(): Observable<string[]> {
    return this.http
      .get<{ meals: Array<{ strIngredient: string }> | null }>(`${this.base}/list.php?i=list`)
      .pipe(map((res) => (res.meals ?? []).map(({ strIngredient }) => strIngredient)));
  }

  random() { return this.meals('random.php'); }
  search(name: string) { return this.meals('search.php', { s: name }); }
  byArea(area: string) { return this.meals('filter.php', { a: area }); }
  byIngredient(ingredient: string) { return this.meals('filter.php', { i: ingredient }); }
  byCategory(category: string) { return this.meals('filter.php', { c: category }); }
  lookup(id: string) { return this.meals<MealDetails>('lookup.php', { i: id }); }
}
