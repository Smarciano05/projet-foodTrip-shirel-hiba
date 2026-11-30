import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MealApi, MealSummary } from '../../core/services/meal-api';
import { Country, CountryInfo } from '../../core/services/country';
import { FOOD_DESTINATIONS, FoodDestination } from '../../core/data/food-destinations';
import { JournalService } from '../journal/journal.service';
import { FavoritesStore } from '../journal/favorites-store';
import { Auth } from '../../core/auth';
import { ToastService } from '../../core/services/toast';

const LOGIN_MESSAGE = 'Connecte-toi pour enregistrer tes découvertes dans le carnet.';

const WHEEL_COLORS = ['#c4472c', '#e9a23b', '#4f6b4a', '#6d2f4f'];
const SPIN_DURATION_MS = 4500;
const MEALS_PREVIEW = 8;

@Component({
  selector: 'app-roulette',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './roulette.html',
  styleUrl: './roulette.scss',
})
export class Roulette implements OnDestroy {
  private mealApi = inject(MealApi);
  private countryApi = inject(Country);
  private journalService = inject(JournalService);
  private auth = inject(Auth);
  private toast = inject(ToastService);
  readonly favorites = inject(FavoritesStore);

  journalMessage = signal('');

  rotation = 0;

  countries = signal<FoodDestination[]>(FOOD_DESTINATIONS);
  selectedCountry = signal<FoodDestination | null>(null);
  centerFlag = signal('🌍');

  /** Informations détaillées (REST Countries via countries.dev) */
  countryInfo = signal<CountryInfo | null>(null);
  loadingInfo = signal(false);

  meals = signal<MealSummary[]>([]);
  loadingMeals = signal(false);
  noMeals = signal(false);
  mealError = signal(false);
  spinning = signal(false);
  showAllMeals = signal(false);
  wheelCountries = signal<FoodDestination[]>(FOOD_DESTINATIONS);
  spinCount = signal(0);

  readonly segmentAngle = computed(() => 360 / Math.max(this.wheelCountries().length, 1));

  visibleMeals = computed(() =>
    this.showAllMeals() ? this.meals() : this.meals().slice(0, MEALS_PREVIEW),
  );

  languages = computed(() =>
    (this.countryInfo()?.languages ?? []).map((language) => language.name).slice(0, 3).join(', '),
  );

  currency = computed(() => {
    const currency = this.countryInfo()?.currencies?.[0];
    return currency ? `${currency.name}${currency.symbol ? ' (' + currency.symbol + ')' : ''}` : '';
  });

  private flagTimer?: ReturnType<typeof setTimeout>;
  private spinTimer?: ReturnType<typeof setTimeout>;
  private readonly mealsByArea = new Map<string, MealSummary[]>();

  get wheelBackground(): string {
    const countries = this.wheelCountries();
    if (countries.length === 0) {
      return WHEEL_COLORS[0];
    }

    const segmentAngle = 360 / countries.length;
    const segments = countries.map((_, index) => {
      const start = index * segmentAngle;
      const end = (index + 1) * segmentAngle;
      const color = WHEEL_COLORS[index % WHEEL_COLORS.length];
      return `${color} ${start}deg ${end}deg`;
    });

    return `conic-gradient(${segments.join(', ')})`;
  }

  ngOnDestroy(): void {
    if (this.flagTimer) {
      clearTimeout(this.flagTimer);
    }
    if (this.spinTimer) {
      clearTimeout(this.spinTimer);
    }
  }

