import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, defer, from, map, mergeMap, of, shareReplay, switchMap, tap, toArray } from 'rxjs';
import { USDA_API_KEY } from '../config/api-keys';
import { safeStorage } from '../storage';

/** Valeurs nutritionnelles (énergie en kcal, sodium en mg, le reste en g). */
export interface Nutrients {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  sugars: number;
  sodium: number;
}

export interface IngredientNutrition {
  /** Aliment USDA retenu (ex. « Garlic, raw ») */
  match: string;
  fdcId: number;
  per100g: Nutrients;
  /** Table embarquée (USDA SR Legacy) ou API en ligne */
  source?: 'table' | 'api';
}

export type LineStatus = 'ok' | 'unquantified' | 'not-found' | 'error' | 'rate-limited';

export interface NutritionLine {
  name: string;
  measure: string;
  grams: number | null;
  status: LineStatus;
  nutrition: IngredientNutrition | null;
  /** Apport de cet ingrédient pour la quantité estimée */
  contribution: Nutrients | null;
}

export interface RecipeNutrition {
  lines: NutritionLine[];
  total: Nutrients;
  /** Nombre d'ingrédients réellement comptés dans le total */
  counted: number;
  rateLimited: boolean;
}

interface FdcSearchResponse {
  foods?: Array<{
    fdcId: number;
    description: string;
    foodNutrients?: Array<{ nutrientNumber?: string; nutrientName?: string; unitName?: string; value?: number }>;
  }>;
}

const FDC_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const CACHE_PREFIX = 'ft-nutrition-v3:';

export const EMPTY_NUTRIENTS: Nutrients = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, sugars: 0, sodium: 0 };

// ---------- Estimation des grammes à partir des mesures TheMealDB ----------

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

/** Masse (g) d'une unité de mesure */
// `(?:^|[\d\s(])` : l'unité peut être collée au nombre (« 1kg », « 200ml »)
const U = (unit: string) => new RegExp(`(?:^|[\\d\\s(])(?:${unit})(?![a-z])`);
const UNITS: Array<[RegExp, number]> = [
  [U('kg|kilos?|kilograms?'), 1000],
  [U('mg'), 0.001],
  [U('g|gr|grams?|grammes?'), 1],
  [U('ml'), 1],
  [U('cl'), 10],
  [U('dl'), 100],
  [U('l|litres?|liters?'), 1000],
  [U('tbsp|tbs|tblsp|tbl|tablespoons?'), 15],
  [U('tsp|teaspoons?'), 5],
  [U('cups?'), 240],
  [U('oz|ounces?'), 28.35],
  [U('lbs?|pounds?'), 453.6],
  [/pinch(es)?/, 0.4],
  [/dash(es)?|splash/, 1],
  [/cloves?/, 5],
  [/slices?/, 25],
  [U('cans?|tins?'), 400],
  [/handfuls?/, 30],
  [/sprigs?/, 1],
  [/bunch(es)?/, 50],
  [/sticks?/, 113],
  [/knobs?/, 15],
  [/leaves|leaf/, 0.5],
  [/fillets?/, 150],
];

/** Poids moyen d'une pièce (g), selon l'ingrédient */
const PIECE_WEIGHTS: Array<[RegExp, number]> = [
  [/egg yolk/, 17],
  [/egg white/, 33],
  [/\beggs?\b/, 50],
  [/shallot/, 30],
  [/garlic/, 5],
  [/spring onion|scallion/, 15],
  [/onion/, 110],
  [/cherry tomato/, 15],
  [/tomato/, 120],
  [/potato/, 170],
  [/carrot/, 60],
  [/lemon|lime/, 60],
  [/apple/, 180],
  [/banana/, 120],
  [/chilli|chili|jalapeno/, 15],
  [/bell pepper|red pepper|green pepper|yellow pepper/, 150],
  [/avocado/, 150],
  [/chicken breast/, 170],
  [/chicken thigh/, 110],
  [/chicken leg|drumstick/, 120],
  [/courgette|zucchini/, 200],
  [/aubergine|eggplant/, 300],
  [/cucumber/, 300],
  [/tortilla|pitta|pita|naan/, 45],
  [/bay lea/, 0.2],
  [/sausage/, 60],
];

