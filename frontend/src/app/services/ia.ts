import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { ResultadoIA } from '../models/clinica';
import { armarParams } from '../utils/http';

@Injectable({ providedIn: 'root' })
export class IaService {
  private http = inject(HttpClient);

  especialidadDemandada() {
    return this.http.get<ResultadoIA>(`${API_URL}/ia/especialidad-demandada`);
  }

  pacientesEstancados(dias: number) {
    return this.http.get<ResultadoIA>(`${API_URL}/ia/pacientes-estancados`, { params: armarParams({ dias }) });
  }

  informeProfesionales(mes: string) {
    return this.http.get<ResultadoIA>(`${API_URL}/ia/informe-profesionales`, { params: armarParams({ mes }) });
  }
}
