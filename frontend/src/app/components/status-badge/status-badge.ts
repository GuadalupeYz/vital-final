import { Component, computed, input } from '@angular/core';

export type BadgeVariante =
  | 'activo'
  | 'habilitado'
  | 'confirmado'
  | 'pendiente'
  | 'suspendido'
  | 'inactivo'
  | 'mejora'
  | 'estable'
  | 'empeora'
  | 'plan-activo'
  | 'plan-finalizado';

const ETIQUETAS: Record<BadgeVariante, string> = {
  activo: 'Activo',
  habilitado: 'Habilitado',
  confirmado: 'Confirmado',
  pendiente: 'Pendiente',
  suspendido: 'Suspendido',
  inactivo: 'Inactivo',
  mejora: 'Mejora',
  estable: 'Estable',
  empeora: 'Empeora',
  'plan-activo': 'PLAN ACTIVO',
  'plan-finalizado': 'PLAN FINALIZADO',
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `<span [class]="clases()">{{ etiqueta() }}</span>`,
})
export class StatusBadge {
  variante = input.required<BadgeVariante>();
  texto = input<string>();

  clases = computed(() => `badge rounded-pill badge-${this.variante()}`);
  etiqueta = computed(() => this.texto() ?? ETIQUETAS[this.variante()]);
}
