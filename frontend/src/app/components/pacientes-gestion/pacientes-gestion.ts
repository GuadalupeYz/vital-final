import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Ficha, Paciente } from '../../models/clinica';
import { PacienteService } from '../../services/pacientes';
import { mensajeError } from '../../utils/formato';
import { ErrorAlert } from '../error-alert/error-alert';
import { FichaForm } from '../ficha-form/ficha-form';
import { FilterBar } from '../filter-bar/filter-bar';
import { FormActions } from '../form-actions/form-actions';
import { LoadingState } from '../loading-state/loading-state';
import { PacienteEstadoBadge } from '../paciente-estado-badge/paciente-estado-badge';
import { Paginador } from '../paginador/paginador';
import { TableCard } from '../table-card/table-card';

/** Listado de pacientes con filtros y acciones. Lo usan administración y profesionales. */
@Component({
  selector: 'app-pacientes-gestion',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Paginador, FichaForm, FilterBar, ErrorAlert, FormActions, LoadingState, TableCard, PacienteEstadoBadge],
  templateUrl: './pacientes-gestion.html',
})
export class PacientesGestion implements OnInit {
  private servicio = inject(PacienteService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private solicitud?: Subscription;

  modo = input<'admin' | 'profesional'>('admin');

  pacientes = signal<Paciente[]>([]);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  cargando = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);
  exito = signal<string | null>(null);
  suspendiendo = signal<Paciente | null>(null);
  creandoFicha = signal<Paciente | null>(null);
  errorSuspension = signal<string | null>(null);

  filtros = this.fb.nonNullable.group({ q: [''], estado_validacion: [''], estado_acceso: [''], mios: [false] });
  private aplicados = this.filtros.getRawValue();

  suspension = this.fb.nonNullable.group({ motivo: ['sesiones_impagas'], otro: [''] });

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.solicitud?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    const f = this.aplicados;
    this.solicitud = this.servicio.listar({
      page: this.page(), per_page: 10,
      estado_validacion: f.estado_validacion, estado_acceso: f.estado_acceso, q: f.q, mios: f.mios,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        if (res.pages > 0 && res.page > res.pages) { this.page.set(res.pages); this.cargar(); return; }
        this.pacientes.set(res.pacientes);
        this.page.set(res.page);
        this.pages.set(res.pages);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: err => {
        this.pacientes.set([]);
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudieron cargar los pacientes. Intentá nuevamente.'));
      },
    });
  }

  filtrar(): void {
    this.aplicados = this.filtros.getRawValue();
    this.page.set(1);
    this.cargar();
  }

  limpiar(): void {
    this.filtros.reset({ q: '', estado_validacion: '', estado_acceso: '', mios: false });
    this.filtrar();
  }

  cambiarPagina(page: number): void {
    this.page.set(page);
    this.cargar();
  }

  validar(p: Paciente): void {
    this.ejecutar(this.servicio.validar(p.id), `${p.nombre} fue validado/a. Ya puede acceder a sus planes.`);
  }

  abrirSuspension(p: Paciente): void {
    this.errorSuspension.set(null);
    this.creandoFicha.set(null);
    this.suspension.reset({ motivo: 'sesiones_impagas', otro: '' });
    this.suspendiendo.set(p);
  }

  confirmarSuspension(): void {
    const p = this.suspendiendo();
    if (!p) return;
    const { motivo, otro } = this.suspension.getRawValue();
    const texto = motivo === 'otro' ? otro.trim() : motivo;
    if (!texto) { this.errorSuspension.set('Indicá el motivo de la suspensión.'); return; }
    if (texto.length > 100) { this.errorSuspension.set('El motivo admite hasta 100 caracteres.'); return; }
    this.ejecutar(this.servicio.cambiarAcceso(p.id, 'suspendido', texto), `Se suspendió el acceso de ${p.nombre}.`, true);
  }

  reactivar(p: Paciente): void {
    this.ejecutar(this.servicio.cambiarAcceso(p.id, 'activo'), `Se reactivó el acceso de ${p.nombre}.`);
  }

  abrirFicha(p: Paciente): void {
    this.suspendiendo.set(null);
    this.creandoFicha.set(p);
  }

  fichaCreada(ficha: Ficha): void {
    this.creandoFicha.set(null);
    this.router.navigate(['/ver-ficha', ficha.id]);
  }

  private ejecutar(peticion: ReturnType<PacienteService['validar']>, exito: string, desdePanel = false): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(null);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.suspendiendo.set(null);
        this.exito.set(exito);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        const msg = mensajeError(err, 'No se pudo actualizar al paciente.');
        if (desdePanel) this.errorSuspension.set(msg); else this.error.set(msg);
      },
    });
  }
}
