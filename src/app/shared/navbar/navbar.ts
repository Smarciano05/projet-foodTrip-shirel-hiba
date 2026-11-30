import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from '../../core/auth';
import { ToastService } from '../../core/services/toast';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  auth = inject(Auth);
  private toast = inject(ToastService);

  readonly links = [
    { path: '/roulette', label: 'Roulette', icon: '🎲' },
    { path: '/recipes', label: 'Recettes', icon: '🍲' },
    { path: '/map', label: 'Restaurants', icon: '📍' },
    { path: '/journal', label: 'Mon carnet', icon: '📔' },
  ];

  menuOpen = signal(false);

  initial = computed(() => (this.auth.user()?.name ?? '?').trim().charAt(0).toUpperCase());

  constructor() {
    // Referme le menu mobile à chaque changement de page
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
    this.toast.info('Tu es déconnecté·e. À bientôt pour un nouveau voyage !');
  }
}
