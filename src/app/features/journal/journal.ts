import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Favorite, JournalPath, Note, Tasted } from './journal.model';
import { JournalService } from './journal.service';
import { MealApi, MealSummary } from '../../core/services/meal-api';
import { ToastService } from '../../core/services/toast';
import { FOOD_DESTINATIONS } from '../../core/data/food-destinations';

type JournalItem = Favorite | Tasted | Note;

const TABS: JournalPath[] = ['favorites', 'tasted', 'notes'];

@Component({
  selector: 'app-journal',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './journal.html',
  styleUrl: './journal.scss',
})
export class Journal implements OnInit {
  private service = inject(JournalService);
  private fb = inject(NonNullableFormBuilder);
  private mealApi = inject(MealApi);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);

  tab = signal<JournalPath>('favorites');
  favorites = signal<Favorite[]>([]);
  tasted = signal<Tasted[]>([]);
  notes = signal<Note[]>([]);
  loading = signal(false);
  error = signal('');
  formOpen = signal(false);
  editingId = signal<string | null>(null);
  saving = signal(false);

  /** Élément en attente de confirmation de suppression */
  pendingDelete = signal<{ id: string; label: string } | null>(null);
  deleting = signal(false);

  /** Sélection multiple des favoris (suppression en masse) */
  selectionMode = signal(false);
  selectedIds = signal<ReadonlySet<string>>(new Set());
  confirmBulk = signal(false);
  selectedCount = computed(() => this.selectedIds().size);
  allSelected = computed(
    () => this.favorites().length > 0 && this.selectedIds().size === this.favorites().length,
  );

  /** Recherche TheMealDB pour ajouter un favori sans saisir d'identifiant */
  mealQuery = signal('');
  mealResults = signal<MealSummary[]>([]);
  searchingMeals = signal(false);
  mealSearchDone = signal(false);

  readonly destinations = FOOD_DESTINATIONS;
  readonly stars = [1, 2, 3, 4, 5];

  /** Suggestions pour relier une note à un plat ou un pays du carnet */
  noteTargets = computed(() => [
    ...new Set([
      ...this.favorites().map((meal) => meal.name),
      ...this.tasted().map((country) => country.name),
    ]),
  ]);

  averageRating = computed(() => {
    const list = this.notes();
    if (!list.length) return 0;
    return Math.round((list.reduce((sum, note) => sum + Number(note.rating), 0) / list.length) * 10) / 10;
  });

  favoriteForm = this.fb.group({
    idMeal: ['', Validators.required],
    name: ['', Validators.required],
    image: [''],
    country: [''],
    comment: ['', Validators.maxLength(500)],
  });
  tastedForm = this.fb.group({
    code: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(3)]],
    name: ['', Validators.required],
    flag: [''],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
  });
  noteForm = this.fb.group({
    text: ['', Validators.required],
    rating: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
    target: [''],
  });

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const tab = params.get('tab') as JournalPath | null;
      if (tab && TABS.includes(tab)) {
        this.tab.set(tab);
      }
    });
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.error.set('');
    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending === 0) this.loading.set(false);
    };
    this.service.list<Favorite>('favorites').subscribe({
      next: (items) => this.favorites.set(items),
      error: () => { this.error.set('Impossible de charger les plats favoris.'); done(); },
      complete: done,
    });
    this.service.list<Tasted>('tasted').subscribe({
      next: (items) => this.tasted.set(items),
      error: () => { this.error.set('Impossible de charger les pays goûtés.'); done(); },
      complete: done,
    });
    this.service.list<Note>('notes').subscribe({
      next: (items) => this.notes.set(items),
      error: () => { this.error.set('Impossible de charger les notes.'); done(); },
      complete: done,
    });
  }

  setTab(tab: JournalPath): void {
    this.tab.set(tab);
    this.cancel();
    this.exitSelection();
    this.location.replaceState('/journal', `tab=${tab}`);
  }

  openCreate(): void {
    this.editingId.set(null);
    switch (this.tab()) {
      case 'favorites': this.favoriteForm.reset(); this.resetMealSearch(); break;
      case 'tasted': this.tastedForm.reset({ code: '', name: '', flag: '', date: new Date().toISOString().slice(0, 10) }); break;
      case 'notes': this.noteForm.reset({ text: '', rating: 3, target: '' }); break;
    }
    this.formOpen.set(true);
  }

  /** Ouvre directement le formulaire de note lié à un plat ou un pays. */
  addNoteFor(target: string): void {
    this.tab.set('notes');
    this.location.replaceState('/journal', 'tab=notes');
    this.editingId.set(null);
    this.noteForm.reset({ text: '', rating: 4, target });
    this.formOpen.set(true);
  }

  edit(item: JournalItem): void {
    this.editingId.set(item.id ?? null);
    this.currentForm().reset();
    this.currentForm().patchValue(item as never);
    this.formOpen.set(true);
  }

  cancel(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  save(): void {
    const form = this.currentForm();
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    const path = this.tab();
    const value = form.getRawValue();
    const id = this.editingId();
    const request = id
      ? this.service.update(path, id, value)
      : this.service.create(path, value);

    this.saving.set(true);
    request.subscribe({
      next: (saved) => {
        this.upsert(path, saved as Favorite & Tasted & Note, !!id);
        this.saving.set(false);
        this.cancel();
        this.toast.success(id ? 'Modification enregistrée.' : 'Ajouté à ton carnet !');
      },
      error: () => {
        this.saving.set(false);
        this.error.set('La sauvegarde a échoué.');
        this.toast.error('La sauvegarde a échoué. Réessaie.');
      },
    });
  }

  askRemove(item: { id?: string }, label: string): void {
    if (!item.id) return;
    this.pendingDelete.set({ id: item.id, label });
  }

  confirmRemove(): void {
    const pending = this.pendingDelete();
    if (!pending) return;
    this.remove({ id: pending.id });
  }

  remove(item: { id?: string }): void {
    if (!item.id) return;
    const path = this.tab();
    const id = item.id;
    this.deleting.set(true);
    this.service.remove(path, id).subscribe({
      next: () => {
        const without = <T extends { id?: string }>(list: T[]) => list.filter((entry) => entry.id !== id);
        if (path === 'favorites') this.favorites.update(without);
        else if (path === 'tasted') this.tasted.update(without);
        else this.notes.update(without);
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.toast.success('Élément supprimé du carnet.');
      },
      error: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.error.set('La suppression a échoué.');
        this.toast.error('La suppression a échoué.');
      },
    });
  }

  // ---------- Sélection multiple des favoris ----------
  toggleSelectionMode(): void {
    if (this.selectionMode()) {
      this.exitSelection();
    } else {
      this.selectionMode.set(true);
    }
  }

  exitSelection(): void {
    this.selectionMode.set(false);
    this.selectedIds.set(new Set());
    this.confirmBulk.set(false);
  }

  isSelected(id?: string): boolean {
    return !!id && this.selectedIds().has(id);
  }

  toggleSelected(id?: string): void {
    if (!id) return;
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  toggleSelectAll(): void {
    this.selectedIds.set(
      this.allSelected()
        ? new Set()
        : new Set(this.favorites().map((meal) => meal.id).filter((id): id is string => !!id)),
    );
  }

  askBulkRemove(): void {
    if (this.selectedCount()) this.confirmBulk.set(true);
  }

  /** Supprime tous les favoris sélectionnés (les échecs éventuels sont signalés). */
  bulkRemove(): void {
    const ids = [...this.selectedIds()];
    if (!ids.length) return;
    this.deleting.set(true);
    forkJoin(
      ids.map((id) =>
        this.service.remove('favorites', id).pipe(
          map(() => id),
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((results) => {
      const removed = new Set(results.filter((id): id is string => id !== null));
      this.favorites.update((list) => list.filter((meal) => !meal.id || !removed.has(meal.id)));
      this.deleting.set(false);
      this.exitSelection();
      const failed = ids.length - removed.size;
      if (failed) {
        this.toast.error(`${removed.size} favori(s) supprimé(s), ${failed} échec(s). Réessaie pour les autres.`);
      } else {
        this.toast.success(`${removed.size} favori${removed.size > 1 ? 's' : ''} supprimé${removed.size > 1 ? 's' : ''} du carnet.`);
      }
    });
  }

  // ---------- Notation en étoiles ----------
  setRating(value: number): void {
    this.noteForm.controls.rating.setValue(value);
    this.noteForm.controls.rating.markAsDirty();
  }

  // ---------- Ajout d'un favori via TheMealDB ----------
  searchMeals(): void {
    const query = this.mealQuery().trim();
    if (!query) return;
    this.searchingMeals.set(true);
    this.mealSearchDone.set(false);
    this.mealApi.search(query).subscribe({
      next: (meals) => {
        this.mealResults.set(meals.slice(0, 6));
        this.searchingMeals.set(false);
        this.mealSearchDone.set(true);
      },
      error: () => {
        this.mealResults.set([]);
        this.searchingMeals.set(false);
        this.mealSearchDone.set(true);
        this.toast.error('La recherche TheMealDB a échoué.');
      },
    });
  }

  pickMeal(meal: MealSummary): void {
    this.favoriteForm.patchValue({
      idMeal: meal.idMeal,
      name: meal.strMeal,
      image: meal.strMealThumb,
      country: this.areaLabel(meal.strArea ?? ''),
    });
    this.mealResults.set([]);
    this.mealSearchDone.set(false);
  }

  /** Remplit drapeau et code à partir d'un pays connu de la roulette. */
  pickDestination(name: string): void {
    const destination = this.destinations.find((item) => item.name === name);
    if (!destination) return;
    this.tastedForm.patchValue({
      name: destination.name,
      flag: destination.flag,
      code: destination.code,
    });
  }

  areaLabel(area: string): string {
    return this.destinations.find((item) => item.area === area)?.name ?? area;
  }

  formatDate(date: string): string {
    const parsed = new Date(date);
    return isNaN(parsed.getTime())
      ? date
      : parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private resetMealSearch(): void {
    this.mealQuery.set('');
    this.mealResults.set([]);
    this.mealSearchDone.set(false);
  }

  private currentForm(): FormGroup {
    switch (this.tab()) {
      case 'favorites': return this.favoriteForm;
      case 'tasted': return this.tastedForm;
      case 'notes': return this.noteForm;
    }
  }

  private upsert(path: JournalPath, saved: Favorite & Tasted & Note, isUpdate: boolean): void {
    const apply = <T extends { id?: string }>(list: T[]) => isUpdate
      ? list.map((item) => item.id === saved.id ? saved as unknown as T : item)
      : [...list, saved as unknown as T];
    if (path === 'favorites') this.favorites.update(apply);
    else if (path === 'tasted') this.tasted.update(apply);
    else this.notes.update(apply);
  }
}
