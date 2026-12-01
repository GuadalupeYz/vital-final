import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AvisoAcceso } from '../../components/aviso-acceso/aviso-acceso';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { Paginador } from '../../components/paginador/paginador';
import { PlanCard } from '../../components/plan-card/plan-card';
import { Plan } from '../../models/clinica';
import { PlanService } from '../../services/planes';
import { mensajeError } from '../../utils/formato';

@Component({
  selector: 'app-mis-planes',
  standalone: true,
  imports: [AvisoAcceso, ErrorAlert, LoadingState, PageHeader, Paginador, PlanCard],
  templateUrl: './mis-planes.html',
  styleUrl: './mis-planes.scss',
})
export class MisPlanes implements OnInit {
  private servicio = inject(PlanService);
  private destroyRef = inject(DestroyRef);

  planes = signal<Plan[]>([]);
  cargando = signal(false);
  error = signal<string | null>(null);
  bloqueo = signal<{ motivo: string; motivo_suspension: string | null } | null>(null);
  page = signal(1);
  pages = signal(0);
  total = signal(0);

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.bloqueo.set(null);
    this.servicio.listar({ page: this.page(), per_page: 5 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        // El backend ya los devuelve del más reciente al más antiguo
        this.planes.set(res.planes);
        this.page.set(res.page);
        this.pages.set(res.pages);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: err => {
        this.planes.set([]);
        this.cargando.set(false);
        if (err.status === 403 && err.error?.motivo) {
          this.bloqueo.set({ motivo: err.error.motivo, motivo_suspension: err.error.motivo_suspension ?? null });
        } else {
          this.error.set(mensajeError(err, 'No se pudieron cargar tus planes.'));
        }
      },
    });
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }
}
