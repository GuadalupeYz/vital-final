import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL, AuthService } from './auth';
import { Perfil } from '../models/clinica';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  consultar() {
    return this.http.get<Perfil>(`${API_URL}/usuario/${this.auth.getUsuarioId()}`);
  }
}
