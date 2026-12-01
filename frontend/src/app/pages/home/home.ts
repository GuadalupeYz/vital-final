import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { LoadingState } from '../../components/loading-state/loading-state';
import { StaffGrupo, TipoProfesional } from '../../models/clinica';
import { ProfesionalService } from '../../services/profesionales';
import { etiquetaTipoProfesional } from '../../utils/etiquetas';

const ICONOS: Record<string, string> = {
  traumatologia: 'bi-bandaid',
  deportologia: 'bi-bicycle',
  postural: 'bi-person-standing',
  neurologica: 'bi-lightning-charge',
};

@Component({ selector: 'app-home', standalone: true, imports: [RouterLink, LoadingState, ErrorAlert], templateUrl: './home.html', styleUrl: './home.scss' })
export class HomeComponent implements OnInit {
  private servicio = inject(ProfesionalService);
  grupos = signal<StaffGrupo[]>([]);
  cargando = signal(true);
  error = signal(false);

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.servicio.staffPublico().subscribe({
      next: grupos => { this.grupos.set(grupos); this.cargando.set(false); },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }

  icono(especialidad: string): string {
    const clave = especialidad.normalize('NFD').replace(/[\u{300}-\u{36f}]/gu, '').toLowerCase();
    return ICONOS[clave] ?? 'bi-heart-pulse';
  }

  tipo(tipo: TipoProfesional): string {
    return etiquetaTipoProfesional(tipo);
  }

  iconoTipo(tipo: TipoProfesional): string {
    return tipo === 'entrenador' ? 'bi-lightning-charge' : 'bi-heart-pulse';
  }
}
