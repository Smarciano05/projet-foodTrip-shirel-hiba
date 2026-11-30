import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Journal } from './journal';

describe('Journal', () => {
  let component: Journal;
  let fixture: ComponentFixture<Journal>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Journal],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Journal);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    http.expectOne('/api/favorites').flush([
      { id: '1', idMeal: '52844', name: 'Lasagne', image: '', country: 'Italie' },
      { id: '2', idMeal: '52772', name: 'Teriyaki', image: '', country: 'Japon' },
      { id: '3', idMeal: '52781', name: 'Irish stew', image: '', country: 'Irlande' },
    ]);
    http.expectOne('/api/tasted').flush([]);
    http.expectOne('/api/notes').flush([
      { id: '1', text: 'Délicieux', rating: 5, target: 'Lasagne' },
      { id: '2', text: 'Correct', rating: 2, target: 'Italie' },
    ]);
  });

  it('charge les trois collections du carnet', () => {
    expect(component.loading()).toBe(false);
    expect(component.favorites().length).toBe(3);
    expect(component.notes().length).toBe(2);
  });

  it('calcule la note moyenne', () => {
    expect(component.averageRating()).toBe(3.5);
  });

  it('crée une note et l\'ajoute à la liste', () => {
    component.setTab('notes');
    component.openCreate();
    component.noteForm.setValue({ text: 'Super', rating: 4, target: 'Lasagne' });
    component.save();

    const req = http.expectOne('/api/notes');
    expect(req.request.method).toBe('POST');
    req.flush({ id: '3', text: 'Super', rating: 4, target: 'Lasagne' });

    expect(component.notes().length).toBe(3);
    expect(component.formOpen()).toBe(false);
  });

  it('modifie le commentaire d\'un favori (PUT)', () => {
    component.edit(component.favorites()[0]);
    component.favoriteForm.controls.comment.setValue('À refaire !');
    component.save();

    const req = http.expectOne('/api/favorites/1');
    expect(req.request.method).toBe('PUT');
    req.flush({ ...req.request.body, id: '1' });

    expect(component.favorites()[0].comment).toBe('À refaire !');
  });

  it('supprime un favori après confirmation', () => {
    component.askRemove(component.favorites()[0], 'Lasagne');
    expect(component.pendingDelete()?.label).toBe('Lasagne');
    component.confirmRemove();

    const req = http.expectOne('/api/favorites/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(component.favorites().length).toBe(2);
    expect(component.pendingDelete()).toBeNull();
  });

  it('propose les plats et pays du carnet comme cibles de note', () => {
    expect(component.noteTargets()).toContain('Lasagne');
  });

  it('sélectionne tout puis désélectionne tout', () => {
    component.toggleSelectionMode();
    component.toggleSelectAll();
    expect(component.selectedCount()).toBe(3);
    expect(component.allSelected()).toBe(true);
    component.toggleSelectAll();
    expect(component.selectedCount()).toBe(0);
  });

  it('supprime en masse les favoris sélectionnés', () => {
    component.toggleSelectionMode();
    component.toggleSelected('1');
    component.toggleSelected('3');
    component.askBulkRemove();
    expect(component.confirmBulk()).toBe(true);
    component.bulkRemove();

    for (const id of ['1', '3']) {
      const req = http.expectOne(`/api/favorites/${id}`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    }

    expect(component.favorites().map((meal) => meal.name)).toEqual(['Teriyaki']);
    expect(component.selectionMode()).toBe(false);
    expect(component.selectedCount()).toBe(0);
  });

  it('garde les favoris dont la suppression a échoué', () => {
    component.toggleSelectionMode();
    component.toggleSelectAll();
    component.bulkRemove();
    http.expectOne('/api/favorites/1').flush(null);
    http.expectOne('/api/favorites/2').flush({ message: 'Erreur' }, { status: 500, statusText: 'Error' });
    http.expectOne('/api/favorites/3').flush(null);
    expect(component.favorites().map((meal) => meal.name)).toEqual(['Teriyaki']);
  });
});
