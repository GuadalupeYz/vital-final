import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FormActions } from '../../components/form-actions/form-actions';
import { FormField } from '../../components/form-field/form-field';
import { PageHeader } from '../../components/page-header/page-header';
import { Paciente } from '../../models/clinica';
import { AuthService } from '../../services/auth';
import { PacienteService } from '../../services/pacientes';
import { TurnoService } from '../../services/turnos';
import { aFechaLocal, hoyIso, mensajeError } from '../../utils/formato';
import { traerTodas } from '../../utils/http';

@Component({
  selector: 'app-asignar-turno',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeader, FormField, FormActions, ErrorAlert],
  templateUrl: './asignar-turno.html',
  styleUrl: './asignar-turno.scss',
})
export class AsignarTurno implements OnInit {
  private pacientesService = inject(PacienteService);
  private turnos = inject(TurnoService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  /** Volver al inicio del rol (admin: panel; empleado: gestión de pacientes). */
  inicio = inject(AuthService).rutaInicio();
  pacientes = signal<Paciente[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  error = signal<string | null>(null);
  exito = signal<string | null>(null);
  minimo = hoyIso();

  form = this.fb.nonNullable.group({
    paciente_id: ['', Validators.required],
    fecha: [hoyIso(), Validators.required],
  });

  ngOnInit(): void {
    traerTodas((page, per_page) => this.pacientesService.listar({ page, per_page }), 'pacientes').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: todos => { this.pacientes.set(todos); this.cargando.set(false); },
      error: err => { this.cargando.set(false); this.error.set(mensajeError(err, 'No se pudieron cargar los pacientes.')); },
    });
  }

  invalido(campo: 'paciente_id' | 'fecha'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { paciente_id, fecha } = this.form.getRawValue();
    const paciente = this.pacientes().find(p => p.id === Number(paciente_id));
    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(null);
    this.turnos.crear(Number(paciente_id), aFechaLocal(fecha)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.exito.set(`Turno asignado a ${paciente?.nombre ?? 'el paciente'} para el ${aFechaLocal(fecha)}.`);
        this.form.patchValue({ paciente_id: '' });
        this.form.markAsUntouched();
      },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err, 'No se pudo asignar el turno.')); },
    });
  }
}
