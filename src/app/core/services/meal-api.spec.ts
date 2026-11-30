import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MealApi } from './meal-api';

describe('MealApi', () => {
  let service: MealApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MealApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('renvoie une liste vide quand TheMealDB répond meals: null', () => {
    let result: unknown[] | undefined;
    service.search('zzz').subscribe((meals) => (result = meals));
    const req = http.expectOne((r) => r.url.endsWith('/search.php') && r.params.get('s') === 'zzz');
    req.flush({ meals: null });
    expect(result).toEqual([]);
  });

  it('filtre par pays via filter.php?a=', () => {
    service.byArea('Italian').subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/filter.php') && r.params.get('a') === 'Italian');
    req.flush({ meals: [] });
  });
});
