import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Country, CountryInfo } from './country';

describe('Country', () => {
  let service: Country;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Country);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('trouve un pays par code ISO et met la liste en cache', () => {
    const results: Array<CountryInfo | null> = [];
    service.getByCode('it').subscribe((country) => results.push(country));
    http.expectOne('https://countries.dev/countries').flush([
      { name: 'Italy', alpha2Code: 'IT', capital: 'Rome' },
      { name: 'France', alpha2Code: 'FR', capital: 'Paris' },
    ]);

    // Deuxième appel : aucune nouvelle requête réseau
    service.getByCode('FR').subscribe((country) => results.push(country));
    http.expectNone('https://countries.dev/countries');

    expect(results.map((country) => country?.capital)).toEqual(['Rome', 'Paris']);
  });

  it('renvoie null si l\'API est indisponible', () => {
    let result: CountryInfo | null | undefined;
    service.getByCode('IT').subscribe((country) => (result = country));
    http.expectOne('https://countries.dev/countries').flush('down', { status: 500, statusText: 'Error' });
    expect(result).toBeNull();
  });
});
