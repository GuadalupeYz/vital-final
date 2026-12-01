import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Bloqueo, EspecialidadCorta, EstadoAcceso, EstadoValidacion, TipoProfesional } from '../models/clinica';

export type Rol = 'admin' | 'profesional' | 'paciente' | 'empleado';
const ROLES: Rol[] = ['admin', 'profesional', 'paciente', 'empleado'];

/** Pantalla de inicio de cada rol. */
export const INICIO_POR_ROL: Record<Rol, string> = {
  admin: '/panel-admin',
  profesional: '/mis-pacientes',
  paciente: '/home-paciente',
  empleado: '/gestion-pacientes',
};

export interface PacienteSesion {
  id: number;
  estado_validacion: EstadoValidacion;
  estado_acceso: EstadoAcceso;
  motivo_suspension: string | null;
  bloqueo: Bloqueo | null;
}

export interface ProfesionalSesion {
  id: number;
  tipo: TipoProfesional;
  estado: string;
  descripcion: string | null;
  especialidades: EspecialidadCorta[];
}

/** Respuesta de /auth/me (y del login sin el token). */
export interface SesionInfo {
  usuario: { id: number; email: string; nombre: string; rol?: Rol } & Record<string, unknown>;
  rol?: Rol;
  paciente?: PacienteSesion | null;
  profesional?: ProfesionalSesion | null;
  admin?: { id: number } | null;
  empleado?: { id: number } | null;
}

export interface LoginResponse extends SesionInfo {
  access_token: string;
}

export interface RegisterData {
  nombre: string;
  dni: string;
  telefono: string;
  email: string;
  contrasena: string;
}

export const API_URL = '/api';
const TOKEN_KEY = 'token';
const ROL_KEY = 'rol';
const SESION_KEY = 'sesion';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private sessionToken = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  /** Datos de la sesión devueltos por el backend (estado del paciente, especialidades, etc.). */
  readonly sesion = signal<SesionInfo | null>(leerSesionGuardada());

  readonly nombre = computed(() => this.sesion()?.usuario?.nombre ?? '');
  readonly paciente = computed(() => this.sesion()?.paciente ?? null);

  login(email: string, contrasena: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${API_URL}/auth/login`, { email, contrasena })
      .pipe(tap(res => this.saveSession(res)));
  }

  // Public sign-up always creates a patient account
  register(data: RegisterData): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${API_URL}/auth/register`, { ...data, rol: 'paciente' })
      .pipe(tap(res => this.saveSession(res)));
  }

  /** Vuelve a pedir el estado real a /auth/me (los claims del token pueden quedar viejos). */
  refrescar(): Observable<SesionInfo> {
    return this.http.get<SesionInfo>(`${API_URL}/auth/me`).pipe(tap(info => this.guardarInfo(info)));
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROL_KEY);
    localStorage.removeItem(SESION_KEY);
    this.sessionToken.set(null);
    this.sesion.set(null);
  }

  getToken(): string | null {
    return this.sessionToken();
  }

  getUsuarioId(): number | null {
    const token = this.getToken();
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
      const id = Number(payload.sub);
      return Number.isSafeInteger(id) && id > 0 ? id : null;
    } catch { return null; }
  }

  getRol(): Rol | null {
    const token = this.getToken();
    const rol = token ? decodePayload(token)?.rol : null;
    return rol && ROLES.includes(rol) ? rol : null;
  }

  /** Inicio del rol de la sesión vigente ('/' si no hay sesión válida). */
  rutaInicio(): string {
    const rol = this.isLoggedIn() ? this.getRol() : null;
    return rol ? INICIO_POR_ROL[rol] : '/';
  }

  isLoggedIn(): boolean {
    const token = this.getToken();
    if (!token) return false;
    const exp = decodePayload(token)?.exp;
    if (exp && exp * 1000 <= Date.now()) return false;
    return true;
  }

  private saveSession(res: LoginResponse): void {
    const token = res.access_token;
    localStorage.setItem(TOKEN_KEY, token);
    const rol = decodePayload(token)?.rol;
    if (rol) localStorage.setItem(ROL_KEY, rol);
    else localStorage.removeItem(ROL_KEY);
    this.sessionToken.set(token);
    const { access_token: _token, ...info } = res;
    this.guardarInfo(info);
  }

  private guardarInfo(info: SesionInfo): void {
    this.sesion.set(info);
    localStorage.setItem(SESION_KEY, JSON.stringify(info));
  }
}

function leerSesionGuardada(): SesionInfo | null {
  try {
    const raw = localStorage.getItem(SESION_KEY);
    return raw ? (JSON.parse(raw) as SesionInfo) : null;
  } catch {
    return null;
  }
}

// The backend puts the user's role inside the JWT claims
function decodePayload(token: string): { rol?: Rol; exp?: number } | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}
