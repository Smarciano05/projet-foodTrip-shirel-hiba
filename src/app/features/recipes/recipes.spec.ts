import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Recipes } from './recipes';

describe('Recipes', () => {
  let component: Recipes;
  let fixture: ComponentFixture<Recipes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Recipes],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Recipes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('refuse une recherche sans critère', () => {
    component.clearFilters();
    component.searchRecipes();
    expect(component.error()).toContain('au moins un filtre');
    expect(component.loading()).toBe(false);
  });

  it('affiche le drapeau et le nom français d\'une cuisine', () => {
    expect(component.areaLabel('Italian')).toBe('🇮🇹 Italie');
    expect(component.areaLabel('Unknown')).toBe('Unknown');
  });
});
