import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Plan } from '../../models/clinica';
import { PlanService } from '../../services/planes';
import { mensajeError } from '../../utils/formato';
import { ConfirmBanner } from '../confirm-banner/confirm-banner';
import { EjercicioImagen } from '../ejercicio-imagen/ejercicio-imagen';
import { NotasPlan } from '../notas-plan/notas-plan';
import { PlanForm, PlanGuardado } from '../plan-form/plan-form';
import { StatusBadge } from '../status-badge/status-badge';

/** Tarjeta de un plan con ejercicios y notas. Con editable=true permite gestionarlo. */
@Component({
  selector: 'app-plan-card',
  standalone: true,
  imports: [NotasPlan, PlanForm, StatusBadge, EjercicioImagen, ConfirmBanner],
  templateUrl: './plan-card.html',
})
export class PlanCard {
  private servicio = inject(PlanService);
  private destroyRef = inject(DestroyRef);

  plan = input.required<Plan>();
  editable = input(false);
  destacado = input(false);
  mostrarPaciente = input(false);
  cambiado = output<string | void>();

  editando = signal(false);
  confirmandoEliminar = signal(false);
  ocupado = signal(false);
  mensaje = signal<{ tipo: 'success' | 'danger' | 'warning'; texto: string } | null>(null);

  enviarEmail(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.mensaje.set(null);
    this.servicio.enviarEmail(this.plan().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.ocupado.set(false); this.mensaje.set({ tipo: 'success', texto: 'Plan enviado por email al paciente.' }); },
      error: err => {
        this.ocupado.set(false);
        const motivo = err.error?.motivo;
        let texto = mensajeError(err, 'No se pudo enviar el email.');
        if (err.status === 409) {
          texto = motivo === 'suspendido'
            ? 'No se envió el email: el acceso del paciente está suspendido.'
            : motivo === 'pendiente_validacion'
              ? 'No se envió el email: el paciente todavía no está validado.'
              : texto;
        } else if (err.status === 502) {
          texto = 'No se pudo enviar el email: falló el servidor de correo. Intentá más tarde.';
        }
        this.mensaje.set({ tipo: err.status === 409 ? 'warning' : 'danger', texto });
      },
    });
  }

  tras(res: PlanGuardado): void {
    this.editando.set(false);
    this.cambiado.emit(res.mensaje);
  }

  eliminar(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.servicio.eliminar(this.plan().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.ocupado.set(false); this.confirmandoEliminar.set(false); this.cambiado.emit('Plan eliminado.'); },
      error: err => {
        this.ocupado.set(false);
        this.confirmandoEliminar.set(false);
        this.mensaje.set({ tipo: 'danger', texto: mensajeError(err, 'No se pudo eliminar el plan.') });
      },
    });
  }
}
