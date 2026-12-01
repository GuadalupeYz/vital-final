import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { Paginador } from '../../components/paginador/paginador';
import { StatusBadge } from '../../components/status-badge/status-badge';
import { TableCard } from '../../components/table-card/table-card';
import { Plan } from '../../models/clinica';
import { AuthService } from '../../services/auth';
import { PlanService } from '../../services/planes';
import { mensajeError } from '../../utils/formato';

@Component({
  selector: 'app-listado-tratamientos',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageHeader, Paginador, StatusBadge, FilterBar, ErrorAlert, LoadingState, TableCard],
  templateUrl: './listado-tratamientos.html',
  styleUrl: './listado-tratamientos.scss',
})
export class ListadoTratamientos implements OnInit {
  private servicio = inject(PlanService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  esAdmin = inject(AuthService).getRol() === 'admin';

  planes = signal<Plan[]>([]);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  cargando = signal(false);
  error = signal<string | null>(null);

  filtros = this.fb.nonNullable.group({ activo: [''] });
  private aplicado = '';

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    const activo = this.aplicado === '' ? null : this.aplicado === 'true';
    this.servicio.listar({ page: this.page(), per_page: 10, activo }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        if (res.pages > 0 && res.page > res.pages) { this.page.set(res.pages); this.cargar(); return; }
        this.planes.set(res.planes);
        this.page.set(res.page);
        this.pages.set(res.pages);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: err => { this.planes.set([]); this.cargando.set(false); this.error.set(mensajeError(err, 'No se pudieron cargar los tratamientos.')); },
    });
  }

  filtrar(): void {
    this.aplicado = this.filtros.getRawValue().activo;
    this.page.set(1);
    this.cargar();
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }
}
