export interface FoodDestination {
  area: string;
  name: string;
  flag: string;
  capital?: string;
  region?: string;
}

export const FOOD_DESTINATIONS: FoodDestination[] = [
  { area: 'Algerian', name: 'Algérie', flag: '🇩🇿', capital: 'Alger', region: 'Afrique' },
  { area: 'United States', name: 'États-Unis', flag: '🇺🇸', capital: 'Washington D.C.', region: 'Amérique du Nord' },
  { area: 'Australian', name: 'Australie', flag: '🇦🇺', capital: 'Canberra', region: 'Océanie' },
  { area: 'British', name: 'Royaume-Uni', flag: '🇬🇧', capital: 'Londres', region: 'Europe' },
  { area: 'Canadian', name: 'Canada', flag: '🇨🇦', capital: 'Ottawa', region: 'Amérique du Nord' },
  { area: 'Chinese', name: 'Chine', flag: '🇨🇳', capital: 'Pékin', region: 'Asie' },
  { area: 'Croatian', name: 'Croatie', flag: '🇭🇷', capital: 'Zagreb', region: 'Europe' },
  { area: 'Dutch', name: 'Pays-Bas', flag: '🇳🇱', capital: 'Amsterdam', region: 'Europe' },
  { area: 'Egyptian', name: 'Égypte', flag: '🇪🇬', capital: 'Le Caire', region: 'Afrique' },
  { area: 'Filipino', name: 'Philippines', flag: '🇵🇭', capital: 'Manille', region: 'Asie' },
  { area: 'Greek', name: 'Grèce', flag: '🇬🇷', capital: 'Athènes', region: 'Europe' },
  { area: 'Irish', name: 'Irlande', flag: '🇮🇪', capital: 'Dublin', region: 'Europe' },
  { area: 'India', name: 'Inde', flag: '🇮🇳', capital: 'New Delhi', region: 'Asie' },
  { area: 'Italian', name: 'Italie', flag: '🇮🇹', capital: 'Rome', region: 'Europe' },
  { area: 'Jamaican', name: 'Jamaïque', flag: '🇯🇲', capital: 'Kingston', region: 'Amérique du Nord' },
  { area: 'Japanese', name: 'Japon', flag: '🇯🇵', capital: 'Tokyo', region: 'Asie' },
  { area: 'Kenyan', name: 'Kenya', flag: '🇰🇪', capital: 'Nairobi', region: 'Afrique' },
  { area: 'Malaysian', name: 'Malaisie', flag: '🇲🇾', capital: 'Kuala Lumpur', region: 'Asie' },
  { area: 'Mexican', name: 'Mexique', flag: '🇲🇽', capital: 'Mexico', region: 'Amérique du Nord' },
  { area: 'Moroccan', name: 'Maroc', flag: '🇲🇦', capital: 'Rabat', region: 'Afrique' },
  { area: 'Polish', name: 'Pologne', flag: '🇵🇱', capital: 'Varsovie', region: 'Europe' },
  { area: 'Portuguese', name: 'Portugal', flag: '🇵🇹', capital: 'Lisbonne', region: 'Europe' },
  { area: 'Russian', name: 'Russie', flag: '🇷🇺', capital: 'Moscou', region: 'Europe' },
  { area: 'Saudi Arabian', name: 'Arabie saoudite', flag: '🇸🇦', capital: 'Riyad', region: 'Asie' },
  { area: 'Spanish', name: 'Espagne', flag: '🇪🇸', capital: 'Madrid', region: 'Europe' },
  { area: 'Syrian', name: 'Syrie', flag: '🇸🇾', capital: 'Damas', region: 'Asie' },
  { area: 'Thai', name: 'Thaïlande', flag: '🇹🇭', capital: 'Bangkok', region: 'Asie' },
  { area: 'Tunisian', name: 'Tunisie', flag: '🇹🇳', capital: 'Tunis', region: 'Afrique' },
  { area: 'Turkish', name: 'Turquie', flag: '🇹🇷', capital: 'Ankara', region: 'Asie' },
  { area: 'Ukrainian', name: 'Ukraine', flag: '🇺🇦', capital: 'Kyiv', region: 'Europe' },
  { area: 'Uruguayan', name: 'Uruguay', flag: '🇺🇾', capital: 'Montevideo', region: 'Amérique du Sud' },
  { area: 'Venezuelan', name: 'Venezuela', flag: '🇻🇪', capital: 'Caracas', region: 'Amérique du Sud' },
  { area: 'Vietnamese', name: 'Viêt Nam', flag: '🇻🇳', capital: 'Hanoï', region: 'Asie' },
  { area: 'French', name: 'France', flag: '🇫🇷', capital: 'Paris', region: 'Europe' },
];
