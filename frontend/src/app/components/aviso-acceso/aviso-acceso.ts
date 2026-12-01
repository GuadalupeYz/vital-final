import { Component, computed, input } from '@angular/core';
import { Bloqueo } from '../../models/clinica';
import { mensajeBloqueo } from '../../utils/formato';

/** Aviso para pacientes sin acceso (cuenta pendiente de validación o suspendida). */
@Component({
  selector: 'app-aviso-acceso',
  standalone: true,
  template: `
    @if (mensaje()) {
      <div class="alert alert-warning d-flex gap-3 align-items-start" role="alert">
        <i class="bi bi-shield-exclamation fs-4"></i>
        <div>
          <p class="fw-bold mb-1">{{ motivo() === 'suspendido' ? 'Acceso suspendido' : 'Cuenta en espera de validación' }}</p>
          <p class="mb-0">{{ mensaje() }}</p>
        </div>
      </div>
    }
  `,
})
export class AvisoAcceso {
  motivo = input<Bloqueo | string | null | undefined>(null);
  motivoSuspension = input<string | null | undefined>(null);
  mensaje = computed(() => mensajeBloqueo(this.motivo(), this.motivoSuspension()));
}
