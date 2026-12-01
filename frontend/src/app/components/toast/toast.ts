import { Component, inject } from '@angular/core';
import { NotificacionService } from '../../services/notificaciones';

/** Contenedor global de avisos; se monta una sola vez en App. */
@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    @if (notificaciones.actual(); as n) {
      <div class="toast-container position-fixed bottom-0 end-0 p-3" style="z-index: 1100">
        <div class="toast show align-items-center border-0" [class.text-bg-success]="n.tipo === 'exito'" [class.text-bg-danger]="n.tipo === 'error'"
             [attr.role]="n.tipo === 'error' ? 'alert' : 'status'" aria-live="polite" aria-atomic="true">
          <div class="d-flex">
            <div class="toast-body">{{ n.texto }}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Cerrar aviso" (click)="notificaciones.cerrar()"></button>
          </div>
        </div>
      </div>
    }
  `,
})
export class Toast {
  notificaciones = inject(NotificacionService);
}
