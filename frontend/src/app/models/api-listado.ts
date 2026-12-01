export interface UsuarioResumen {
  id: number;
  nombre: string;
  email: string;
}

export interface MetadatosPagina {
  total: number;
  page: number;
  pages: number;
  per_page: number;
}
