import { MetadatosPagina } from './api-listado';

export interface EjercicioData {
  nombre: string;
  descripcion: string;
  instrucciones: string;
  imagen_url: string | null;
}

export interface Ejercicio extends EjercicioData {
  id: number;
  create_at: string;
  update_at: string;
}

export interface EjerciciosListado extends MetadatosPagina {
  ejercicios: Ejercicio[];
}
