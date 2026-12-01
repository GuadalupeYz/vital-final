import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { EstadoProfesional, Pagina, Profesional, ProfesionalData, StaffGrupo } from '../models/clinica';
import { armarParams } from '../utils/http';

export interface FiltrosProfesionales {
  page?: number;
  per_page?: number;
  estado?: string;
  tipo?: string;
  especialidad?: string;
  q?: string;
}

export type ProfesionalListado = Pagina<'profesionales', Profesional>;

@Injectable({ providedIn: 'root' })
export class ProfesionalService {
  private http = inject(HttpClient);

  listar(filtros: FiltrosProfesionales = {}) {
    const params = armarParams({
      page: filtros.page ?? 1,
      per_page: filtros.per_page ?? 10,
      estado: filtros.estado,
      tipo: filtros.tipo,
      especialidad: filtros.especialidad,
      q: filtros.q,
    });
    return this.http.get<ProfesionalListado>(`${API_URL}/profesionales`, { params });
  }

  obtener(id: number) {
    return this.http.get<Profesional>(`${API_URL}/profesional/${id}`);
  }

  crear(data: ProfesionalData) {
    return this.http.post<Profesional>(`${API_URL}/profesionales`, data);
  }

  actualizar(id: number, data: Partial<ProfesionalData>) {
    return this.http.put<Profesional>(`${API_URL}/profesional/${id}`, data);
  }

  cambiarEstado(id: number, estado: EstadoProfesional) {
    return this.http.put<Profesional>(`${API_URL}/profesional/${id}`, { estado });
  }

  /** Profesionales activos agrupados por especialidad (sin autenticación). */
  staffPublico() {
    return this.http.get<StaffGrupo[]>(`${API_URL}/public/staff`);
  }
}
