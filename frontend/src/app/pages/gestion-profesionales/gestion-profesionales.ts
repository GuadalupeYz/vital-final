import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { Paginador } from '../../components/paginador/paginador';
import { StatusBadge } from '../../components/status-badge/status-badge';
import { TableCard } from '../../components/table-card/table-card';
import { EstadoProfesional, Profesional } from '../../models/clinica';
import { NotificacionService } from '../../services/notificaciones';
import { ProfesionalService } from '../../services/profesionales';
import { TipoProfesionalPipe } from '../../utils/etiquetas';
import { mensajeError } from '../../utils/formato';

@Component({
  selector: 'app-gestion-profesionales',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageHeader, Paginador, StatusBadge, TipoProfesionalPipe, FilterBar, ErrorAlert, LoadingState, TableCard],
  templateUrl: './gestion-profesionales.html',
  styleUrl: './gestion-profesionales.scss',
})
export class GestionProfesionales implements OnInit {
  private servicio = inject(ProfesionalService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private notificaciones = inject(NotificacionService);
  private solicitud?: Subscription;

  profesionales = signal<Profesional[]>([]);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  cargando = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);

  filtros = this.fb.nonNullable.group({ q: [''], tipo: [''], estado: [''], especialidad: [''] });
  private aplicados = this.filtros.getRawValue();

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.solicitud?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.solicitud = this.servicio.listar({ page: this.page(), per_page: 10, ...this.aplicados })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          if (res.pages > 0 && res.page > res.pages) { this.page.set(res.pages); this.cargar(); return; }
          this.profesionales.set(res.profesionales);
          this.page.set(res.page);
          this.pages.set(res.pages);
          this.total.set(res.total);
          this.cargando.set(false);
        },
        error: err => {
          this.profesionales.set([]);
          this.cargando.set(false);
          this.error.set(mensajeError(err, 'No se pudieron cargar los profesionales. Intentá nuevamente.'));
        },
      });
  }

  filtrar(): void {
    this.aplicados = this.filtros.getRawValue();
    this.page.set(1);
    this.cargar();
  }

  limpiar(): void {
    this.filtros.reset({ q: '', tipo: '', estado: '', especialidad: '' });
    this.filtrar();
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }

  cambiarEstado(p: Profesional, estado: EstadoProfesional): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    this.servicio.cambiarEstado(p.id, estado).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificaciones.exito(estado === 'suspendido' ? `Se suspendió a ${p.usuario.nombre}.` : `Se reactivó a ${p.usuario.nombre}.`);
        this.cargar();
      },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err, 'No se pudo actualizar el estado del profesional.')); },
    });
  }
}
