import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth';
import { ToastService } from '../../../core/services/toast';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirm')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(ToastService);

  form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.maxLength(40)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch }
  );

  error = signal('');
  loading = signal(false);
  showPassword = signal(false);

  private password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  /** Indicateur simple de robustesse du mot de passe (0 à 3). */
  strength = computed(() => {
    const value = this.password();
    if (!value) return 0;
    let score = value.length >= 6 ? 1 : 0;
    if (value.length >= 10) score++;
    if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score++;
    return Math.max(1, Math.min(score, 3));
  });

  readonly strengthLabels = ['', 'Faible', 'Correct', 'Solide'];

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { name, email, password } = this.form.getRawValue();

    this.auth.register(name.trim(), email.trim(), password).subscribe({
      next: (res) => {
        this.toast.success(`Bienvenue à bord, ${res.user.name} ! Ton carnet est prêt.`);
        this.router.navigate(['/roulette']);
      },
      error: (err) => {
        this.error.set(err.error?.message ?? 'Inscription impossible, réessayez.');
        this.loading.set(false);
      },
    });
  }
}
