
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { AfterViewInit, Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable, Subject, Subscription, TimeoutError, catchError, debounceTime, distinctUntilChanged, map, of, switchMap, throwError, timeout, timer } from 'rxjs';
import * as L from 'leaflet';
import 'leaflet.markercluster';

interface CuisineOption {
  label: string;
  tag: string;
  /** Cuisine TheMealDB correspondante (lien depuis la roulette) */
  area?: string;
}

interface AddressSearchResult {
  features?: Array<{
    geometry: {
      coordinates: [number, number];
    };
    properties: {
      name?: string;
      housenumber?: string;
      street?: string;
      city?: string;
      state?: string;
      country?: string;
    };
  }>;
}

/** Réponse de l'API Adresse (api-adresse.data.gouv.fr) */
interface BanSearchResult {
  features?: Array<{
    geometry: { coordinates: [number, number] };
    properties: { label: string; context?: string; type?: string };
  }>;
}

interface PlaceSuggestion {
  label: string;
  detail: string;
  lat: number;
  lon: number;
  source: 'API Adresse' | 'Photon';
}

interface OverpassRestaurant {
  id?: number;
  lat?: number;
  lon?: number;
  center?: {
    lat: number;
    lon: number;
  };
  tags?: {
    name?: string;
    cuisine?: string;
    'addr:full'?: string;
    'addr:street'?: string;
    'addr:housenumber'?: string;
    'addr:place'?: string;
    'addr:postcode'?: string;
    'addr:city'?: string;
    'addr:country'?: string;
    opening_hours?: string;
    website?: string;
    phone?: string;
  };
}

export interface RestaurantItem {
  key: string;
  name: string;
  address: string;
  cuisine: string;
  distance: number;
  openingHours?: string;
  marker: L.Marker;
}

const CUISINES: CuisineOption[] = [
  { label: 'Française', tag: 'french', area: 'French' },
  { label: 'Italienne', tag: 'italian', area: 'Italian' },
  { label: 'Japonaise', tag: 'japanese', area: 'Japanese' },
  { label: 'Chinoise', tag: 'chinese', area: 'Chinese' },
  { label: 'Indienne', tag: 'indian', area: 'India' },
  { label: 'Mexicaine', tag: 'mexican', area: 'Mexican' },
  { label: 'Thaïlandaise', tag: 'thai', area: 'Thai' },
  { label: 'Marocaine', tag: 'moroccan', area: 'Moroccan' },
  { label: 'Libanaise', tag: 'lebanese' },
  { label: 'Turque', tag: 'turkish', area: 'Turkish' },
  { label: 'Espagnole', tag: 'spanish', area: 'Spanish' },
  { label: 'Vietnamienne', tag: 'vietnamese', area: 'Vietnamese' },
  { label: 'Coréenne', tag: 'korean' },
  { label: 'Grecque', tag: 'greek', area: 'Greek' },
  { label: 'Américaine', tag: 'american', area: 'United States' },
  { label: 'Algérienne', tag: 'algerian', area: 'Algerian' },
  { label: 'Tunisienne', tag: 'tunisian', area: 'Tunisian' },
  { label: 'Portugaise', tag: 'portuguese', area: 'Portuguese' },
  { label: 'Britannique', tag: 'british', area: 'British' },
  { label: 'Irlandaise', tag: 'irish', area: 'Irish' },
  { label: 'Polonaise', tag: 'polish', area: 'Polish' },
  { label: 'Russe', tag: 'russian', area: 'Russian' },
  { label: 'Ukrainienne', tag: 'ukrainian', area: 'Ukrainian' },
  { label: 'Jamaïcaine', tag: 'jamaican', area: 'Jamaican' },
  { label: 'Malaisienne', tag: 'malaysian', area: 'Malaysian' },
  { label: 'Philippine', tag: 'filipino', area: 'Filipino' },
  { label: 'Égyptienne', tag: 'egyptian', area: 'Egyptian' },
  { label: 'Syrienne', tag: 'syrian', area: 'Syrian' },
  { label: 'Croate', tag: 'croatian', area: 'Croatian' },
  { label: 'Néerlandaise', tag: 'dutch', area: 'Dutch' },
  { label: 'Kényane', tag: 'kenyan', area: 'Kenyan' },
];

