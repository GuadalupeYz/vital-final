import { Component } from '@angular/core';

import { NavCard } from '../../components/nav-card/nav-card';
import { PageHeader } from '../../components/page-header/page-header';
import { NavCardItem } from '../../models/nav-card-item';

@Component({
  selector: 'app-panel-admin',
  standalone: true,
  imports: [NavCard, PageHeader],
  templateUrl: './panel-admin.html',
  styleUrl: './panel-admin.scss',
})
export class PanelAdmin {
  secciones: NavCardItem[] = [
    { titulo: 'GESTIÓN DE PROFESIONALES', descripcion: 'Administrá los perfiles de los profesionales', link: '/gestion-profesionales', textoBoton: 'VER PROFESIONALES' },
    { titulo: 'GESTIÓN DE EMPLEADOS', descripcion: 'Alta y baja del personal de recepción', link: '/gestion-empleados', textoBoton: 'VER EMPLEADOS' },
    { titulo: 'GESTIÓN DE PACIENTES', descripcion: 'Administrá el estado y acceso de los pacientes', link: '/gestion-pacientes', textoBoton: 'VER PACIENTES' },
    { titulo: 'FICHAS DE TRATAMIENTO', descripcion: 'Supervisá las fichas creadas por profesionales', link: '/fichas-tratamiento', textoBoton: 'VER FICHAS' },
    { titulo: 'TRATAMIENTOS', descripcion: 'Seguimiento de planes por paciente y profesional', link: '/listado-tratamientos', textoBoton: 'VER TRATAMIENTOS' },
    { titulo: 'EJERCICIOS', descripcion: 'Catálogo de ejercicios para los planes', link: '/ejercicios', textoBoton: 'VER EJERCICIOS' },
    { titulo: 'RESÚMENES INTELIGENTES', descripcion: 'Consultá indicadores y análisis generados con IA', link: '/resumenes', textoBoton: 'VER RESÚMENES' },
    { titulo: 'TURNOS', descripcion: 'Asigná turnos a los pacientes', link: '/asignar-turno', textoBoton: 'ASIGNAR TURNO' },
  ];
}
