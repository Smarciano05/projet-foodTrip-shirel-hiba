import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('détecte des mots de passe différents', () => {
    component.form.setValue({ name: 'Hiba', email: 'hiba@test.fr', password: 'secret1', confirm: 'secret2' });
    expect(component.form.hasError('mismatch')).toBe(true);
    component.form.controls.confirm.setValue('secret1');
    expect(component.form.valid).toBe(true);
  });

  it('ne soumet pas un formulaire invalide', () => {
    component.submit();
    expect(component.loading()).toBe(false);
    expect(component.form.touched).toBe(true);
  });
});
