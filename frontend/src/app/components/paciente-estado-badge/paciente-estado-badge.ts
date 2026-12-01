import { Component, computed, input } from '@angular/core';
import { EstadoAcceso, EstadoValidacion } from '../../models/clinica';
import { motivoLabel } from '../../utils/formato';
import { BadgeVariante, StatusBadge } from '../status-badge/status-badge';

@Component({
  selector: 'app-paciente-estado-badge',
  standalone: true,
  imports: [StatusBadge],
  template: `
    <span>
      <app-status-badge [variante]="variante()" [texto]="texto()" />
      @if (motivoTexto(); as motivo) {
        <span class="d-block small text-secondary">{{ prefijoMotivo() }}{{ motivo }}</span>
      }
    </span>
  `,
})
export class PacienteEstadoBadge {
  tipo = input<'validacion' | 'acceso' | 'cuenta'>('cuenta');
  estadoValidacion = input<EstadoValidacion | string | null | undefined>(null);
  estadoAcceso = input<EstadoAcceso | string | null | undefined>(null);
  motivoSuspension = input<string | null | undefined>(null);
  textoPendiente = input('En espera');
  prefijoMotivo = input('');

  variante = computed<BadgeVariante>(() => {
    if (this.tipo() === 'validacion') {
      return this.estadoValidacion() === 'validado' ? 'habilitado' : 'pendiente';
    }
    if (this.tipo() === 'acceso') {
      return this.estadoAcceso() === 'suspendido' ? 'suspendido' : 'activo';
    }
    if (this.estadoValidacion() !== 'validado') return 'pendiente';
    if (this.estadoAcceso() === 'suspendido') return 'suspendido';
    return 'habilitado';
  });

  texto = computed<string | undefined>(() => {
    if (this.tipo() === 'validacion') {
      return this.estadoValidacion() === 'validado' ? 'Validado' : this.textoPendiente();
    }
    if (this.tipo() === 'acceso') {
      return undefined;
    }
    if (this.estadoValidacion() !== 'validado') return 'En espera de validación';
    if (this.estadoAcceso() === 'suspendido') return 'Acceso suspendido';
    return 'Validada y activa';
  });

  motivoTexto = computed<string | null>(() => {
    if (this.tipo() === 'acceso' && this.estadoAcceso() === 'suspendido' && this.motivoSuspension()) {
      return motivoLabel(this.motivoSuspension());
    }
    return null;
  });
}
