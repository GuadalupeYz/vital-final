import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { Pagina, Turno } from '../models/clinica';
import { armarParams } from '../utils/http';

@Injectable({ providedIn: 'root' })
export class TurnoService {
  private http = inject(HttpClient);

  consultar(page = 1, perPage = 10) {
    return this.http.get<Pagina<'turnos', Turno>>(`${API_URL}/turnos`, { params: armarParams({ page, per_page: perPage }) });
  }

  /** El backend guarda solo la fecha del turno (DD-MM-YYYY). */
  crear(paciente_id: number, fechaDDMMYYYY: string) {
    return this.http.post<Turno>(`${API_URL}/turnos`, { paciente_id, fecha: fechaDDMMYYYY });
  }
}