  spinWheel(): void {
    if (this.spinning() || this.countries().length === 0) {
      return;
    }

    this.spinning.set(true);
    this.selectedCountry.set(null);
    this.countryInfo.set(null);
    this.meals.set([]);
    this.noMeals.set(false);
    this.mealError.set(false);
    this.loadingMeals.set(false);
    this.showAllMeals.set(false);
    this.journalMessage.set('');

    const available = this.countries();
    const country = available[Math.floor(Math.random() * available.length)];
    this.centerFlag.set(
      available[Math.floor(Math.random() * available.length)].flag
    );

    const wheelCountries = this.wheelCountries();
    const segmentAngle = 360 / wheelCountries.length;
    const countryIndex = wheelCountries.indexOf(country);
    const targetAngle =
      360 - (countryIndex * segmentAngle + segmentAngle / 2);
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 3));

    // La rotation est cumulée : on ajoute seulement l'écart nécessaire
    // pour que le segment choisi s'arrête exactement sous le pointeur.
    const current = ((this.rotation % 360) + 360) % 360;
    const delta = (((targetAngle - current) % 360) + 360) % 360;
    this.rotation += extraSpins + delta;

    const spinStartedAt = Date.now();
    this.animateCenterFlag(available, country, spinStartedAt);
    this.spinTimer = setTimeout(
      () => this.finishSpin(country),
      SPIN_DURATION_MS
    );
  }

  private animateCenterFlag(
    countries: FoodDestination[],
    selected: FoodDestination,
    startedAt: number,
  ): void {
    const elapsed = Date.now() - startedAt;
    if (elapsed >= SPIN_DURATION_MS) {
      return;
    }

    const alternatives = countries.filter((country) => country !== selected);
    const choices = alternatives.length ? alternatives : countries;
    this.centerFlag.set(
      choices[Math.floor(Math.random() * choices.length)].flag
    );

    const progress = elapsed / SPIN_DURATION_MS;
    const nextDelay = 70 + 260 * progress ** 2;
    this.flagTimer = setTimeout(
      () => this.animateCenterFlag(countries, selected, startedAt),
      Math.min(nextDelay, SPIN_DURATION_MS - elapsed)
    );
  }

  private finishSpin(country: FoodDestination): void {
    if (this.flagTimer) {
      clearTimeout(this.flagTimer);
    }

    this.centerFlag.set(country.flag);
    this.selectedCountry.set(country);
    this.spinning.set(false);
    this.spinCount.update((count) => count + 1);
    this.recordCountry(country);
    this.loadCountryInfo(country);
    this.loadMeals(country);

    // Amène la fiche pays à l'écran
    setTimeout(() =>
      document.getElementById('destination')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  toggleFavorite(meal: MealSummary): void {
    this.favorites.toggle(meal, this.selectedCountry()?.name ?? '');
  }

  private recordCountry(country: FoodDestination): void {
    if (!this.auth.isLoggedIn()) {
      this.journalMessage.set(LOGIN_MESSAGE);
      return;
    }
    this.journalService
      .addTasted({
        code: country.code,
        name: country.name,
        flag: country.flag,
        date: new Date().toISOString().slice(0, 10),
      })
      .subscribe({
        next: (added) => {
          if (added) this.toast.success(`${country.flag} ${country.name} tamponné dans ton passeport !`);
        },
        error: () => this.journalMessage.set(LOGIN_MESSAGE),
      });
  }

  private loadCountryInfo(country: FoodDestination): void {
    this.loadingInfo.set(true);
    this.countryApi.getByCode(country.code).subscribe({
      next: (info) => {
        // On ignore une réponse arrivée après un nouveau tirage
        if (this.selectedCountry() !== country) return;
        this.countryInfo.set(info);
        this.loadingInfo.set(false);
      },
      error: () => this.loadingInfo.set(false),
    });
  }

  private loadMeals(country: FoodDestination): void {
    const cachedMeals = this.mealsByArea.get(country.area);
    if (cachedMeals) {
      this.meals.set(cachedMeals);
      this.noMeals.set(cachedMeals.length === 0);
      return;
    }

    this.loadingMeals.set(true);
    this.mealApi.byArea(country.area).subscribe({
      next: (meals) => {
        this.mealsByArea.set(country.area, meals);
        if (this.selectedCountry() !== country) return;
        this.meals.set(meals);
        this.noMeals.set(meals.length === 0);
        this.loadingMeals.set(false);
      },
      error: (error) => {
        console.error(`Erreur de chargement des recettes pour ${country.area} :`, error);
        this.mealError.set(true);
        this.loadingMeals.set(false);
      },
    });
  }

  retryMeals(): void {
    const country = this.selectedCountry();
    if (!country) return;
    this.mealError.set(false);
    this.loadMeals(country);
  }
}
