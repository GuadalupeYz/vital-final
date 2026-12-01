import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ErrorAlert } from '../error-alert/error-alert';
import { LoadingState } from '../loading-state/loading-state';
import { Paginador } from '../paginador/paginador';
import { Turno } from '../../models/clinica';
import { TurnoService } from '../../services/turnos';

@Component({ selector: 'app-turnos-datos', standalone: true, imports: [Paginador, LoadingState, ErrorAlert], templateUrl: './turnos-datos.html' })
export class TurnosDatos implements OnInit {
  private service = inject(TurnoService);
  private destroyRef = inject(DestroyRef);
  items = signal<Turno[]>([]);
  cargando = signal(false);
  error = signal(false);
  page = signal(1);
  pages = signal(0);
  total = signal(0);
  ngOnInit(): void { this.cargar(); }
  cargar(page = this.page()): void {
    if (this.cargando()) return;
    this.cargando.set(true); this.error.set(false);
    this.service.consultar(page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.items.set(res.turnos); this.pages.set(res.pages); this.page.set(res.page); this.total.set(res.total);
        this.cargando.set(false);
      },
      error: () => { this.items.set([]); this.error.set(true); this.cargando.set(false); },
    });
  }
}
