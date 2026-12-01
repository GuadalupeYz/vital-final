import { Component } from '@angular/core';
import { EjerciciosCatalogo } from '../../components/ejercicios-catalogo/ejercicios-catalogo';
import { PageHeader } from '../../components/page-header/page-header';

@Component({
  selector: 'app-ejercicios',
  standalone: true,
  imports: [PageHeader, EjerciciosCatalogo],
  template: `<div class="container py-4"><app-page-header titulo="EJERCICIOS" subtitulo="Catálogo de ejercicios para armar los planes de tratamiento." /><app-ejercicios-catalogo /></div>`,
})
export class Ejercicios {}
