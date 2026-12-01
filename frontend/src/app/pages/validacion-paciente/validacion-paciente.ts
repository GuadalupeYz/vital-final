import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FormActions } from '../../components/form-actions/form-actions';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PacienteEstadoBadge } from '../../components/paciente-estado-badge/paciente-estado-badge';
import { PageHeader } from '../../components/page-header/page-header';
import { Paciente } from '../../models/clinica';
import { PacienteService } from '../../services/pacientes';
import { mensajeError } from '../../utils/formato';

@Component({
  selector: 'app-validacion-paciente',
  standalone: true,
  imports: [RouterLink, DatePipe, PageHeader, LoadingState, ErrorAlert, PacienteEstadoBadge, FormActions],
  templateUrl: './validacion-paciente.html',
  styleUrl: './validacion-paciente.scss',
})
export class ValidacionPaciente implements OnInit {
  private servicio = inject(PacienteService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  paciente = signal<Paciente | null>(null);
  cargando = signal(true);
  guardando = signal(false);
  error = signal<string | null>(null);
  exito = signal<string | null>(null);

  ngOnInit(): void { this.cargar(); }

  private id(): number { return Number(this.route.snapshot.paramMap.get('id')); }

  cargar(): void {
    const id = this.id();
    if (!Number.isSafeInteger(id) || id < 1) { this.error.set('El paciente indicado no es válido.'); this.cargando.set(false); return; }
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.obtener(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: p => { this.paciente.set(p); this.cargando.set(false); },
      error: err => {
        this.cargando.set(false);
        this.error.set(err.status === 404 ? 'No se encontró al paciente.' : mensajeError(err, 'No se pudo cargar al paciente.'));
      },
    });
  }

  habilitar(): void {
    const p = this.paciente();
    if (!p || this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    this.servicio.validar(p.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: actualizado => {
        this.guardando.set(false);
        this.paciente.set(actualizado);
        this.exito.set('Cuenta habilitada: el paciente ya puede ver sus planes.');
      },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err, 'No se pudo habilitar la cuenta.')); },
    });
  }
}
