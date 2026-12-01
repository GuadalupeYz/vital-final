import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Ficha, Paciente, Profesional } from '../../models/clinica';
import { AuthService } from '../../services/auth';
import { FichaService } from '../../services/fichas';
import { PacienteService } from '../../services/pacientes';
import { ProfesionalService } from '../../services/profesionales';
import { EstadoFichaPipe } from '../../utils/etiquetas';
import { mensajeError } from '../../utils/formato';
import { traerTodas } from '../../utils/http';
import { ConfirmBanner } from '../confirm-banner/confirm-banner';
import { ErrorAlert } from '../error-alert/error-alert';
import { FilterBar } from '../filter-bar/filter-bar';
import { LoadingState } from '../loading-state/loading-state';
import { Paginador } from '../paginador/paginador';
import { StatusBadge } from '../status-badge/status-badge';
import { TableCard } from '../table-card/table-card';

/** Listado de fichas de tratamiento con filtros por profesional, paciente y estado. */
@Component({
  selector: 'app-fichas-datos',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Paginador, StatusBadge, EstadoFichaPipe, FilterBar, ErrorAlert, ConfirmBanner, LoadingState, TableCard],
  templateUrl: './fichas-datos.html',
})
export class FichasDatos implements OnInit {
  private servicio = inject(FichaService);
  private pacientesService = inject(PacienteService);
  private profesionalesService = inject(ProfesionalService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute, { optional: true });
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private solicitud?: Subscription;

  esAdmin = this.auth.getRol() === 'admin';
  fichas = signal<Ficha[]>([]);
  pacientes = signal<Paciente[]>([]);
  profesionales = signal<Profesional[]>([]);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  cargando = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);
  exito = signal<string | null>(null);
  pendienteEliminar = signal<Ficha | null>(null);

  filtros = this.fb.nonNullable.group({ profesional_id: [''], paciente_id: [''], estado: [''] });
  private aplicados = this.filtros.getRawValue();

  ngOnInit(): void {
    const paciente = this.route?.snapshot.queryParamMap.get('paciente_id');
    if (paciente) { this.filtros.patchValue({ paciente_id: paciente }); this.aplicados = this.filtros.getRawValue(); }
    this.cargarOpciones();
    this.cargar();
  }

  /** Lleva a los selectores todos los pacientes (y profesionales, si es admin), no solo la primera página. */
  private cargarOpciones(): void {
    traerTodas((page, per_page) => this.pacientesService.listar({ page, per_page }), 'pacientes')
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: items => this.pacientes.set(items), error: () => undefined });
    if (this.esAdmin) {
      traerTodas((page, per_page) => this.profesionalesService.listar({ page, per_page }), 'profesionales')
        .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: items => this.profesionales.set(items), error: () => undefined });
    }
  }

  cargar(): void {
    this.solicitud?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.solicitud = this.servicio.listar({ page: this.page(), per_page: 10, ...this.aplicados })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          if (res.pages > 0 && res.page > res.pages) { this.page.set(res.pages); this.cargar(); return; }
          this.fichas.set(res.fichas);
          this.page.set(res.page);
          this.pages.set(res.pages);
          this.total.set(res.total);
          this.cargando.set(false);
        },
        error: err => {
          this.fichas.set([]);
          this.cargando.set(false);
          this.error.set(mensajeError(err, 'No se pudieron cargar las fichas.'));
        },
      });
  }

  filtrar(): void {
    this.aplicados = this.filtros.getRawValue();
    this.page.set(1);
    this.cargar();
  }

  limpiar(): void {
    this.filtros.reset({ profesional_id: '', paciente_id: '', estado: '' });
    this.filtrar();
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }

  confirmarEliminar(): void {
    const ficha = this.pendienteEliminar();
    if (!ficha || this.guardando()) return;
    this.guardando.set(true);
    this.servicio.eliminar(ficha.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.pendienteEliminar.set(null);
        this.exito.set('Ficha eliminada.');
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.pendienteEliminar.set(null);
        this.error.set(mensajeError(err, 'No se pudo eliminar la ficha.'));
      },
    });
  }
}
