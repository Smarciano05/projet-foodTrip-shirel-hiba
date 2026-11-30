import { Routes } from '@angular/router';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { Profile } from './features/auth/profile/profile';
import { Roulette } from './features/roulette/roulette';
import { Recipes } from './features/recipes/recipes';
import { DetailsRecipe } from './features/recipes/details-recipes/details-recipes';
import { Map } from './features/map/map';
import { Journal } from './features/journal/journal';
import { Home } from './features/home/home';
import { NotFound } from './features/not-found/not-found';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full', title: 'Food Trip — Le monde dans ton assiette' },
  { path: 'login', component: Login, title: 'Connexion · Food Trip' },
  { path: 'register', component: Register, title: 'Créer un compte · Food Trip' },
  { path: 'profile', component: Profile, canActivate: [authGuard], title: 'Mon profil · Food Trip' },
  { path: 'roulette', component: Roulette, title: 'Roulette culinaire · Food Trip' },
  { path: 'recipes', component: Recipes, title: 'Recettes du monde · Food Trip' },
  { path: 'map', component: Map, title: 'Restaurants · Food Trip' },
  { path: 'journal', component: Journal, canActivate: [authGuard], title: 'Mon carnet · Food Trip' },
  { path: 'details-recipes/:id', component: DetailsRecipe, title: 'Recette · Food Trip' },
  { path: '**', component: NotFound, title: 'Page introuvable · Food Trip' },
];