const NOT_QUANTIFIED = /to taste|to serve|garnish|sprinkl|drizzle|for frying|as needed|as required|optional|dusting/;

function parseQuantity(text: string): number | null {
  let normalized = text;
  for (const [symbol, value] of Object.entries(UNICODE_FRACTIONS)) {
    normalized = normalized.replace(new RegExp(`(\\d)?\\s*${symbol}`, 'g'), (_, whole) =>
      ` ${(whole ? Number(whole) : 0) + value} `,
    );
  }
  // « 1 1/2 »
  const mixed = normalized.match(/(\d+)\s+(\d+)\/(\d+)/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  // « 1/2 »
  const fraction = normalized.match(/(\d+)\/(\d+)/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  // « 2-3 » → moyenne
  const range = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:-|to)\s*(\d+(?:[.,]\d+)?)/);
  if (range) return (parseFloat(range[1].replace(',', '.')) + parseFloat(range[2].replace(',', '.'))) / 2;
  const number = normalized.match(/\d+(?:[.,]\d+)?/);
  return number ? parseFloat(number[0].replace(',', '.')) : null;
}

/**
 * Estime la masse (g) d'un ingrédient à partir de sa mesure TheMealDB.
 * Renvoie null si la mesure n'est pas quantifiable (« to taste », vide…).
 */
export function estimateGrams(name: string, measure: string): number | null {
  const m = (measure ?? '').toLowerCase().trim();
  const n = (name ?? '').toLowerCase();
  if (!m || NOT_QUANTIFIED.test(m)) return null;

  const quantity = parseQuantity(m);
  const unit = UNITS.find(([pattern]) => pattern.test(m));

  if (unit) {
    return Math.round((quantity ?? 1) * unit[1] * 10) / 10;
  }
  if (quantity === null) return null;

  // Pièces : « 2 », « 1 large », « 3 medium »
  const piece = PIECE_WEIGHTS.find(([pattern]) => pattern.test(n))?.[1] ?? 100;
  const size = /large|big/.test(m) ? 1.3 : /small/.test(m) ? 0.7 : 1;
  return Math.round(quantity * piece * size * 10) / 10;
}

function scale(nutrients: Nutrients, grams: number): Nutrients {
  const factor = grams / 100;
  return {
    kcal: nutrients.kcal * factor,
    protein: nutrients.protein * factor,
    fat: nutrients.fat * factor,
    carbs: nutrients.carbs * factor,
    fiber: nutrients.fiber * factor,
    sugars: nutrients.sugars * factor,
    sodium: nutrients.sodium * factor,
  };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    fat: a.fat + b.fat,
    carbs: a.carbs + b.carbs,
    fiber: a.fiber + b.fiber,
    sugars: a.sugars + b.sugars,
    sodium: a.sodium + b.sodium,
  };
}

// ---------- Table embarquée ----------

type TableEntry = [string, number[]];

/** Cherche un ingrédient dans la table (nom exact, puis singulier/pluriel, puis sans adjectifs). */
export function lookupTable(table: Record<string, TableEntry>, key: string): TableEntry | undefined {
  const variants = [
    key,
    key.replace(/s$/, ''),
    `${key}s`,
    key.replace(/es$/, ''),
    key.replace(NOISE, ' ').replace(/\s+/g, ' ').trim(),
  ];
  for (const variant of variants) {
    if (variant && table[variant]) return table[variant];
  }
  return undefined;
}

// ---------- Correspondance ingrédient TheMealDB → aliment USDA ----------

