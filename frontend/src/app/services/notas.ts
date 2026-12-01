import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { Nota, NotaData, Pagina } from '../models/clinica';
import { armarParams } from '../utils/http';

@Injectable({ providedIn: 'root' })
export class NotaService {
  private http = inject(HttpClient);

  listarPorPlan(planId: number, page = 1, perPage = 50) {
    const params = armarParams({ plan_id: planId, page, per_page: perPage });
    return this.http.get<Pagina<'notas', Nota>>(`${API_URL}/notas`, { params });
  }

  crear(data: NotaData) {
    return this.http.post<Nota>(`${API_URL}/notas`, data);
  }

  actualizar(id: number, data: Partial<NotaData>) {
    return this.http.put<Nota>(`${API_URL}/nota/${id}`, data);
  }

  eliminar(id: number) {
    return this.http.delete<{ message: string }>(`${API_URL}/nota/${id}`);
  }
}
