import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;

  async function setup(queryParams: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    await TestBed.inject(Router).navigate([], { queryParams });
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  }

  it('should create', async () => {
    await setup();
    expect(component).toBeTruthy();
  });

  it('ne contacte pas l\'API si le formulaire est invalide', async () => {
    await setup();
    component.form.setValue({ email: 'pas-un-email', password: '' });
    component.submit();
    http.expectNone('/api/login');
    expect(component.loading()).toBe(false);
  });

  it('affiche le message d\'erreur renvoyé par l\'API', async () => {
    await setup();
    component.form.setValue({ email: 'demo@foodtrip.fr', password: 'faux' });
    component.submit();
    http
      .expectOne('/api/login')
      .flush({ message: 'Email ou mot de passe incorrect' }, { status: 401, statusText: 'Unauthorized' });
    expect(component.error()).toBe('Email ou mot de passe incorrect');
    expect(component.loading()).toBe(false);
  });

  it('remplit le compte de démonstration', async () => {
    await setup();
    component.fillDemo();
    expect(component.form.valid).toBe(true);
  });
});
