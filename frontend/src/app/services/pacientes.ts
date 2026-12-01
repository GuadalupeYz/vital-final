import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { EstadoAcceso, Paciente, Pagina } from '../models/clinica';
import { armarParams } from '../utils/http';

export interface FiltrosPacientes {
  page?: number;
  per_page?: number;
  estado_validacion?: string;
  estado_acceso?: string;
  q?: string;
  mios?: boolean;
}

export type PacienteListado = Pagina<'pacientes', Paciente>;

@Injectable({ providedIn: 'root' })
export class PacienteService {
  private http = inject(HttpClient);

  listar(filtros: FiltrosPacientes = {}) {
    const params = armarParams({
      page: filtros.page ?? 1,
      per_page: filtros.per_page ?? 10,
      estado_validacion: filtros.estado_validacion,
      estado_acceso: filtros.estado_acceso,
      q: filtros.q,
      mios: filtros.mios ? 1 : null,
    });
    return this.http.get<PacienteListado>(`${API_URL}/pacientes`, { params });
  }

  obtener(id: number) {
    return this.http.get<Paciente>(`${API_URL}/paciente/${id}`);
  }

  validar(id: number) {
    return this.http.put<Paciente>(`${API_URL}/paciente/${id}/validacion`, {});
  }

  cambiarAcceso(id: number, estado_acceso: EstadoAcceso, motivo_suspension?: string) {
    const body: Record<string, string> = { estado_acceso };
    if (estado_acceso === 'suspendido' && motivo_suspension) body['motivo_suspension'] = motivo_suspension;
    return this.http.put<Paciente>(`${API_URL}/paciente/${id}/acceso`, body);
  }
}
