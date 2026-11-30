export interface FoodDestination {
  area: string;
  name: string;
  /** Code pays ISO 3166-1 alpha-2 (utilisé pour REST Countries et le carnet) */
  code: string;
  flag: string;
  capital?: string;
  region?: string;
}

export const FOOD_DESTINATIONS: FoodDestination[] = [
  { area: 'Algerian', name: 'Algérie', code: 'DZ', flag: '🇩🇿', capital: 'Alger', region: 'Afrique' },
  { area: 'United States', name: 'États-Unis', code: 'US', flag: '🇺🇸', capital: 'Washington D.C.', region: 'Amérique du Nord' },
  { area: 'Australian', name: 'Australie', code: 'AU', flag: '🇦🇺', capital: 'Canberra', region: 'Océanie' },
  { area: 'British', name: 'Royaume-Uni', code: 'GB', flag: '🇬🇧', capital: 'Londres', region: 'Europe' },
  { area: 'Canadian', name: 'Canada', code: 'CA', flag: '🇨🇦', capital: 'Ottawa', region: 'Amérique du Nord' },
  { area: 'Chinese', name: 'Chine', code: 'CN', flag: '🇨🇳', capital: 'Pékin', region: 'Asie' },
  { area: 'Croatian', name: 'Croatie', code: 'HR', flag: '🇭🇷', capital: 'Zagreb', region: 'Europe' },
  { area: 'Dutch', name: 'Pays-Bas', code: 'NL', flag: '🇳🇱', capital: 'Amsterdam', region: 'Europe' },
  { area: 'Egyptian', name: 'Égypte', code: 'EG', flag: '🇪🇬', capital: 'Le Caire', region: 'Afrique' },
  { area: 'Filipino', name: 'Philippines', code: 'PH', flag: '🇵🇭', capital: 'Manille', region: 'Asie' },
  { area: 'Greek', name: 'Grèce', code: 'GR', flag: '🇬🇷', capital: 'Athènes', region: 'Europe' },
  { area: 'Irish', name: 'Irlande', code: 'IE', flag: '🇮🇪', capital: 'Dublin', region: 'Europe' },
  { area: 'India', name: 'Inde', code: 'IN', flag: '🇮🇳', capital: 'New Delhi', region: 'Asie' },
  { area: 'Italian', name: 'Italie', code: 'IT', flag: '🇮🇹', capital: 'Rome', region: 'Europe' },
  { area: 'Jamaican', name: 'Jamaïque', code: 'JM', flag: '🇯🇲', capital: 'Kingston', region: 'Amérique du Nord' },
  { area: 'Japanese', name: 'Japon', code: 'JP', flag: '🇯🇵', capital: 'Tokyo', region: 'Asie' },
  { area: 'Kenyan', name: 'Kenya', code: 'KE', flag: '🇰🇪', capital: 'Nairobi', region: 'Afrique' },
  { area: 'Malaysian', name: 'Malaisie', code: 'MY', flag: '🇲🇾', capital: 'Kuala Lumpur', region: 'Asie' },
  { area: 'Mexican', name: 'Mexique', code: 'MX', flag: '🇲🇽', capital: 'Mexico', region: 'Amérique du Nord' },
  { area: 'Moroccan', name: 'Maroc', code: 'MA', flag: '🇲🇦', capital: 'Rabat', region: 'Afrique' },
  { area: 'Polish', name: 'Pologne', code: 'PL', flag: '🇵🇱', capital: 'Varsovie', region: 'Europe' },
  { area: 'Portuguese', name: 'Portugal', code: 'PT', flag: '🇵🇹', capital: 'Lisbonne', region: 'Europe' },
  { area: 'Russian', name: 'Russie', code: 'RU', flag: '🇷🇺', capital: 'Moscou', region: 'Europe' },
  { area: 'Saudi Arabian', name: 'Arabie saoudite', code: 'SA', flag: '🇸🇦', capital: 'Riyad', region: 'Asie' },
  { area: 'Spanish', name: 'Espagne', code: 'ES', flag: '🇪🇸', capital: 'Madrid', region: 'Europe' },
  { area: 'Syrian', name: 'Syrie', code: 'SY', flag: '🇸🇾', capital: 'Damas', region: 'Asie' },
  { area: 'Thai', name: 'Thaïlande', code: 'TH', flag: '🇹🇭', capital: 'Bangkok', region: 'Asie' },
  { area: 'Tunisian', name: 'Tunisie', code: 'TN', flag: '🇹🇳', capital: 'Tunis', region: 'Afrique' },
  { area: 'Turkish', name: 'Turquie', code: 'TR', flag: '🇹🇷', capital: 'Ankara', region: 'Asie' },
  { area: 'Ukrainian', name: 'Ukraine', code: 'UA', flag: '🇺🇦', capital: 'Kyiv', region: 'Europe' },
  { area: 'Uruguayan', name: 'Uruguay', code: 'UY', flag: '🇺🇾', capital: 'Montevideo', region: 'Amérique du Sud' },
  { area: 'Venezuelan', name: 'Venezuela', code: 'VE', flag: '🇻🇪', capital: 'Caracas', region: 'Amérique du Sud' },
  { area: 'Vietnamese', name: 'Viêt Nam', code: 'VN', flag: '🇻🇳', capital: 'Hanoï', region: 'Asie' },
  { area: 'French', name: 'France', code: 'FR', flag: '🇫🇷', capital: 'Paris', region: 'Europe' },
];
