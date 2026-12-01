import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, Observable, of, switchMap } from 'rxjs';
import { Plan } from '../../models/clinica';
import { Ejercicio } from '../../models/ejercicio';
import { EjerciciosService } from '../../services/ejercicios';
import { PlanService } from '../../services/planes';
import { hoyIso, mensajeError, sumarSemanas } from '../../utils/formato';
import { ErrorAlert } from '../error-alert/error-alert';
import { FormActions } from '../form-actions/form-actions';
import { FormField } from '../form-field/form-field';
import { LoadingState } from '../loading-state/loading-state';

export interface PlanGuardado {
  plan: Plan;
  mensaje: string;
}

const MOTIVOS_EMAIL: Record<string, string> = {
  pendiente_validacion: 'el paciente todavía no está validado',
  suspendido: 'el acceso del paciente está suspendido',
  error_envio: 'falló el envío del correo',
};

/** Alta o edición de un plan con ejercicios del catálogo, series y repeticiones. */
@Component({
  selector: 'app-plan-form',
  standalone: true,
  imports: [ReactiveFormsModule, FormField, FormActions, LoadingState, ErrorAlert],
  templateUrl: './plan-form.html',
})
export class PlanForm implements OnInit {
  private planes = inject(PlanService);
  private catalogoService = inject(EjerciciosService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  fichaId = input.required<number>();
  plan = input<Plan>();
  guardado = output<PlanGuardado>();
  cancelado = output<void>();

  catalogo = signal<Ejercicio[]>([]);
  cargandoCatalogo = signal(true);
  errorCatalogo = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);
  enviarEmail = signal(false);
  elegido = signal('');

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    descripcion: ['', Validators.maxLength(200)],
    duracion_semanas: [4, [Validators.required, Validators.min(1), Validators.max(104)]],
    fecha_inicio: [hoyIso(), Validators.required],
    fecha_fin: [sumarSemanas(hoyIso(), 4), Validators.required],
    activo: [true],
    ejercicios: this.fb.array<FormGroup>([]),
  });

  get ejercicios(): FormArray<FormGroup> { return this.form.controls.ejercicios; }

  disponibles = computed(() => {
    this.cambios();
    const usados = new Set(this.ejercicios.controls.map(g => g.value.ejercicio_id));
    return this.catalogo().filter(e => !usados.has(e.id));
  });
  private cambios = signal(0);

  ngOnInit(): void {
    const p = this.plan();
    if (p) {
      this.form.patchValue({
        nombre: p.nombre, descripcion: p.descripcion ?? '', duracion_semanas: p.duracion_semanas,
        fecha_inicio: p.fecha_inicio_iso, fecha_fin: p.fecha_fin_iso, activo: p.activo,
      });
      p.ejercicios.forEach(e => this.agregarFila(e.ejercicio_id, e.nombre, e.series, e.repeticiones, e.id));
    }
    // La fecha de fin se sugiere sola a partir del inicio y la duración
    const sugerir = () => {
      const { fecha_inicio, duracion_semanas } = this.form.getRawValue();
      const fin = sumarSemanas(fecha_inicio, Number(duracion_semanas));
      if (fin) this.form.controls.fecha_fin.setValue(fin);
    };
    this.form.controls.fecha_inicio.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sugerir);
    this.form.controls.duracion_semanas.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sugerir);

    this.catalogoService.todos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.catalogo.set(res.ejercicios); this.cargandoCatalogo.set(false); },
      error: () => { this.errorCatalogo.set(true); this.cargandoCatalogo.set(false); },
    });
  }

  private agregarFila(ejercicioId: number, nombre: string, series: number, repeticiones: number, peId: number | null = null): void {
    this.ejercicios.push(this.fb.nonNullable.group({
      ejercicio_id: [ejercicioId],
      nombre: [nombre],
      pe_id: [peId],
      series: [series, [Validators.required, Validators.min(1), Validators.max(99)]],
      repeticiones: [repeticiones, [Validators.required, Validators.min(1), Validators.max(999)]],
    }) as unknown as FormGroup);
    this.cambios.update(n => n + 1);
  }

  agregar(valor: string): void {
    const id = Number(valor);
    const ej = this.catalogo().find(e => e.id === id);
    if (!ej) return;
    this.agregarFila(ej.id, ej.nombre, 3, 10);
    this.elegido.set('');
  }

  quitar(i: number): void {
    this.ejercicios.removeAt(i);
    this.cambios.update(n => n + 1);
  }

  invalido(campo: 'nombre' | 'duracion_semanas' | 'fecha_inicio' | 'fecha_fin' | 'descripcion'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    if (v.fecha_fin < v.fecha_inicio) { this.error.set('La fecha de fin no puede ser anterior a la de inicio.'); return; }
    const base = {
      nombre: v.nombre.trim(), descripcion: v.descripcion.trim(), duracion_semanas: Number(v.duracion_semanas),
      fecha_inicio: v.fecha_inicio, fecha_fin: v.fecha_fin, activo: v.activo,
    };
    const filas = this.ejercicios.getRawValue() as { ejercicio_id: number; pe_id: number | null; series: number; repeticiones: number }[];
    this.guardando.set(true);
    this.error.set(null);

    const existente = this.plan();
    let flujo: Observable<PlanGuardado>;
    if (!existente) {
      flujo = this.planes.crear({
        ...base, ficha_id: this.fichaId(),
        ejercicios: filas.map(f => ({ ejercicio_id: f.ejercicio_id, series: Number(f.series), repeticiones: Number(f.repeticiones) })),
        enviar_email: this.enviarEmail(),
      }).pipe(switchMap(plan => of({ plan, mensaje: this.mensajeCreacion(plan) })));
    } else {
      const originales = existente.ejercicios;
      const tareas: Observable<unknown>[] = [];
      for (const o of originales) {
        const fila = filas.find(f => f.pe_id === o.id);
        if (!fila) tareas.push(this.planes.quitarEjercicio(o.id));
        else if (Number(fila.series) !== o.series || Number(fila.repeticiones) !== o.repeticiones) {
          tareas.push(this.planes.actualizarEjercicio(o.id, { series: Number(fila.series), repeticiones: Number(fila.repeticiones) }));
        }
      }
      for (const f of filas.filter(f => f.pe_id === null)) {
        tareas.push(this.planes.agregarEjercicio(existente.id, { ejercicio_id: f.ejercicio_id, series: Number(f.series), repeticiones: Number(f.repeticiones) }));
      }
      flujo = this.planes.actualizar(existente.id, base).pipe(
        switchMap(plan => (tareas.length ? forkJoin(tareas) : of([])).pipe(switchMap(() => this.planes.detalle(plan.id)))),
        switchMap(plan => of({ plan, mensaje: 'Plan actualizado.' })),
      );
    }
    flujo.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.guardando.set(false); this.guardado.emit(res); },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err, 'No se pudo guardar el plan.')); },
    });
  }

  private mensajeCreacion(plan: Plan): string {
    if (!this.enviarEmail() || !plan.email) return 'Plan creado.';
    if (plan.email.enviado) return 'Plan creado y enviado por email al paciente.';
    const motivo = MOTIVOS_EMAIL[plan.email.motivo ?? ''] ?? 'no se pudo enviar';
    return `Plan creado. No se envió el email: ${motivo}.`;
  }
}