const SEARCH_RADIUS_METERS = 3000;
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
/** Délai max par serveur Overpass avant de passer au suivant */
const OVERPASS_TIMEOUT_MS = 6000;

/**
 * Source de secours : Nominatim (OpenStreetMap) quand Overpass est saturé.
 * 40 résultats max par page ; on espace les pages d'1 s (règles d'usage Nominatim).
 */
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_PAGE_SIZE = 40;
const NOMINATIM_MAX_PAGES = 3;

interface NominatimPlace {
  place_id: number;
  osm_id?: number;
  lat: string;
  lon: string;
  name?: string;
  category?: string;
  type?: string;
  address?: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    country?: string;
  };
  extratags?: Record<string, string> | null;
}

const INITIAL_CENTER: L.LatLngExpression = [
  46.603354,
  1.888334
];

// Icône de l'adresse recherchée
const ADDRESS_MARKER_ICON = L.divIcon({
  className: 'foodtrip-address-marker',
  html: '<span class="foodtrip-address-marker__ring"><span>⌖</span></span>',
  iconSize: [52, 52],
  iconAnchor: [26, 52],
  popupAnchor: [0, -48]
});

// Icône des restaurants
const RESTAURANT_MARKER_ICON = L.divIcon({
  className: 'foodtrip-restaurant-marker',
  html: '<span class="foodtrip-restaurant-marker__pin"><span>🍴</span></span>',
  iconSize: [44, 44],
  iconAnchor: [22, 44],
  popupAnchor: [0, -40]
});

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './map.html',
  styleUrl: './map.scss'
})
export class Map implements AfterViewInit, OnDestroy {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);

  address = '';
  selectedCuisine = '';

  readonly cuisines = CUISINES;
  readonly radiusKm = SEARCH_RADIUS_METERS / 1000;

  // États affichés (signals : l'application fonctionne sans zone.js)
  loading = signal(false);
  locating = signal(false);
  status = signal('');
  statusKind = signal<'info' | 'error' | 'success'>('info');
  resultCount = signal<number | null>(null);
  restaurants = signal<RestaurantItem[]>([]);
  activeKey = signal<string | null>(null);

  // Autocomplétion d'adresse
  suggestions = signal<PlaceSuggestion[]>([]);
  showSuggestions = signal(false);
  highlighted = signal(-1);
  private selectedPlace: PlaceSuggestion | null = null;
  private query$ = new Subject<string>();
  private suggestionSub?: Subscription;

  private map?: L.Map;
  private restaurantMarkers?: L.MarkerClusterGroup;
  private addressMarker?: L.Marker;

  private searchId = 0;

  constructor() {
    // Cuisine pré-sélectionnée depuis la roulette : /map?cuisine=Italian
    const area = this.route.snapshot.queryParamMap.get('cuisine');
    const preset = CUISINES.find((cuisine) => cuisine.area === area || cuisine.tag === area);
    if (preset) {
      this.selectedCuisine = preset.tag;
    }

    this.suggestionSub = this.query$
      .pipe(
        map((query) => query.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((query) => (query.length < 3 ? of([]) : this.fetchSuggestions(query))),
      )
      .subscribe((suggestions) => {
        this.suggestions.set(suggestions);
        this.highlighted.set(-1);
        this.showSuggestions.set(suggestions.length > 0);
      });
  }

  // Initialisation de la carte
  ngAfterViewInit(): void {

    this.map = L.map('map', { zoomControl: false }).setView(INITIAL_CENTER, 6);
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }
    ).addTo(this.map);

    // Couche réservée aux restaurants.
    // `import * as L` fournit une copie figée du module : le plugin
    // markercluster enrichit l'objet Leaflet d'origine (exposé sur window.L).
    const leaflet = (globalThis as { L?: typeof L }).L ?? L;
    this.restaurantMarkers = leaflet.markerClusterGroup({
      maxClusterRadius: 60,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const size = count >= 100 ? 'large' : count >= 10 ? 'medium' : 'small';
        return L.divIcon({
          className: `foodtrip-cluster foodtrip-cluster--${size}`,
          html: `<span>${count}</span>`,
          iconSize: L.point(48, 48),
        });
      },
    }).addTo(this.map);
  }

  // Nettoyage
  ngOnDestroy(): void {
    this.searchId++;
    this.suggestionSub?.unsubscribe();
    this.map?.remove();
  }

  // ---------- Autocomplétion ----------
  onAddressInput(value: string): void {
    this.address = value;
    this.selectedPlace = null;
    this.query$.next(value);
  }

  onAddressKeydown(event: KeyboardEvent): void {
    const list = this.suggestions();
    if (!this.showSuggestions() || !list.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.highlighted.update((index) => (index + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.highlighted.update((index) => (index <= 0 ? list.length - 1 : index - 1));
    } else if (event.key === 'Enter' && this.highlighted() >= 0) {
      event.preventDefault();
      this.selectSuggestion(list[this.highlighted()]);
    } else if (event.key === 'Escape') {
      this.showSuggestions.set(false);
    }
  }

  selectSuggestion(suggestion: PlaceSuggestion): void {
    this.selectedPlace = suggestion;
    this.address = suggestion.label;
    this.showSuggestions.set(false);
    this.searchRestaurants();
  }

  hideSuggestionsSoon(): void {
    // Laisse le temps au clic sur une suggestion d'être pris en compte
    setTimeout(() => this.showSuggestions.set(false), 150);
  }

  /** API Adresse (France) en priorité, puis Photon pour le reste du monde. */
  private fetchSuggestions(query: string): Observable<PlaceSuggestion[]> {
    const banParams = new HttpParams().set('q', query).set('limit', '5').set('autocomplete', '1');
    const ban$ = this.http
      .get<BanSearchResult>('https://api-adresse.data.gouv.fr/search/', { params: banParams })
      .pipe(
        map((result) =>
          (result.features ?? []).map<PlaceSuggestion>((feature) => ({
            label: feature.properties.label,
            detail: feature.properties.context ?? 'France',
            lon: feature.geometry.coordinates[0],
            lat: feature.geometry.coordinates[1],
            source: 'API Adresse',
          })),
        ),
        catchError(() => of([] as PlaceSuggestion[])),
      );

    const photonParams = new HttpParams().set('q', query).set('limit', '5');
    const photon$ = this.http
      .get<AddressSearchResult>('https://photon.komoot.io/api/', { params: photonParams })
      .pipe(
        map((result) =>
          (result.features ?? []).map<PlaceSuggestion>((feature) => {
            const p = feature.properties;
            const street = [p.housenumber, p.street].filter(Boolean).join(' ');
            return {
              label: [p.name, street].filter(Boolean).join(', ') || p.city || p.country || query,
              detail: [p.city, p.state, p.country].filter(Boolean).join(', '),
              lon: feature.geometry.coordinates[0],
              lat: feature.geometry.coordinates[1],
              source: 'Photon',
            };
          }),
        ),
        catchError(() => of([] as PlaceSuggestion[])),
      );

    return ban$.pipe(switchMap((ban) => (ban.length ? of(ban) : photon$)));
  }

  // ---------- Géolocalisation ----------
  locateMe(): void {
    if (!('geolocation' in navigator)) {
      this.setStatus("La géolocalisation n'est pas disponible sur ce navigateur.", 'error');
      return;
    }
    this.locating.set(true);
    this.setStatus('Recherche de ta position…', 'info');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.locating.set(false);
        this.address = 'Ma position actuelle';
        this.selectedPlace = null;
        const currentSearchId = ++this.searchId;
        this.loading.set(true);
        this.centerAndLoad(
          position.coords.latitude,
          position.coords.longitude,
          'Ma position actuelle',
          currentSearchId,
        );
      },
      (error) => {
        this.locating.set(false);
        this.setStatus(
          error.code === error.PERMISSION_DENIED
            ? "Accès à la position refusé. Saisis plutôt une adresse."
            : "Impossible de déterminer ta position. Saisis plutôt une adresse.",
          'error',
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  // Recherche de l'adresse
  searchRestaurants(): void {

    const address = this.address.trim();

    if (!address || this.loading()) {
      return;
    }

    this.showSuggestions.set(false);
    const currentSearchId = ++this.searchId;

    this.loading.set(true);
    this.resultCount.set(null);

    // Suggestion déjà choisie : coordonnées connues, pas besoin de géocoder
    if (this.selectedPlace && this.selectedPlace.label === address) {
      this.centerAndLoad(this.selectedPlace.lat, this.selectedPlace.lon, address, currentSearchId);
      return;
    }

    this.setStatus('Recherche de l’adresse...', 'info');

    const params = new HttpParams()
      .set('q', address)
      .set('limit', '1');

    this.http.get<AddressSearchResult>(
      'https://photon.komoot.io/api/',
      { params }
    ).subscribe({

      next: (result) => {

        if (currentSearchId !== this.searchId) {
          return;
        }

        const feature = result.features?.[0];

        if (!feature) {
          this.loading.set(false);
          this.setStatus('Adresse ou lieu introuvable. Essaie une adresse plus précise.', 'error');
          return;
        }

        const [lon, lat] = feature.geometry.coordinates;

        const location = feature.properties;

        const streetAddress = [
          location.housenumber,
          location.street
        ].filter(Boolean).join(' ');

        const label = [
          location.name,
          streetAddress,
          location.city,
          location.state,
          location.country
        ]
          .filter((part, index, parts): part is string =>
            Boolean(part) && parts.indexOf(part) === index
          )
          .join(', ');

        this.centerAndLoad(lat, lon, label || address, currentSearchId);
      },

      error: () => {

        if (currentSearchId !== this.searchId) {
          return;
        }

        this.loading.set(false);
        this.setStatus('Impossible de rechercher cette adresse. Réessaie.', 'error');
      }
    });
  }

  /** Centre la carte sur un point de départ puis cherche les restaurants. */
  private centerAndLoad(lat: number, lon: number, label: string, currentSearchId: number): void {
    const map = this.map;

    if (!map || !this.restaurantMarkers) {
      this.loading.set(false);
      this.setStatus('La carte ne peut pas être initialisée.', 'error');
      return;
    }

    // Centrage sur l'adresse recherchée
    map.setView([lat, lon], 14);

    // Supprimer les anciens restaurants
    this.restaurantMarkers.clearLayers();
    this.restaurants.set([]);

    // Supprimer l'ancien marqueur d'adresse
    this.addressMarker?.remove();

    // Ajouter le marqueur de l'adresse
    this.addressMarker = L.marker([lat, lon], {
      icon: ADDRESS_MARKER_ICON,
      title: 'Point de départ : adresse recherchée',
      alt: 'Point de départ : adresse recherchée'
    })
      .bindPopup(
        this.createPopup(
          label,
          `Point de départ de la recherche — restaurants dans un rayon de ${this.radiusKm} km`
        )
      )
      .addTo(map);

    this.addressMarker.openPopup();

    // Rechercher les restaurants
    this.setStatus('Recherche des restaurants à proximité...', 'info');

    this.loadRestaurants(lat, lon, currentSearchId);
  }

  // Recherche des restaurants avec Overpass
  private loadRestaurants(
    lat: number,
    lon: number,
    currentSearchId: number
  ): void {

    const markers = this.restaurantMarkers;

    if (!markers) {
      this.loading.set(false);
      this.setStatus('La carte ne peut pas être initialisée.', 'error');
      return;
    }

    // La cuisine provient uniquement de la liste fermée CUISINES
    const cuisineTag = CUISINES.find((cuisine) => cuisine.tag === this.selectedCuisine)?.tag ?? '';
    const cuisineFilter = cuisineTag
      ? `["cuisine"~"${cuisineTag}",i]`
      : '';

    const query = `
      [out:json][timeout:25];
      (
        node["amenity"="restaurant"]${cuisineFilter}
          (around:${SEARCH_RADIUS_METERS},${lat},${lon});

        way["amenity"="restaurant"]${cuisineFilter}
          (around:${SEARCH_RADIUS_METERS},${lat},${lon});

        relation["amenity"="restaurant"]${cuisineFilter}
          (around:${SEARCH_RADIUS_METERS},${lat},${lon});
      );
      out center tags;
    `;

    const origin = L.latLng(lat, lon);

    this.requestOverpass(query).pipe(
      map((result) => ({ elements: result.elements ?? [], source: 'overpass' as const })),
      // Overpass saturé ou injoignable : on bascule automatiquement sur Nominatim
      catchError((overpassError: HttpErrorResponse | TimeoutError) => {
        if (currentSearchId === this.searchId) {
          this.setStatus('Overpass est saturé, recherche via Nominatim (OpenStreetMap)…', 'info');
        }
        return this.requestNominatim(lat, lon, cuisineTag).pipe(
          map((elements) => ({ elements, source: 'nominatim' as const })),
          catchError(() => throwError(() => overpassError)),
        );
      }),
    ).subscribe({

      next: ({ elements: restaurants, source }) => {

        if (currentSearchId !== this.searchId) {
          return;
        }

        // Nettoyer les anciens marqueurs restaurants
        markers.clearLayers();

        const items: RestaurantItem[] = [];

        for (const restaurant of restaurants) {

          const restaurantLat =
            restaurant.lat ?? restaurant.center?.lat;

          const restaurantLon =
            restaurant.lon ?? restaurant.center?.lon;

          if (
            restaurantLat == null ||
            restaurantLon == null
          ) {
            continue;
          }

          // Nominatim travaille sur un rectangle : on garde le rayon exact
          const distance = Math.round(origin.distanceTo([restaurantLat, restaurantLon]));
          if (distance > SEARCH_RADIUS_METERS) {
            continue;
          }

          const name =
            restaurant.tags?.name || 'Restaurant sans nom';

          const tags = restaurant.tags;
          const streetAddress = [
            tags?.['addr:housenumber'],
            tags?.['addr:street'] || tags?.['addr:place'],
          ].filter(Boolean).join(' ');
          const address = tags?.['addr:full'] || [
            streetAddress,
            tags?.['addr:postcode'],
            tags?.['addr:city'],
            tags?.['addr:country'],
          ].filter(Boolean).join(', ');
          const cuisine = this.formatCuisine(tags?.cuisine);
          const popup = this.createRestaurantPopup(
            name,
            address || 'Adresse non renseignée dans OpenStreetMap',
            cuisine || 'Type de cuisine non renseigné',
            tags,
          );

          // Ajouter le marqueur du restaurant
          const key = `${restaurant.id ?? items.length}-${restaurantLat}-${restaurantLon}`;
          const marker = L.marker(
            [restaurantLat, restaurantLon],
            {
              icon: RESTAURANT_MARKER_ICON,
              title: name,
              alt: name,
              keyboard: true
            }
          )
            .bindPopup(popup)
            .on('click', () => this.activeKey.set(key))
            .addTo(markers);

          items.push({
            key,
            name,
            address,
            cuisine,
            distance,
            openingHours: tags?.opening_hours,
            marker,
          });
        }

        items.sort((a, b) => a.distance - b.distance);

        this.loading.set(false);
        this.restaurants.set(items);
        this.resultCount.set(items.length);

        if (items.length) {
          this.setStatus(
            `${items.length} restaurant(s) trouvé(s) dans un rayon de ${this.radiusKm} km` +
              (source === 'nominatim' ? ' (source : Nominatim, Overpass étant saturé).' : '.'),
            'success',
          );
        } else {
          this.setStatus(
            cuisineTag
              ? `Aucun restaurant de cette cuisine dans un rayon de ${this.radiusKm} km. Essaie « Toutes les cuisines ».`
              : `Aucun restaurant trouvé dans un rayon de ${this.radiusKm} km.`,
            'error',
          );
        }
      },

      error: (error: HttpErrorResponse | TimeoutError) => {

        if (currentSearchId !== this.searchId) {
          return;
        }

        this.loading.set(false);
        if (error instanceof TimeoutError) {
          this.setStatus(
            'Les serveurs OpenStreetMap mettent trop de temps à répondre (forte affluence). Réessaie dans quelques instants.',
            'error',
          );
          return;
        }
        this.setStatus(
          error.status === 502 || error.status === 504 || error.status === 429
            ? 'Les services de recherche OpenStreetMap sont temporairement indisponibles. Réessaie dans quelques instants.'
            : error.status === 0
              ? 'Impossible de joindre les services OpenStreetMap. Vérifie ta connexion et réessaie.'
              : `La recherche OpenStreetMap a échoué (HTTP ${error.status}). Réessaie dans quelques instants.`,
          'error',
        );
      }
    });
  }

  /** Clic dans la liste : on zoome sur le restaurant et on ouvre sa fiche. */
  focusRestaurant(item: RestaurantItem): void {
    this.activeKey.set(item.key);
    if (!this.restaurantMarkers) return;
    this.restaurantMarkers.zoomToShowLayer(item.marker, () => item.marker.openPopup());
    if (window.matchMedia('(max-width: 900px)').matches) {
      document.getElementById('map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  formatDistance(meters: number): string {
    return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
  }

  private formatCuisine(raw?: string): string {
    if (!raw) return '';
    return raw
      .split(';')
      .map((part) => {
        const tag = part.trim().toLowerCase();
        return CUISINES.find((cuisine) => cuisine.tag === tag)?.label ?? tag.replace(/_/g, ' ');
      })
      .join(', ');
  }

  private setStatus(message: string, kind: 'info' | 'error' | 'success'): void {
    this.status.set(message);
    this.statusKind.set(kind);
  }

  private requestOverpass(
    query: string,
    endpointIndex = 0
  ): Observable<{ elements?: OverpassRestaurant[] }> {
    const body = new HttpParams().set('data', query);
    const request = this.http.post<{ elements?: OverpassRestaurant[] }>(
      OVERPASS_ENDPOINTS[endpointIndex],
      body.toString(),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    return request.pipe(
      timeout(OVERPASS_TIMEOUT_MS),
      catchError((error: HttpErrorResponse | TimeoutError) => {
        if (endpointIndex + 1 >= OVERPASS_ENDPOINTS.length) {
          return throwError(() => error);
        }
        return this.requestOverpass(query, endpointIndex + 1);
      })
    );
  }

  /** Recherche de secours via Nominatim, convertie au format Overpass. */
  private requestNominatim(lat: number, lon: number, cuisineTag: string): Observable<OverpassRestaurant[]> {
    const dLat = SEARCH_RADIUS_METERS / 111320;
    const dLon = SEARCH_RADIUS_METERS / (111320 * Math.cos((lat * Math.PI) / 180));
    const viewbox = [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map((v) => v.toFixed(6)).join(',');

    const fetchPage = (exclude: number[], page: number): Observable<NominatimPlace[]> => {
      let params = new HttpParams()
        .set('q', 'restaurant')
        .set('format', 'jsonv2')
        .set('viewbox', viewbox)
        .set('bounded', '1')
        .set('limit', String(NOMINATIM_PAGE_SIZE))
        .set('extratags', '1')
        .set('addressdetails', '1');
      if (exclude.length) {
        params = params.set('exclude_place_ids', exclude.join(','));
      }
      return this.http.get<NominatimPlace[]>(NOMINATIM_URL, { params }).pipe(
        timeout(10000),
        switchMap((places) => {
          if (places.length < NOMINATIM_PAGE_SIZE || page + 1 >= NOMINATIM_MAX_PAGES) {
            return of(places);
          }
          // Page suivante, 1 s plus tard (1 requête/s maximum)
          return timer(1100).pipe(
            switchMap(() => fetchPage([...exclude, ...places.map((place) => place.place_id)], page + 1)),
            map((more) => [...places, ...more]),
            catchError(() => of(places)),
          );
        }),
      );
    };

    return fetchPage([], 0).pipe(
      map((places) =>
        places
          .filter((place) => place.category === 'amenity' && place.type === 'restaurant')
          .map<OverpassRestaurant>((place) => {
            const extra = place.extratags ?? {};
            const address = place.address ?? {};
            return {
              id: place.osm_id ?? place.place_id,
              lat: Number(place.lat),
              lon: Number(place.lon),
              tags: {
                name: place.name || extra['name'],
                cuisine: extra['cuisine'],
                opening_hours: extra['opening_hours'],
                website: extra['website'] ?? extra['contact:website'],
                phone: extra['phone'] ?? extra['contact:phone'],
                'addr:housenumber': address.house_number,
                'addr:street': address.road ?? address.pedestrian,
                'addr:postcode': address.postcode,
                'addr:city': address.city ?? address.town ?? address.village,
              },
            };
          })
          .filter(
            (restaurant) =>
              !cuisineTag ||
              (restaurant.tags?.cuisine ?? '')
                .toLowerCase()
                .split(';')
                .some((cuisine) => cuisine.trim().includes(cuisineTag)),
          ),
      ),
    );
  }

  // Création des fenêtres popup
  private createPopup(
    title: string,
    detail: string
  ): HTMLElement {

    const container = document.createElement('div');
    container.className = 'foodtrip-address-popup';

    const badge = document.createElement('div');
    badge.className = 'foodtrip-address-popup__badge';
    badge.textContent = 'Point de départ';

    const heading = document.createElement('strong');
    heading.className = 'foodtrip-address-popup__title';
    heading.textContent = title;

    const description = document.createElement('div');
    description.className = 'foodtrip-address-popup__detail';
    description.textContent = detail;

    container.append(badge, heading, description);

    return container;
  }

  private createRestaurantPopup(
    name: string,
    address: string,
    cuisine: string,
    tags?: OverpassRestaurant['tags'],
  ): HTMLElement {
    const container = document.createElement('div');
    container.className = 'foodtrip-restaurant-popup';

    const heading = document.createElement('strong');
    heading.className = 'foodtrip-restaurant-popup__name';
    heading.textContent = name;

    const addressLine = document.createElement('div');
    addressLine.className = 'foodtrip-restaurant-popup__address';
    addressLine.textContent = `Adresse : ${address}`;

    const cuisineLine = document.createElement('div');
    cuisineLine.className = 'foodtrip-restaurant-popup__cuisine';
    cuisineLine.textContent = `Cuisine : ${cuisine}`;

    container.append(heading, addressLine, cuisineLine);

    if (tags?.opening_hours) {
      const hours = document.createElement('div');
      hours.className = 'foodtrip-restaurant-popup__address';
      hours.textContent = `Horaires : ${tags.opening_hours}`;
      container.append(hours);
    }

    if (tags?.phone) {
      const phone = document.createElement('div');
      phone.className = 'foodtrip-restaurant-popup__address';
      phone.textContent = `Tél. : ${tags.phone}`;
      container.append(phone);
    }

    // Lien uniquement si l'URL est bien en http(s)
    if (tags?.website && /^https?:\/\//i.test(tags.website)) {
      const link = document.createElement('a');
      link.className = 'foodtrip-restaurant-popup__link';
      link.href = tags.website;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Site web ↗';
      container.append(link);
    }

    return container;
  }
}
