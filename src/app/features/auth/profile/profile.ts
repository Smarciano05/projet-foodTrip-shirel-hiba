import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Auth } from '../../../core/auth';
import { ToastService } from '../../../core/services/toast';
import { JournalService } from '../../journal/journal.service';
import { Favorite, Note, Tasted } from '../../journal/journal.model';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile implements OnInit {
  private fb = inject(FormBuilder);
  private journal = inject(JournalService);
  private toast = inject(ToastService);
  auth = inject(Auth);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(40)]],
    email: ['', [Validators.required, Validators.email]],
  });

  loading = signal(true);
  saving = signal(false);
  message = signal('');
  error = signal('');
  stats = signal({ favorites: 0, tasted: 0, notes: 0 });
  recentFlags = signal<string[]>([]);

  initial = computed(() => (this.auth.user()?.name ?? '?').trim().charAt(0).toUpperCase());

  ngOnInit() {
    this.auth.getProfile().subscribe({
      next: (user) => {
        this.form.patchValue({ name: user.name, email: user.email });
        this.loading.set(false);
        this.loadStats();
      },
      error: () => this.auth.logout(),
    });
  }

  private loadStats(): void {
    forkJoin({
      favorites: this.journal.list<Favorite>('favorites'),
      tasted: this.journal.list<Tasted>('tasted'),
      notes: this.journal.list<Note>('notes'),
    }).subscribe({
      next: ({ favorites, tasted, notes }) => {
        this.stats.set({ favorites: favorites.length, tasted: tasted.length, notes: notes.length });
        this.recentFlags.set(tasted.slice(-8).map((country) => country.flag).filter(Boolean));
      },
      error: () => {
        /* Les statistiques sont facultatives : on garde les zéros */
      },
    });
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.message.set('');
    this.error.set('');
    this.saving.set(true);

    this.auth.updateProfile(this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.markAsPristine();
        this.message.set('Profil mis à jour.');
        this.toast.success('Profil mis à jour.');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err.error?.message ?? 'Mise à jour impossible.');
      },
    });
  }

  logout() {
    this.auth.logout();
    this.toast.info('Tu es déconnecté·e. À bientôt !');
  }
}
