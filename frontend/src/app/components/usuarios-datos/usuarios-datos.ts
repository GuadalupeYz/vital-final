import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PerfilService } from '../../services/usuarios';
import { Perfil } from '../../models/clinica';
import { AuthService } from '../../services/auth';
import { ErrorAlert } from '../error-alert/error-alert';
import { LoadingState } from '../loading-state/loading-state';
import { PacienteEstadoBadge } from '../paciente-estado-badge/paciente-estado-badge';

@Component({selector:'app-usuarios-datos', standalone:true, imports:[LoadingState, ErrorAlert, PacienteEstadoBadge], templateUrl:'./usuarios-datos.html'})
export class MiPerfilDatos implements OnInit {
  private service = inject(PerfilService);
  auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);
  items = signal<Perfil[]>([]);
  cargando = signal(false);
  error = signal(false);
  page = signal(1);
  pages = signal(0);
  ngOnInit(): void { this.cargar(); }
  cargar(page = this.page()): void {
    if(this.cargando()) return;
    this.cargando.set(true); this.error.set(false); this.items.set([]);
    this.service.consultar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.items.set([res]); this.pages.set(1); this.page.set(1);
        this.cargando.set(false);
      },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }
}
