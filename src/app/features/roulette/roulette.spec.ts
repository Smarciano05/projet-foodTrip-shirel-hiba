import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Roulette } from './roulette';

describe('Roulette', () => {
  let component: Roulette;
  let fixture: ComponentFixture<Roulette>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Roulette],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Roulette);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /** Angle (0-359) du centre du segment situé sous le pointeur. */
  function pointedIndex(): number {
    const count = component.wheelCountries().length;
    const segment = 360 / count;
    const angleUnderPointer = (((-component.rotation) % 360) + 360) % 360;
    return Math.floor(angleUnderPointer / segment);
  }

  it('arrête la roue sur le pays tiré, y compris aux tirages suivants', () => {
    vi.useFakeTimers();
    const randoms = [0.1, 0.5, 0.0, 0.73, 0.2, 0.9];
    let call = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => randoms[call++ % randoms.length]);

    for (let spin = 0; spin < 3; spin++) {
      component.spinWheel();
      vi.advanceTimersByTime(5000);
      const selected = component.selectedCountry();
      expect(selected).not.toBeNull();
      expect(component.wheelCountries()[pointedIndex()]).toBe(selected);
    }
  });

  it('ignore un clic pendant que la roue tourne', () => {
    vi.useFakeTimers();
    component.spinWheel();
    const rotation = component.rotation;
    component.spinWheel();
    expect(component.rotation).toBe(rotation);
  });
});
