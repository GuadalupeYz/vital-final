import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './auth';
import { map, Observable } from 'rxjs';
import { Ejercicio, EjercicioData, EjerciciosListado } from '../models/ejercicio';
import { traerTodas } from '../utils/http';

@Injectable({ providedIn: 'root' })
export class EjerciciosService {
  private http = inject(HttpClient);

  listar(page = 1, nombre = '', descripcion = '') {
    let params = new HttpParams().set('page', page).set('per_page', 10);
    if (nombre.trim()) params = params.set('nombre', nombre.trim());
    if (descripcion.trim()) params = params.set('descripcion', descripcion.trim());
    return this.http.get<EjerciciosListado>(`${API_URL}/ejercicios`, { params });
  }

  /** Catálogo completo (todas las páginas) para armar planes. */
  todos(): Observable<EjerciciosListado> {
    return traerTodas<'ejercicios', Ejercicio>(
      (page, perPage) => this.http.get<EjerciciosListado>(`${API_URL}/ejercicios`, { params: new HttpParams().set('page', page).set('per_page', perPage) }),
      'ejercicios',
    ).pipe(map(ejercicios => ({ ejercicios, total: ejercicios.length, page: 1, pages: 1, per_page: ejercicios.length })));
  }

  crear(data: EjercicioData) {
    return this.http.post<Ejercicio>(`${API_URL}/ejercicios`, data);
  }

  actualizar(id: number, data: EjercicioData) {
    return this.http.put<Ejercicio>(`${API_URL}/ejercicio/${id}`, data);
  }

  eliminar(id: number) {
    return this.http.delete<{ message: string }>(`${API_URL}/ejercicio/${id}`);
  }
}
