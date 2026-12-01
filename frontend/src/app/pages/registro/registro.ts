import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthLayout } from '../../components/auth-layout/auth-layout';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FormField } from '../../components/form-field/form-field';
import { AuthService } from '../../services/auth';
import { mensajeError } from '../../utils/formato';

type Field = 'nombre' | 'apellido' | 'dni' | 'telefono' | 'email' | 'contrasena' | 'confirmar';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const { contrasena, confirmar } = group.value;
  return contrasena && confirmar && contrasena !== confirmar ? { passwordsMismatch: true } : null;
}

@Component({ selector: 'app-registro', standalone: true, imports: [ReactiveFormsModule, AuthLayout, FormField, ErrorAlert], templateUrl: './registro.html', styleUrl: './registro.scss' })
export class RegistroComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  form = inject(FormBuilder).nonNullable.group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(50)]],
      apellido: ['', [Validators.required, Validators.maxLength(49)]],
      dni: ['', [Validators.required, Validators.pattern(/^\d{7,8}$/)]],
      telefono: ['', [Validators.required, Validators.pattern(/^\+?\d{8,15}$/)]],
      email: ['', [Validators.required, Validators.email]],
      contrasena: ['', [Validators.required, Validators.minLength(4)]],
      confirmar: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  error = signal<string | null>(null);
  loading = signal(false);

  invalid(field: Field): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || c.dirty);
  }

  mismatch(): boolean {
    const c = this.form.controls.confirmar;
    return this.form.hasError('passwordsMismatch') && (c.touched || c.dirty);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nombre, apellido, dni, telefono, email, contrasena } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);
    this.auth.register({ nombre: `${nombre} ${apellido}`.trim(), dni, telefono, email, contrasena }).subscribe({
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

  private mensaje(err: { status?: number; error?: { message?: string } }): string {
    if (err.status === 409) return 'Ya existe una cuenta con ese email o DNI. Probá iniciar sesión.';
    if (err.status === 400) return mensajeError(err, 'Revisá los datos ingresados.');
    return mensajeError(err, 'No se pudo crear la cuenta. Intentá nuevamente.');
  }
}