/** Termes britanniques / TheMealDB → vocabulaire USDA */
const SYNONYMS: Array<[RegExp, string]> = [
  [/minced beef|beef mince|ground beef/, 'beef ground'],
  [/minced lamb|lamb mince/, 'lamb ground'],
  [/minced pork|pork mince/, 'pork ground'],
  [/lasagne sheets?|lasagne/, 'pasta dry'],
  [/spaghetti|penne|rigatoni|fusilli|tagliatelle|linguine|macaroni/, 'pasta dry'],
  [/creme fraiche|crème fraîche|sour cream/, 'cream sour'],
  [/double cream|heavy cream/, 'cream heavy whipping'],
  [/single cream/, 'cream light'],
  [/plain flour|all purpose flour|flour/, 'wheat flour white all-purpose'],
  [/caster sugar|granulated sugar|^sugar$/, 'sugars granulated'],
  [/icing sugar/, 'sugars powdered'],
  [/brown sugar/, 'sugars brown'],
  [/courgettes?/, 'zucchini raw'],
  [/aubergines?/, 'eggplant raw'],
  [/spring onions?|scallions?/, 'onions spring or scallions raw'],
  [/coriander leaves|fresh coriander|cilantro/, 'coriander cilantro leaves raw'],
  [/chopped tomatoes|tinned tomatoes|canned tomatoes/, 'tomatoes red ripe canned'],
  [/tomato puree|tomato paste/, 'tomato products canned paste'],
  [/mozzarella/, 'cheese mozzarella'],
  [/parmesan/, 'cheese parmesan'],
  [/cheddar/, 'cheese cheddar'],
  [/olive oil/, 'oil olive'],
  [/vegetable oil|sunflower oil/, 'oil vegetable'],
  [/chicken stock|chicken broth/, 'soup chicken broth'],
  [/beef stock|beef broth/, 'soup beef broth'],
];

/** Mots de préparation sans intérêt pour la recherche */
const NOISE = /\b(chopped|minced|diced|sliced|grated|fresh|freshly|finely|large|small|medium|balls?|leaves|whole|boneless|skinless|peeled|tinned|to serve)\b/g;

/** Formes transformées à éviter si la recette ne les demande pas */
const PROCESSED = /dried|dehydrated|powder|sun-dried|freeze|babyfood|infant|frozen|flakes|crisps?|chips|candied|sweetened|imitation/;

export function usdaQuery(name: string): string {
  const lower = name.trim().toLowerCase();
  const synonym = SYNONYMS.find(([pattern]) => pattern.test(lower));
  if (synonym) return synonym[1];
  return lower.replace(NOISE, ' ').replace(/\s+/g, ' ').trim() || lower;
}

/** Choisit le meilleur aliment parmi les résultats USDA. */
export function pickBestFood<T extends { description: string }>(query: string, foods: T[]): T | undefined {
  const words = query
    .split(' ')
    .filter((word) => word.length > 2)
    .map((word) => word.replace(/(es|s)$/, ''));
  let best: T | undefined;
  let bestScore = -Infinity;
  foods.forEach((food, index) => {
    const description = food.description.toLowerCase();
    const hits = words.filter((word) => description.includes(word)).length;
    let score = hits * 2 + (hits === words.length ? 3 : 0) - index * 0.5;
    if (/\braw\b/.test(description) && !/cooked|canned|paste|broth/.test(query)) score += 2;
    if (PROCESSED.test(description) && !PROCESSED.test(query)) score -= 6;
    if (score > bestScore) {
      bestScore = score;
      best = food;
    }
  });
  return best;
}

/**
 * Valeurs nutritionnelles via l'API USDA FoodData Central.
 * Les résultats sont mis en cache (mémoire + localStorage) pour économiser le quota.
 */
@Injectable({ providedIn: 'root' })
export class NutritionService {
  private http = inject(HttpClient);
  private memory = new Map<string, IngredientNutrition | null>();

  /**
   * Table USDA embarquée (ingrédients TheMealDB → valeurs pour 100 g).
   * Chargée à la demande dans un fichier séparé : aucun quota, aucun réseau.
   */
  private readonly table$ = defer(() => import('../data/nutrition-table')).pipe(
    map((module) => module.NUTRITION_TABLE),
    shareReplay(1),
  );

  /** L'API en ligne n'est utilisée qu'avec une vraie clé (DEMO_KEY : ~10 requêtes/heure). */
  readonly apiEnabled = USDA_API_KEY !== 'DEMO_KEY';

  /** Valeurs pour 100 g d'un ingrédient (null si introuvable). */
  ingredient(name: string): Observable<IngredientNutrition | null> {
    const key = name.trim().toLowerCase();
    if (this.memory.has(key)) return of(this.memory.get(key) ?? null);

    return this.table$.pipe(
      switchMap((table) => {
        const entry = lookupTable(table, key);
        if (entry) {
          const result: IngredientNutrition = {
            match: entry[0],
            fdcId: 0,
            source: 'table',
            per100g: {
              kcal: entry[1][0],
              protein: entry[1][1],
              fat: entry[1][2],
              carbs: entry[1][3],
              fiber: entry[1][4],
              sugars: entry[1][5],
              sodium: entry[1][6],
            },
          };
          this.memory.set(key, result);
          return of(result);
        }
        return this.apiEnabled ? this.fromApi(key) : of(null);
      }),
    );
  }

