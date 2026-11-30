import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { NutritionService, estimateGrams, pickBestFood, usdaQuery } from './nutrition';

describe('estimateGrams', () => {
  it('convertit les unités de mesure courantes', () => {
    expect(estimateGrams('Flour', '200g')).toBe(200);
    expect(estimateGrams('Flour', '1kg')).toBe(1000);
    expect(estimateGrams('Milk', '250 ml')).toBe(250);
    expect(estimateGrams('Olive Oil', '2 tbsp')).toBe(30);
    expect(estimateGrams('Salt', '1/2 tsp')).toBe(2.5);
    expect(estimateGrams('Rice', '1 ½ cups')).toBe(360);
    expect(estimateGrams('Beef', '1 lb')).toBe(453.6);
    expect(estimateGrams('Garlic', '3 cloves')).toBe(15);
  });

  it('utilise un poids moyen par pièce', () => {
    expect(estimateGrams('Eggs', '2')).toBe(100);
    expect(estimateGrams('Onion', '1 large')).toBe(143);
    expect(estimateGrams('Mystery', '1')).toBe(100);
  });

  it('ignore les quantités non précisées', () => {
    expect(estimateGrams('Salt', 'to taste')).toBeNull();
    expect(estimateGrams('Parsley', 'Garnish')).toBeNull();
    expect(estimateGrams('Pepper', '')).toBeNull();
  });
});

describe('correspondance USDA', () => {
  it('traduit les termes britanniques et retire les mots de préparation', () => {
    expect(usdaQuery('Minced Beef')).toBe('beef ground');
    expect(usdaQuery('Creme Fraiche')).toBe('cream sour');
    expect(usdaQuery('Carrots')).toBe('carrots');
    expect(usdaQuery('Chopped Parsley')).toBe('parsley');
  });

  it('préfère l\'aliment cru aux formes déshydratées', () => {
    const foods = [
      { description: 'Carrots, dehydrated' },
      { description: 'Carrot juice, canned' },
      { description: 'Carrots, raw' },
    ];
    expect(pickBestFood('carrots', foods)?.description).toBe('Carrots, raw');
  });

  it('évite les tomates séchées pour des tomates en conserve', () => {
    const foods = [
      { description: 'Tomatoes, sun-dried' },
      { description: 'Tomatoes, red, ripe, canned, packed in tomato juice' },
    ];
    expect(pickBestFood(usdaQuery('Chopped Tomatoes'), foods)?.description).toContain('canned');
  });
});

describe('NutritionService', () => {
  let service: NutritionService;
  let http: HttpTestingController;

  const food = (description: string, kcal: number, protein: number, fat: number, carbs: number) => ({
    foods: [
      {
        fdcId: 1,
        description,
        foodNutrients: [
          { nutrientNumber: '208', unitName: 'KCAL', value: kcal },
          { nutrientNumber: '203', unitName: 'G', value: protein },
          { nutrientNumber: '204', unitName: 'G', value: fat },
          { nutrientNumber: '205', unitName: 'G', value: carbs },
          { nutrientNumber: '307', unitName: 'MG', value: 10 },
        ],
      },
    ],
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NutritionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('utilise la table USDA embarquée, sans appel réseau', async () => {
    const result = await firstValueFrom(
      service.recipe([
        { name: 'Rice', measure: '200g' },
        { name: 'Butter', measure: '1 tbsp' },
        { name: 'Salt', measure: 'to taste' },
      ]),
    );
    http.expectNone((req) => req.url.includes('fdc/v1/foods/search'));

    // 200 g de riz cru (365 kcal/100 g) + 15 g de beurre (717 kcal/100 g) ; sel non quantifié
    expect(Math.round(result.total.kcal)).toBe(838);
    expect(result.counted).toBe(2);
    expect(result.lines.map((line) => line.status)).toEqual(['ok', 'ok', 'unquantified']);
    expect(result.lines[0].nutrition?.source).toBe('table');
  });

  it('couvre les ingrédients de l\'Irish stew', async () => {
    const names = ['olive oil', 'shallots', 'Carrots', 'turnips', 'celeriac', 'charlotte potatoes', 'white wine',
      'caster sugar', 'fresh thyme', 'oregano', 'chicken stock', 'whole wheat', 'lamb loin chops'];
    const result = await firstValueFrom(service.recipe(names.map((name) => ({ name, measure: '100g' }))));
    http.expectNone((req) => req.url.includes('fdc/v1/foods/search'));
    expect(result.lines.filter((line) => line.status === 'ok').length).toBe(names.length);
    expect(result.lines.find((line) => line.name === 'Carrots')?.nutrition?.match).toBe('Carrots, raw');
  });

  it('sans vraie clé API, un ingrédient inconnu est « introuvable » sans requête', async () => {
    const result = await firstValueFrom(service.recipe([{ name: 'Ingrédient imaginaire', measure: '100g' }]));
    http.expectNone((req) => req.url.includes('fdc/v1/foods/search'));
    expect(result.lines[0].status).toBe('not-found');
  });

  it('avec une clé API, interroge USDA en secours et gère le quota', async () => {
    (service as unknown as { apiEnabled: boolean }).apiEnabled = true;
    const pending = firstValueFrom(
      service.recipe([
        { name: 'Ingrédient rare', measure: '100g' },
        { name: 'Autre rareté', measure: '50g' },
      ]),
    );
    // Laisse le temps au chargement (dynamique) de la table
    await new Promise((resolve) => setTimeout(resolve, 50));
    const reqs = http.match((req) => req.url.includes('fdc/v1/foods/search'));
    expect(reqs.length).toBe(2);
    reqs[0].flush(food('Rare food, raw', 200, 10, 5, 20));
    reqs[1].flush({ error: 'OVER_RATE_LIMIT' }, { status: 429, statusText: 'Too Many Requests' });

    const result = await pending;
    expect(result.rateLimited).toBe(true);
    expect(result.counted).toBe(1);
    expect(Math.round(result.total.kcal)).toBe(200);
    expect(result.lines[0].nutrition?.source).toBe('api');
  });
});
