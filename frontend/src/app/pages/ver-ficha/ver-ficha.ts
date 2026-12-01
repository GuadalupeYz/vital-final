import { DatePipe } from '@angular/common';
import { Component, OnInit, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FichaForm } from '../../components/ficha-form/ficha-form';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { PlanCard } from '../../components/plan-card/plan-card';
import { PlanForm, PlanGuardado } from '../../components/plan-form/plan-form';
import { StatusBadge } from '../../components/status-badge/status-badge';
import { Ficha, Plan } from '../../models/clinica';
import { FichaService } from '../../services/fichas';
import { PlanService } from '../../services/planes';
import { EstadoFichaPipe } from '../../utils/etiquetas';
import { mensajeError } from '../../utils/formato';
import { traerTodas } from '../../utils/http';

@Component({
  selector: 'app-ver-ficha',
  standalone: true,
  imports: [RouterLink, DatePipe, ErrorAlert, LoadingState, PageHeader, FichaForm, PlanCard, PlanForm, StatusBadge, EstadoFichaPipe],
  templateUrl: './ver-ficha.html',
  styleUrl: './ver-ficha.scss',
})
export class VerFicha implements OnInit {
  private route = inject(ActivatedRoute, { optional: true });
  private fichas = inject(FichaService);
  private planesService = inject(PlanService);
  private destroy = inject(DestroyRef);

  ficha = signal<Ficha | null>(null);
  planes = signal<Plan[]>([]);
  error = signal<string | null>(null);
  errorPlanes = signal<string | null>(null);
  cargando = signal(false);
  cargandoPlanes = signal(false);
  editandoFicha = signal(false);
  creandoPlan = signal(false);
  mensaje = signal<string | null>(null);

  ngOnInit(): void { this.cargar(); }

  private id(): number { return Number(this.route?.snapshot.paramMap.get('id')); }

  cargar(): void {
    const id = this.id();
    if (!Number.isSafeInteger(id) || id < 1) { this.error.set('Seleccioná una ficha válida del listado.'); return; }
    this.error.set(null);
    this.cargando.set(true);
    this.fichas.detalle(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: f => { this.ficha.set(f); this.cargando.set(false); this.cargarPlanes(); },
      error: err => {
        this.cargando.set(false);
        this.error.set(err.status === 404 ? 'No se encontró la ficha.' : err.status === 403 ? 'No tenés permiso para ver esta ficha.' : mensajeError(err, 'No se pudo consultar la ficha.'));
      },
    });
  }

  cargarPlanes(): void {
    this.cargandoPlanes.set(true);
    this.errorPlanes.set(null);
    traerTodas((page, per_page) => this.planesService.listar({ ficha_id: this.id(), page, per_page }), 'planes').pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: planes => { this.planes.set(planes); this.cargandoPlanes.set(false); },
      error: err => { this.cargandoPlanes.set(false); this.errorPlanes.set(mensajeError(err, 'No se pudieron cargar los planes.')); },
    });
  }

  fichaGuardada(f: Ficha): void {
    this.ficha.set(f);
    this.editandoFicha.set(false);
    this.mensaje.set('Ficha actualizada.');
  }

  planCreado(res: PlanGuardado): void {
    this.creandoPlan.set(false);
    this.mensaje.set(res.mensaje);
    this.cargarPlanes();
  }

  planCambiado(texto: string | void): void {
    if (texto) this.mensaje.set(texto);
    this.cargarPlanes();
  }
}
