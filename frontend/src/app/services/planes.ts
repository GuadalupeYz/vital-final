import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { EjercicioPlanData, Pagina, Plan, PlanData } from '../models/clinica';
import { armarParams } from '../utils/http';

export interface FiltrosPlanes {
  page?: number;
  per_page?: number;
  ficha_id?: number | string;
  paciente_id?: number | string;
  activo?: boolean | null;
}

@Injectable({ providedIn: 'root' })
export class PlanService {
  private http = inject(HttpClient);

  listar(filtros: FiltrosPlanes = {}) {
    const params = armarParams({
      page: filtros.page ?? 1,
      per_page: filtros.per_page ?? 20,
      ficha_id: filtros.ficha_id,
      paciente_id: filtros.paciente_id,
      activo: filtros.activo === null || filtros.activo === undefined ? null : String(filtros.activo),
    });
    return this.http.get<Pagina<'planes', Plan>>(`${API_URL}/planes`, { params });
  }

  detalle(id: number) {
    return this.http.get<Plan>(`${API_URL}/plan/${id}`);
  }

  crear(data: PlanData & { ejercicios?: EjercicioPlanData[]; enviar_email?: boolean }) {
    return this.http.post<Plan>(`${API_URL}/planes`, data);
  }

  actualizar(id: number, data: Partial<PlanData>) {
    return this.http.put<Plan>(`${API_URL}/plan/${id}`, data);
  }

  eliminar(id: number) {
    return this.http.delete<{ message: string }>(`${API_URL}/plan/${id}`);
  }

  enviarEmail(id: number) {
    return this.http.post<{ message: string; enviado: boolean }>(`${API_URL}/plan/${id}/enviar-email`, {});
  }

  agregarEjercicio(planId: number, data: EjercicioPlanData) {
    return this.http.post(`${API_URL}/planes_ejercicio`, { plan_id: planId, ...data });
  }

  actualizarEjercicio(id: number, data: Partial<EjercicioPlanData>) {
    return this.http.put(`${API_URL}/plan_ejercicio/${id}`, data);
  }

  quitarEjercicio(id: number) {
    return this.http.delete(`${API_URL}/plan_ejercicio/${id}`);
  }
}
