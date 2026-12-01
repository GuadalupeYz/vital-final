import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth';
import { EjerciciosService } from '../../services/ejercicios';
import { Ejercicio } from '../../models/ejercicio';
import { ConfirmBanner } from '../confirm-banner/confirm-banner';
import { EjercicioImagen } from '../ejercicio-imagen/ejercicio-imagen';
import { ErrorAlert } from '../error-alert/error-alert';
import { FilterBar } from '../filter-bar/filter-bar';
import { FormActions } from '../form-actions/form-actions';
import { FormField } from '../form-field/form-field';
import { LoadingState } from '../loading-state/loading-state';
import { Paginador } from '../paginador/paginador';
import { TableCard } from '../table-card/table-card';

@Component({
  selector: 'app-ejercicios-catalogo',
  standalone: true,
  imports: [ReactiveFormsModule, EjercicioImagen, Paginador, LoadingState, ErrorAlert, FormField, FormActions, ConfirmBanner, FilterBar, TableCard],
  templateUrl: './ejercicios-catalogo.html',
})
export class EjerciciosCatalogo implements OnInit {
  private servicio = inject(EjerciciosService);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private solicitud?: Subscription;
  ejercicios = signal<Ejercicio[]>([]);
  cargando = signal(false);
  guardando = signal(false);
  errorLista = signal<string | null>(null);
  errorOperacion = signal<string | null>(null);
  exito = signal<string | null>(null);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  mostrarFormulario = signal(false);
  editando = signal<number | null>(null);
  pendienteEliminar = signal<Ejercicio | null>(null);
  private filtrosAplicados = { nombre: '', descripcion: '' };
  filtros = this.fb.nonNullable.group({ nombre: [''], descripcion: [''] });
  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    descripcion: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    instrucciones: ['', [Validators.required, Validators.pattern(/\S/)]],
    imagen_url: ['', [Validators.maxLength(255), Validators.pattern(/^https?:\/\/[^\s]+$/)]],
  });

  puedeEditar(): boolean { return ['admin', 'profesional'].includes(this.auth.getRol() ?? ''); }
  puedeEliminar(): boolean { return this.auth.getRol() === 'admin'; }

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.solicitud?.unsubscribe();
    this.cargando.set(true);
    this.errorLista.set(null);
    this.ejercicios.set([]);
    this.solicitud = this.servicio.listar(this.page(), this.filtrosAplicados.nombre, this.filtrosAplicados.descripcion)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.page.set(res.page);
          this.pages.set(res.pages);
          this.total.set(res.total);
          if (res.pages > 0 && res.page > res.pages) {
            this.page.set(res.pages);
            this.cargar();
            return;
          }
          this.ejercicios.set(res.ejercicios);
          this.cargando.set(false);
        },
        error: () => {
          this.cargando.set(false);
          this.errorLista.set('No se pudo cargar el catálogo de ejercicios.');
        },
      });
  }

  filtrar(): void {
    if (this.guardando() || this.pendienteEliminar()) return;
    this.filtrosAplicados = this.filtros.getRawValue();
    this.page.set(1);
    this.cargar();
  }

  cambiarPagina(page: number): void {
    if (this.cargando() || this.guardando() || this.pendienteEliminar() || page < 1 || page > this.pages() || page === this.page()) return;
    this.page.set(page);
    this.cargar();
  }

  abrirFormulario(ejercicio?: Ejercicio): void {
    if (!this.puedeEditar() || this.guardando() || this.pendienteEliminar()) return;
    this.errorOperacion.set(null);
    this.exito.set(null);
    this.editando.set(ejercicio?.id ?? null);
    this.form.reset(ejercicio ? { nombre: ejercicio.nombre, descripcion: ejercicio.descripcion,
      instrucciones: ejercicio.instrucciones, imagen_url: ejercicio.imagen_url ?? '' } : undefined);
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    if (!this.guardando()) this.mostrarFormulario.set(false);
  }

  guardar(): void {
    if (!this.puedeEditar() || this.guardando() || this.pendienteEliminar() || !this.mostrarFormulario()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const data = this.form.getRawValue();
    const id = this.editando();
    this.guardando.set(true);
    this.errorOperacion.set(null);
    this.exito.set(null);
    const solicitud = id === null ? this.servicio.crear(data) : this.servicio.actualizar(id, data);
    solicitud.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.exito.set(id === null ? 'Ejercicio creado.' : 'Ejercicio actualizado.');
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.errorOperacion.set(err.error?.message ?? 'No se pudo guardar el ejercicio.');
      },
    });
  }

  solicitarEliminar(ejercicio: Ejercicio): void {
    if (!this.puedeEliminar() || this.guardando() || this.pendienteEliminar()) return;
    this.exito.set(null);
    this.errorOperacion.set(null);
    this.pendienteEliminar.set(ejercicio);
  }

  cancelarEliminar(): void {
    if (!this.guardando()) this.pendienteEliminar.set(null);
  }

  confirmarEliminar(): void {
    const ejercicio = this.pendienteEliminar();
    if (!ejercicio || !this.puedeEliminar() || this.guardando()) return;
    this.guardando.set(true);
    this.servicio.eliminar(ejercicio.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.pendienteEliminar.set(null);
        this.exito.set('Ejercicio eliminado.');
        if (this.editando() === ejercicio.id) this.mostrarFormulario.set(false);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.pendienteEliminar.set(null);
        this.errorOperacion.set(err.error?.message ?? 'No se pudo eliminar el ejercicio.');
      },
    });
  }
}