  /** Secours : recherche en ligne dans USDA FoodData Central (erreur HTTP propagée). */
  private fromApi(key: string): Observable<IngredientNutrition | null> {

    const stored = safeStorage.get(CACHE_PREFIX + key);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as IngredientNutrition | null;
        this.memory.set(key, parsed);
        return of(parsed);
      } catch {
        /* cache corrompu : on interroge l'API */
      }
    }

    const params = new HttpParams()
      .set('query', usdaQuery(key))
      .set('dataType', 'Foundation,SR Legacy')
      .set('pageSize', '6')
      .set('api_key', USDA_API_KEY);

    return this.http.get<FdcSearchResponse>(FDC_URL, { params }).pipe(
      map((response) => {
        const food = pickBestFood(usdaQuery(key), response.foods ?? []);
        return food
          ? { match: food.description, fdcId: food.fdcId, source: 'api' as const, per100g: this.extract(food.foodNutrients ?? []) }
          : null;
      }),
      tap((result) => {
        this.memory.set(key, result);
        safeStorage.set(CACHE_PREFIX + key, JSON.stringify(result));
      }),
    );
  }

  /** Calcule les apports de toute une recette (3 requêtes en parallèle maximum). */
  recipe(ingredients: Array<{ name: string; measure: string }>): Observable<RecipeNutrition> {
    return from(ingredients.map((ingredient, index) => ({ ...ingredient, index }))).pipe(
      mergeMap(
        (ingredient) => {
          const grams = estimateGrams(ingredient.name, ingredient.measure);
          return this.ingredient(ingredient.name).pipe(
            map<IngredientNutrition | null, NutritionLine & { index: number }>((nutrition) => ({
              index: ingredient.index,
              name: ingredient.name,
              measure: ingredient.measure,
              grams,
              nutrition,
              status: !nutrition ? 'not-found' : grams === null ? 'unquantified' : 'ok',
              contribution: nutrition && grams !== null ? scale(nutrition.per100g, grams) : null,
            })),
            catchError((error: unknown) =>
              of({
                index: ingredient.index,
                name: ingredient.name,
                measure: ingredient.measure,
                grams,
                nutrition: null,
                contribution: null,
                status: (error instanceof HttpErrorResponse && (error.status === 429 || error.status === 403)
                  ? 'rate-limited'
                  : 'error') as LineStatus,
              }),
            ),
          );
        },
        3,
      ),
      toArray(),
      map((lines) => {
        const ordered = lines.sort((a, b) => a.index - b.index).map(({ index: _index, ...line }) => line);
        const counted = ordered.filter((line) => line.contribution);
        return {
          lines: ordered,
          total: counted.reduce((sum, line) => addNutrients(sum, line.contribution!), EMPTY_NUTRIENTS),
          counted: counted.length,
          rateLimited: ordered.some((line) => line.status === 'rate-limited'),
        };
      }),
    );
  }

  private extract(
    nutrients: Array<{ nutrientNumber?: string; nutrientName?: string; unitName?: string; value?: number }>,
  ): Nutrients {
    const find = (...numbers: string[]) => {
      for (const number of numbers) {
        const nutrient = nutrients.find((item) => item.nutrientNumber === number && item.value != null);
        if (nutrient) return nutrient;
      }
      return undefined;
    };
    const value = (...numbers: string[]) => find(...numbers)?.value ?? 0;

    // Énergie : kcal (208, ou facteurs d'Atwater 957/958), sinon kJ (268) convertis
    const kcalEntry = find('208', '958', '957');
    const kcal =
      kcalEntry && kcalEntry.unitName?.toUpperCase() !== 'KJ'
        ? kcalEntry.value ?? 0
        : value('268') / 4.184;

    return {
      kcal,
      protein: value('203'),
      fat: value('204'),
      carbs: value('205'),
      fiber: value('291'),
      sugars: value('269', '269.3'),
      sodium: value('307'),
    };
  }
}
