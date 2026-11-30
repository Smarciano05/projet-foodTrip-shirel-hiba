import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth';
import { ToastService } from '../../../core/services/toast';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  error = signal('');
  loading = signal(false);
  showPassword = signal(false);
  readonly expired = this.route.snapshot.queryParamMap.has('expired');

  fillDemo(): void {
    this.form.setValue({ email: 'demo@foodtrip.fr', password: 'demo1234' });
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      next: (res) => {
        this.toast.success(`Ravi de te revoir, ${res.user.name} !`);
        this.router.navigateByUrl(this.safeReturnUrl());
      },
      error: (err) => {
        console.error('Erreur login :', err);
        this.error.set(err.error?.message ?? 'Connexion impossible, réessayez.');
        this.loading.set(false);
      },
    });
  }

  /** N'accepte qu'une URL interne pour éviter les redirections externes. */
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/roulette';
  }
}
