import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';
import { Favorite, JournalPath, Tasted } from './journal.model';

/**
 * CRUD du carnet (API MirageJS).
 * Le token est ajouté automatiquement par `authInterceptor`.
 */
@Injectable({ providedIn: 'root' })
export class JournalService {
  private http = inject(HttpClient);

  list<T>(path: JournalPath): Observable<T[]> {
    return this.http.get<T[]>(`/api/${path}`);
  }

  create<T extends object>(path: JournalPath, body: T): Observable<T & { id: string }> {
    return this.http.post<T & { id: string }>(`/api/${path}`, body);
  }

  update<T extends object>(path: JournalPath, id: string, body: T): Observable<T & { id: string }> {
    return this.http.put<T & { id: string }>(`/api/${path}/${id}`, body);
  }

  remove(path: JournalPath, id: string): Observable<void> {
    return this.http.delete<void>(`/api/${path}/${id}`);
  }

  /** Ajoute un plat aux favoris s'il n'y est pas déjà. Renvoie le favori. */
  addFavorite(favorite: Favorite): Observable<Favorite> {
    return this.list<Favorite>('favorites').pipe(
      switchMap((items) => {
        const existing = items.find((item) => item.idMeal === favorite.idMeal);
        return existing ? of(existing) : this.create('favorites', favorite);
      }),
    );
  }

  /** Enregistre un pays goûté s'il n'y est pas déjà. `true` si nouvel ajout. */
  addTasted(country: Tasted): Observable<boolean> {
    return this.list<Tasted>('tasted').pipe(
      switchMap((items) =>
        items.some((item) => item.code === country.code || item.name === country.name)
          ? of(false)
          : this.create('tasted', country).pipe(map(() => true)),
      ),
    );
  }
}
