export type JournalPath = 'favorites' | 'tasted' | 'notes';

export interface Favorite {
  id?: string;
  idMeal: string;
  name: string;
  image: string;
  country: string;
  /** Commentaire personnel sur le plat (optionnel) */
  comment?: string;
}

export interface Tasted {
  id?: string;
  code: string;
  name: string;
  flag: string;
  date: string; // YYYY-MM-DD
}

export interface Note {
  id?: string;
  text: string;
  rating: number; // 1 à 5
  target: string; // plat ou pays concerné (libre)
}
