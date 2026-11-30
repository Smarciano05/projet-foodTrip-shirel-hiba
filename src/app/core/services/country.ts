import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';

/** Sous-ensemble des champs renvoyés par countries.dev (format REST Countries v2). */
export interface CountryInfo {
  name: string;
  nativeName?: string;
  alpha2Code: string;
  alpha3Code?: string;
  capital?: string;
  region?: string;
  subregion?: string;
  population?: number;
  area?: number;
  flag?: string;
  flags?: { svg?: string; png?: string };
  languages?: Array<{ name: string; nativeName?: string }>;
  currencies?: Array<{ code: string; name: string; symbol?: string }>;
  translations?: Record<string, string>;
  latlng?: [number, number];
  timezones?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class Country {
  private apiUrl = 'https://countries.dev/countries';

  /** Liste mise en cache : un seul appel réseau pour toute la session */
  private all$?: Observable<CountryInfo[]>;

  constructor(private http: HttpClient) {}

  getAllCountries() {
    return this.http.get<any[]>(this.apiUrl);
  }

  /** Fiche d'un pays par code ISO alpha-2 (null si introuvable ou API indisponible). */
  getByCode(code: string): Observable<CountryInfo | null> {
    this.all$ ??= this.http.get<CountryInfo[]>(this.apiUrl).pipe(
      catchError(() => {
        this.all$ = undefined; // on réessaiera au prochain appel
        return of([] as CountryInfo[]);
      }),
      shareReplay(1),
    );
    const wanted = code.toUpperCase();
    return this.all$.pipe(
      map((countries) => countries.find((country) => country.alpha2Code === wanted) ?? null),
    );
  }
}
