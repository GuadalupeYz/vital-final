export interface MetadatosPagina {
  total: number;
  page: number;
  pages: number;
  per_page: number;
}
export type Pagina<K extends string, T> = MetadatosPagina & Record<K, T[]>;

export interface UsuarioContacto {
  id: number;
  nombre: string;
  email: string;
  telefono?: string;
  dni?: string;
}

export type EstadoValidacion = 'espera_validacion' | 'validado';
export type EstadoAcceso = 'activo' | 'suspendido';
export type Bloqueo = 'pendiente_validacion' | 'suspendido';

export interface Paciente {
  id: number;
  nombre: string;
  usuario: UsuarioContacto;
  estado_validacion: EstadoValidacion;
  estado_acceso: EstadoAcceso;
  motivo_suspension: string | null;
  create_at: string;
  update_at: string;
}

/** Personal de recepción: valida pacientes, controla su acceso y asigna turnos. */
export interface Empleado {
  id: number;
  nombre: string;
  email: string;
  usuario: UsuarioContacto;
  create_at: string;
  update_at: string;
}

export interface EmpleadoData {
  nombre: string;
  email: string;
  telefono: string;
  dni: string;
  contrasena: string;
}

export type TipoProfesional = 'kinesiologo' | 'entrenador';
export type EstadoProfesional = 'activo' | 'suspendido';

export interface EspecialidadCorta {
  id: number;
  nombre: string;
}

export interface Profesional {
  id: number;
  nombre?: string;
  email?: string;
  usuario: UsuarioContacto;
  tipo: TipoProfesional;
  estado: EstadoProfesional;
  descripcion: string | null;
  especialidades: EspecialidadCorta[];
}

export interface ProfesionalData {
  nombre: string;
  email: string;
  telefono: string;
  dni: string;
  contrasena?: string;
  tipo: TipoProfesional;
  descripcion: string;
  especialidades: string[];
}

export interface StaffGrupo {
  especialidad: string;
  profesionales: { id: number; nombre: string; tipo: TipoProfesional; descripcion: string | null }[];
}

export interface Ficha {
  id: number;
  paciente: { id: number; nombre?: string };
  profesional: { id: number; nombre?: string };
  paciente_nombre: string;
  profesional_nombre: string;
  diagnostico: string;
  motivo_consulta: string;
  antecedentes: string;
  estado: string;
  create_at: string;
  update_at: string;
}

export interface FichaData {
  paciente_id?: number;
  diagnostico: string;
  motivo_consulta: string;
  antecedentes: string;
  estado?: string;
}

export interface PlanEjercicio {
  id: number;
  ejercicio_id: number;
  nombre: string;
  series: number;
  repeticiones: number;
  instrucciones: string;
  imagen_url: string | null;
}

export interface Plan {
  id: number;
  ficha_id: number;
  paciente_id: number;
  paciente_nombre: string;
  profesional: { id: number; nombre: string; tipo: string } | null;
  profesional_nombre: string;
  especialidad: string | null;
  nombre: string;
  descripcion: string | null;
  duracion_semanas: number;
  fecha_inicio: string;
  fecha_fin: string;
  fecha_inicio_iso: string;
  fecha_fin_iso: string;
  activo: boolean;
  ejercicios: PlanEjercicio[];
  email?: { enviado: boolean; motivo: string | null };
}

export interface PlanData {
  ficha_id?: number;
  nombre: string;
  descripcion: string;
  duracion_semanas: number;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
}

export interface EjercicioPlanData {
  ejercicio_id: number;
  series: number;
  repeticiones: number;
}

export type Progreso = 'mejora' | 'estable' | 'empeora';

export interface Nota {
  id: number;
  plan: { id: number; nombre?: string };
  fecha: string;
  fecha_iso: string;
  contenido: string;
  progreso: Progreso | null;
}

export interface NotaData {
  plan_id?: number;
  fecha: string;
  contenido: string;
  progreso: Progreso | null;
}

export interface Turno {
  id: number;
  fecha: string;
  paciente: { id: number; nombre?: string };
}

export interface Perfil {
  id: number;
  nombre: string;
  email: string;
  dni: string;
  telefono: string;
}

export type FuenteResumen = 'llm' | 'local';
export interface ResultadoIA<T = Record<string, any>> {
  datos: T;
  resumen: string;
  fuente: FuenteResumen;
}
