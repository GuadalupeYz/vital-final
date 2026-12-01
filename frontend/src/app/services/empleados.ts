import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { Empleado, EmpleadoData, Pagina } from '../models/clinica';
import { armarParams } from '../utils/http';

export type EmpleadoListado = Pagina<'empleados', Empleado>;

/** Personal de recepción (solo admin). */
@Injectable({ providedIn: 'root' })
export class EmpleadoService {
  private http = inject(HttpClient);

  listar(page = 1, q = '') {
    return this.http.get<EmpleadoListado>(`${API_URL}/empleados`, { params: armarParams({ page, per_page: 10, q }) });
  }

  crear(data: EmpleadoData) {
    return this.http.post<Empleado>(`${API_URL}/empleados`, data);
  }

  eliminar(id: number) {
    return this.http.delete<{ message: string }>(`${API_URL}/empleado/${id}`);
  }
}
