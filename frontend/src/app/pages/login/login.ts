import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthLayout } from '../../components/auth-layout/auth-layout';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FormField } from '../../components/form-field/form-field';
import { AuthService } from '../../services/auth';
import { mensajeError } from '../../utils/formato';

@Component({ selector: 'app-login', standalone: true, imports: [ReactiveFormsModule, AuthLayout, FormField, ErrorAlert], templateUrl: './login.html', styleUrl: './login.scss' })
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required, Validators.minLength(4)]],
  });

  error = signal<string | null>(null);
  loading = signal(false);
  aviso = signal<string | null>(avisoDeSesion(inject(ActivatedRoute, { optional: true })?.snapshot.queryParamMap.get('sesion')));

  invalid(control: 'email' | 'contrasena'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, contrasena } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(email, contrasena).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigateByUrl(this.auth.rutaInicio());
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.mensaje(err));
      },
    });
  }

  private mensaje(err: { status?: number }): string {
    if (err.status === 401) return mensajeError(err, 'Email o contraseña incorrectos.');
    if (err.status === 403) return 'Tu cuenta está suspendida. Comunicate con el centro para reactivarla.';
    if (err.status === 400) return 'Completá el email y la contraseña.';
    return mensajeError(err, 'No se pudo iniciar sesión. Intentá nuevamente.');
  }
}

function avisoDeSesion(motivo: string | null | undefined): string | null {
  if (motivo === 'expirada') return 'Tu sesión venció. Ingresá nuevamente para continuar.';
  if (motivo === 'suspendida') return 'Tu cuenta está suspendida. Comunicate con el centro.';
  return null;
}
