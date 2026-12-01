import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Nota, Progreso } from '../../models/clinica';
import { NotaService } from '../../services/notas';
import { hoyIso, mensajeError } from '../../utils/formato';
import { ConfirmBanner } from '../confirm-banner/confirm-banner';
import { ErrorAlert } from '../error-alert/error-alert';
import { FormActions } from '../form-actions/form-actions';
import { FormField } from '../form-field/form-field';
import { LoadingState } from '../loading-state/loading-state';
import { StatusBadge } from '../status-badge/status-badge';

/** Notas de evolución de un plan: lectura para pacientes, CRUD para profesionales y administración. */
@Component({
  selector: 'app-notas-plan',
  standalone: true,
  imports: [ReactiveFormsModule, StatusBadge, FormField, FormActions, ConfirmBanner, LoadingState, ErrorAlert],
  templateUrl: './notas-plan.html',
})
export class NotasPlan implements OnInit {
  private servicio = inject(NotaService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  planId = input.required<number>();
  editable = input(false);

  notas = signal<Nota[]>([]);
  cargando = signal(false);
  error = signal<string | null>(null);
  errorForm = signal<string | null>(null);
  guardando = signal(false);
  mostrarForm = signal(false);
  editando = signal<number | null>(null);
  pendienteEliminar = signal<Nota | null>(null);

  readonly progresos: { valor: Progreso; etiqueta: string }[] = [
    { valor: 'mejora', etiqueta: 'Mejora' },
    { valor: 'estable', etiqueta: 'Estable' },
    { valor: 'empeora', etiqueta: 'Empeora' },
  ];

  form = this.fb.nonNullable.group({
    fecha: [hoyIso(), Validators.required],
    contenido: ['', [Validators.required, Validators.pattern(/\S/)]],
    progreso: [''],
  });

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.listarPorPlan(this.planId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.notas.set(res.notas); this.cargando.set(false); },
      error: err => {
        this.cargando.set(false);
        this.error.set(err.status === 403 ? 'No tenés acceso a las notas de este plan.' : mensajeError(err, 'No se pudieron cargar las notas.'));
      },
    });
  }

  abrir(nota?: Nota): void {
    this.errorForm.set(null);
    this.editando.set(nota?.id ?? null);
    this.form.reset({
      fecha: nota?.fecha_iso ?? hoyIso(),
      contenido: nota?.contenido ?? '',
      progreso: nota?.progreso ?? '',
    });
    this.mostrarForm.set(true);
  }

  cancelar(): void {
    this.mostrarForm.set(false);
    this.editando.set(null);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const data = { fecha: v.fecha, contenido: v.contenido.trim(), progreso: (v.progreso || null) as Progreso | null };
    const id = this.editando();
    this.guardando.set(true);
    this.errorForm.set(null);
    const peticion = id === null ? this.servicio.crear({ ...data, plan_id: this.planId() }) : this.servicio.actualizar(id, data);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.guardando.set(false); this.cancelar(); this.cargar(); },
      error: err => { this.guardando.set(false); this.errorForm.set(mensajeError(err, 'No se pudo guardar la nota.')); },
    });
  }

  confirmarEliminar(): void {
    const nota = this.pendienteEliminar();
    if (!nota || this.guardando()) return;
    this.guardando.set(true);
    this.servicio.eliminar(nota.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.guardando.set(false); this.pendienteEliminar.set(null); this.cargar(); },
      error: err => { this.guardando.set(false); this.pendienteEliminar.set(null); this.error.set(mensajeError(err, 'No se pudo eliminar la nota.')); },
    });
  }
}
