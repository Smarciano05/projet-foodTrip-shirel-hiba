import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Map } from './map';

describe('Map', () => {
  let component: Map;
  let fixture: ComponentFixture<Map>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Map],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Map);
    component = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('formate les distances', () => {
    expect(component.formatDistance(250)).toBe('250 m');
    expect(component.formatDistance(1530)).toBe('1,5 km');
  });

  it('ne lance pas de recherche sans adresse', () => {
    component.address = '   ';
    component.searchRestaurants();
    expect(component.loading()).toBe(false);
  });

  it('géocode l\'adresse puis liste les restaurants triés par distance', () => {
    const http = TestBed.inject(HttpTestingController);
    component.address = 'Rue de Rivoli, Paris';
    component.selectedCuisine = 'italian';
    component.searchRestaurants();

    http
      .expectOne((req) => req.url === 'https://photon.komoot.io/api/')
      .flush({ features: [{ geometry: { coordinates: [2.36, 48.8556] }, properties: { name: 'Rue de Rivoli', city: 'Paris' } }] });

    const overpass = http.expectOne('https://overpass-api.de/api/interpreter');
    expect(decodeURIComponent(overpass.request.body)).toContain('["cuisine"~"italian",i]');
    overpass.flush({
      elements: [
        { id: 1, lat: 48.87, lon: 2.37, tags: { name: 'Loin', cuisine: 'italian;pizza' } },
        { id: 2, lat: 48.856, lon: 2.3605, tags: { name: 'Tout près', cuisine: 'italian', 'addr:street': 'Rue de Rivoli' } },
        { id: 3, tags: { name: 'Sans coordonnées' } },
      ],
    });

    expect(component.loading()).toBe(false);
    expect(component.resultCount()).toBe(2);
    expect(component.restaurants().map((r) => r.name)).toEqual(['Tout près', 'Loin']);
    expect(component.restaurants()[1].cuisine).toBe('Italienne, pizza');
    expect(component.statusKind()).toBe('success');
  });

  it('passe au serveur Overpass suivant en cas d\'erreur 502', () => {
    const http = TestBed.inject(HttpTestingController);
    component.address = 'Paris';
    component.searchRestaurants();
    http
      .expectOne((req) => req.url === 'https://photon.komoot.io/api/')
      .flush({ features: [{ geometry: { coordinates: [2.35, 48.85] }, properties: { city: 'Paris' } }] });

    http.expectOne('https://overpass-api.de/api/interpreter').flush('busy', { status: 502, statusText: 'Bad Gateway' });
    http.expectOne('https://overpass.kumi.systems/api/interpreter').flush({ elements: [] });

    expect(component.resultCount()).toBe(0);
    expect(component.status()).toContain('Aucun restaurant');
  });

  it('bascule sur Nominatim quand Overpass est saturé', () => {
    const http = TestBed.inject(HttpTestingController);
    component.address = 'Lille';
    component.selectedCuisine = 'japanese';
    component.searchRestaurants();
    http
      .expectOne((req) => req.url === 'https://photon.komoot.io/api/')
      .flush({ features: [{ geometry: { coordinates: [3.048, 50.6292] }, properties: { city: 'Lille' } }] });

    http.expectOne('https://overpass-api.de/api/interpreter').flush('busy', { status: 502, statusText: 'Bad Gateway' });
    http.expectOne('https://overpass.kumi.systems/api/interpreter').flush('busy', { status: 504, statusText: 'Timeout' });

    const nominatim = http.expectOne((req) => req.url === 'https://nominatim.openstreetmap.org/search');
    expect(nominatim.request.params.get('q')).toBe('restaurant');
    nominatim.flush([
      { place_id: 1, osm_id: 11, lat: '50.6324', lon: '3.0636', name: 'Akira', category: 'amenity', type: 'restaurant',
        extratags: { cuisine: 'japanese', opening_hours: 'Mo-Su 12:00-22:00' }, address: { road: 'Rue Royale', city: 'Lille' } },
      { place_id: 2, lat: '50.6329', lon: '3.0623', name: 'Au Paon d\'Or', category: 'amenity', type: 'restaurant', extratags: { cuisine: 'french' } },
      { place_id: 3, lat: '50.6330', lon: '3.0620', name: 'Un bar', category: 'amenity', type: 'bar', extratags: { cuisine: 'japanese' } },
    ]);

    expect(component.restaurants().map((r) => r.name)).toEqual(['Akira']);
    expect(component.restaurants()[0].address).toContain('Rue Royale');
    expect(component.status()).toContain('Nominatim');
    expect(component.statusKind()).toBe('success');
  });
});
