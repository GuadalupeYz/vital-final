import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth-guard';

const paciente = { canActivate: [authGuard], data: { roles: ['paciente'] } };
const admin = { canActivate: [authGuard], data: { roles: ['admin'] } };
const profesional = { canActivate: [authGuard], data: { roles: ['profesional'] } };
const personal = { canActivate: [authGuard], data: { roles: ['admin', 'profesional'] } };
// Recepción: validación de pacientes, control de acceso y turnos
const recepcion = { canActivate: [authGuard], data: { roles: ['admin', 'empleado'] } };

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then(m => m.HomeComponent) },
  { path: 'login', loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent), canActivate: [guestGuard] },
  { path: 'registro', loadComponent: () => import('./pages/registro/registro').then(m => m.RegistroComponent), canActivate: [guestGuard] },

  // Paciente
  { path: 'home-paciente', loadComponent: () => import('./pages/home-paciente/home-paciente').then(m => m.HomePaciente), ...paciente },
  { path: 'mis-turnos', loadComponent: () => import('./pages/mis-turnos/mis-turnos').then(m => m.MisTurnos), ...paciente },
  { path: 'mis-planes', loadComponent: () => import('./pages/mis-planes/mis-planes').then(m => m.MisPlanes), ...paciente },
  { path: 'mi-perfil', loadComponent: () => import('./pages/mi-perfil/mi-perfil').then(m => m.MiPerfil), ...paciente },

  // Administración
  { path: 'panel-admin', loadComponent: () => import('./pages/panel-admin/panel-admin').then(m => m.PanelAdmin), ...admin },
  { path: 'gestion-pacientes', loadComponent: () => import('./pages/gestion-pacientes/gestion-pacientes').then(m => m.GestionPacientes), ...recepcion },
  { path: 'gestion-profesionales', loadComponent: () => import('./pages/gestion-profesionales/gestion-profesionales').then(m => m.GestionProfesionales), ...admin },
  { path: 'nuevo-profesional', loadComponent: () => import('./pages/nuevo-profesional/nuevo-profesional').then(m => m.NuevoProfesional), ...admin },
  { path: 'editar-profesional/:id', loadComponent: () => import('./pages/nuevo-profesional/nuevo-profesional').then(m => m.NuevoProfesional), ...admin },
  { path: 'asignar-turno', loadComponent: () => import('./pages/asignar-turno/asignar-turno').then(m => m.AsignarTurno), ...recepcion },
  { path: 'validacion-paciente/:id', loadComponent: () => import('./pages/validacion-paciente/validacion-paciente').then(m => m.ValidacionPaciente), ...recepcion },
  { path: 'validacion-paciente', redirectTo: 'gestion-pacientes', pathMatch: 'full' },
  { path: 'gestion-empleados', loadComponent: () => import('./pages/gestion-empleados/gestion-empleados').then(m => m.GestionEmpleados), ...admin },
  { path: 'resumenes', loadComponent: () => import('./pages/resumenes/resumenes').then(m => m.Resumenes), ...admin },

  // Profesional
  { path: 'mis-pacientes', loadComponent: () => import('./pages/mis-pacientes/mis-pacientes').then(m => m.MisPacientes), ...profesional },

  // Administración y profesionales
  { path: 'fichas-tratamiento', loadComponent: () => import('./pages/fichas-tratamiento/fichas-tratamiento').then(m => m.FichasTratamiento), ...personal },
  { path: 'ver-ficha/:id', loadComponent: () => import('./pages/ver-ficha/ver-ficha').then(m => m.VerFicha), ...personal },
  { path: 'ver-ficha', redirectTo: 'fichas-tratamiento', pathMatch: 'full' },
  { path: 'listado-tratamientos', loadComponent: () => import('./pages/listado-tratamientos/listado-tratamientos').then(m => m.ListadoTratamientos), ...personal },
  { path: 'ejercicios', loadComponent: () => import('./pages/ejercicios/ejercicios').then(m => m.Ejercicios), ...personal },

  { path: '**', loadComponent: () => import('./pages/not-found/not-found').then(m => m.NotFound) },
];
