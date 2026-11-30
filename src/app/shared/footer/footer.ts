import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer class="footer">
      <div class="container footer__inner">
        <div class="footer__brand">
          <a routerLink="/" class="footer__logo">
            <img src="foodtrip.svg" alt="" width="36" height="36" />
            <span>Food <em>Trip</em></span>
          </a>
          <p>Le tour du monde des saveurs, une assiette à la fois.</p>
        </div>

        <nav class="footer__col" aria-label="Explorer">
          <h4>Explorer</h4>
          <a routerLink="/roulette">Roulette culinaire</a>
          <a routerLink="/recipes">Recettes du monde</a>
          <a routerLink="/map">Restaurants</a>
        </nav>

        <nav class="footer__col" aria-label="Mon espace">
          <h4>Mon espace</h4>
          <a routerLink="/journal">Carnet Food Trip</a>
          <a routerLink="/profile">Mon profil</a>
          <a routerLink="/register">Créer un compte</a>
        </nav>

        <div class="footer__col">
          <h4>Données</h4>
          <a href="https://www.themealdb.com" target="_blank" rel="noopener noreferrer">TheMealDB</a>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
          <a href="https://adresse.data.gouv.fr" target="_blank" rel="noopener noreferrer">API Adresse</a>
        </div>
      </div>

      <div class="container footer__bottom">
        <span>© {{ year }} Food Trip</span>
        <span>Projet réalisé par Hiba &amp; Shirel</span>
      </div>
    </footer>
  `,
  styles: `
    .footer {
      margin-top: auto;
      padding-top: 64px;
      color: #d9cbbb;
      background: var(--ink);
    }

    .footer__inner {
      display: grid;
      grid-template-columns: 1.6fr repeat(3, 1fr);
      gap: 40px;
      padding-bottom: 48px;
    }

    .footer__logo {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: var(--font-display);
      font-size: 1.4rem;
      font-weight: 600;
      color: var(--cream);

      em {
        color: var(--saffron);
      }
    }

    .footer__brand p {
      margin-top: 14px;
      max-width: 30ch;
      font-size: 0.92rem;
    }

    .footer__col {
      display: flex;
      flex-direction: column;
      gap: 10px;

      h4 {
        margin-bottom: 6px;
        font-family: var(--font-body);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--saffron);
      }

      a {
        width: fit-content;
        font-size: 0.92rem;
        color: #d9cbbb;
        transition: color 0.2s;

        &:hover {
          color: #fff;
        }
      }
    }

    .footer__bottom {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      padding-block: 20px;
      font-size: 0.82rem;
      border-top: 1px solid rgb(255 255 255 / 10%);
    }

    @media (max-width: 860px) {
      .footer__inner {
        grid-template-columns: 1fr 1fr;
      }

      .footer__brand {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class Footer {
  readonly year = new Date().getFullYear();
}
