import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ConfirmBanner } from '../../components/confirm-banner/confirm-banner';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { FormActions } from '../../components/form-actions/form-actions';
import { FormField } from '../../components/form-field/form-field';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { Paginador } from '../../components/paginador/paginador';
import { TableCard } from '../../components/table-card/table-card';
import { Empleado } from '../../models/clinica';
import { EmpleadoService } from '../../services/empleados';
import { NotificacionService } from '../../services/notificaciones';
import { mensajeError } from '../../utils/formato';

type Campo = 'nombre' | 'email' | 'telefono' | 'dni' | 'contrasena';

/** Alta y baja del personal de recepción (solo admin). */
@Component({
  selector: 'app-gestion-empleados',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeader, FilterBar, FormField, FormActions, ErrorAlert, LoadingState, TableCard, Paginador, ConfirmBanner],
  templateUrl: './gestion-empleados.html',
})
export class GestionEmpleados implements OnInit {
  private servicio = inject(EmpleadoService);
  private notificaciones = inject(NotificacionService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private solicitud?: Subscription;

  empleados = signal<Empleado[]>([]);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  cargando = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);
  errorAlta = signal<string | null>(null);
  creando = signal(false);
  eliminando = signal<Empleado | null>(null);

  filtros = this.fb.nonNullable.group({ q: [''] });
  private q = '';

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    telefono: ['', [Validators.required, Validators.pattern(/^\+?\d{8,15}$/)]],
    dni: ['', [Validators.required, Validators.pattern(/^\d{7,8}$/)]],
    contrasena: ['', [Validators.required, Validators.minLength(4)]],
  });

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.solicitud?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.solicitud = this.servicio.listar(this.page(), this.q).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        if (res.pages > 0 && res.page > res.pages) { this.page.set(res.pages); this.cargar(); return; }
        this.empleados.set(res.empleados);
        this.page.set(res.page);
        this.pages.set(res.pages);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: err => {
        this.empleados.set([]);
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudieron cargar los empleados.'));
      },
    });
  }

  filtrar(): void {
    this.q = this.filtros.getRawValue().q.trim();
    this.page.set(1);
    this.cargar();
  }

  limpiar(): void {
    this.filtros.reset({ q: '' });
    this.filtrar();
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }

  invalido(campo: Campo): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  abrirAlta(): void {
    this.form.reset();
    this.errorAlta.set(null);
    this.eliminando.set(null);
    this.creando.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.guardando()) return;
    this.guardando.set(true);
    this.errorAlta.set(null);
    const v = this.form.getRawValue();
    this.servicio.crear({ ...v, nombre: v.nombre.trim(), email: v.email.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: e => {
          this.guardando.set(false);
          this.creando.set(false);
          this.notificaciones.exito(`Se creó la cuenta de ${e.nombre}.`);
          this.cargar();
        },
        error: err => {
          this.guardando.set(false);
          this.errorAlta.set(mensajeError(err, 'No se pudo crear el empleado. Verificá que el email o DNI no estén registrados.'));
        },
      });
  }

  confirmarEliminar(): void {
    const e = this.eliminando();
    if (!e || this.guardando()) return;
    this.guardando.set(true);
    this.servicio.eliminar(e.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.eliminando.set(null);
        this.notificaciones.exito(`Se eliminó la cuenta de ${e.nombre}.`);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.error.set(mensajeError(err, 'No se pudo eliminar el empleado.'));
      },
    });
  }
}
