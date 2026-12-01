import { Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Ficha } from '../../models/clinica';
import { FichaService } from '../../services/fichas';
import { mensajeError } from '../../utils/formato';
import { ErrorAlert } from '../error-alert/error-alert';
import { FormActions } from '../form-actions/form-actions';
import { FormField } from '../form-field/form-field';

/** Alta de ficha (con paciente) o edición de una ficha existente. */
@Component({
  selector: 'app-ficha-form',
  standalone: true,
  imports: [ReactiveFormsModule, FormField, FormActions, ErrorAlert],
  templateUrl: './ficha-form.html',
})
export class FichaForm implements OnInit {
  private servicio = inject(FichaService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  pacienteId = input<number>();
  pacienteNombre = input<string>();
  ficha = input<Ficha>();
  guardada = output<Ficha>();
  cancelada = output<void>();

  guardando = signal(false);
  error = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    diagnostico: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    motivo_consulta: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    antecedentes: ['', Validators.maxLength(200)],
    estado: ['activa'],
  });

  ngOnInit(): void {
    const f = this.ficha();
    if (f) this.form.patchValue({ diagnostico: f.diagnostico, motivo_consulta: f.motivo_consulta, antecedentes: f.antecedentes === 'None' ? '' : f.antecedentes, estado: f.estado });
  }

  invalido(campo: 'diagnostico' | 'motivo_consulta' | 'antecedentes'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const base = { diagnostico: v.diagnostico.trim(), motivo_consulta: v.motivo_consulta.trim(), antecedentes: v.antecedentes.trim() };
    const existente = this.ficha();
    this.guardando.set(true);
    this.error.set(null);
    const peticion = existente
      ? this.servicio.actualizar(existente.id, { ...base, estado: v.estado })
      : this.servicio.crear({ ...base, paciente_id: this.pacienteId() });
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ficha => { this.guardando.set(false); this.guardada.emit(ficha); },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err, 'No se pudo guardar la ficha.')); },
    });
  }
}
