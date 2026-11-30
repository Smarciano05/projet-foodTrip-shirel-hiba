import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Auth } from '../../core/auth';
import { MealApi, MealSummary } from '../../core/services/meal-api';
import { FOOD_DESTINATIONS } from '../../core/data/food-destinations';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit {
  private mealApi = inject(MealApi);
  private destroyRef = inject(DestroyRef);
  auth = inject(Auth);

  /** Recettes tirées au hasard en direct depuis TheMealDB */
  inspirations = signal<MealSummary[]>([]);
  loadingInspirations = signal(true);

  /** Bandeau défilant des destinations (doublé pour une boucle continue) */
  readonly marquee = [...FOOD_DESTINATIONS, ...FOOD_DESTINATIONS];
  readonly destinationsCount = FOOD_DESTINATIONS.length;

  readonly featured = ['Italian', 'Japanese', 'Moroccan', 'Mexican', 'India', 'Thai', 'Greek', 'French']
    .map((area) => FOOD_DESTINATIONS.find((destination) => destination.area === area))
    .filter((destination) => destination !== undefined);

  ngOnInit(): void {
    this.loadInspirations();
  }

  loadInspirations(): void {
    this.loadingInspirations.set(true);
    forkJoin(
      Array.from({ length: 4 }, () =>
        this.mealApi.random().pipe(
          map((meals) => meals[0] ?? null),
          catchError(() => of(null)),
        ),
      ),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((meals) => {
        const unique = new globalThis.Map<string, MealSummary>();
        for (const meal of meals) {
          if (meal) unique.set(meal.idMeal, meal);
        }
        this.inspirations.set([...unique.values()]);
        this.loadingInspirations.set(false);
      });
  }

  areaLabel(area?: string): string {
    const destination = FOOD_DESTINATIONS.find((item) => item.area === area);
    return destination ? `${destination.flag} ${destination.name}` : area ?? '';
  }
}
