import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { Ficha, FichaData, Pagina } from '../models/clinica';
import { armarParams } from '../utils/http';

export interface FiltrosFichas {
  page?: number;
  per_page?: number;
  profesional_id?: number | string;
  paciente_id?: number | string;
  estado?: string;
}

@Injectable({ providedIn: 'root' })
export class FichaService {
  private http = inject(HttpClient);

  listar(filtros: FiltrosFichas = {}) {
    const params = armarParams({
      page: filtros.page ?? 1,
      per_page: filtros.per_page ?? 10,
      profesional_id: filtros.profesional_id,
      paciente_id: filtros.paciente_id,
      estado: filtros.estado,
    });
    return this.http.get<Pagina<'fichas', Ficha>>(`${API_URL}/fichas`, { params });
  }

  detalle(id: number) {
    return this.http.get<Ficha>(`${API_URL}/ficha/${id}`);
  }

  crear(data: FichaData & { profesional_id?: number }) {
    return this.http.post<Ficha>(`${API_URL}/fichas`, data);
  }

  actualizar(id: number, data: Partial<FichaData> & { profesional_id?: number }) {
    return this.http.put<Ficha>(`${API_URL}/ficha/${id}`, data);
  }

  eliminar(id: number) {
    return this.http.delete<{ message: string }>(`${API_URL}/ficha/${id}`);
  }
}
