import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="container page">
      <div class="state">
        <span class="state__icon" aria-hidden="true">🧭</span>
        <h3>Cette destination n'existe pas (encore)</h3>
        <p>La page que tu cherches s'est perdue en route. Reprenons le voyage depuis l'accueil.</p>
        <div class="actions">
          <a class="btn btn--primary" routerLink="/">Retour à l'accueil</a>
          <a class="btn btn--ghost" routerLink="/roulette">Lancer la roulette</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
    }
  `,
})
export class NotFound {}
