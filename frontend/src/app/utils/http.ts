import { HttpParams } from '@angular/common/http';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { Pagina } from '../models/clinica';

const POR_PAGINA_TODAS = 100;

/** Pide todas las páginas de un listado (de a 100) y devuelve los registros juntos, para selectores y catálogos. */
export function traerTodas<K extends string, T>(
  pedir: (page: number, perPage: number) => Observable<Pagina<K, T>>,
  clave: K,
): Observable<T[]> {
  return pedir(1, POR_PAGINA_TODAS).pipe(
    expand(res => (res.page < res.pages ? pedir(res.page + 1, POR_PAGINA_TODAS) : EMPTY)),
    map(res => res[clave] as unknown as T[]),
    reduce((acc, items) => acc.concat(items), [] as T[]),
  );
}

/** Arma HttpParams ignorando valores vacíos, nulos o indefinidos. */
export function armarParams(valores: Record<string, string | number | boolean | null | undefined>): HttpParams {
  let params = new HttpParams();
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor === null || valor === undefined) continue;
    const texto = String(valor).trim();
    if (texto !== '') params = params.set(clave, texto);
  }
  return params;
}
