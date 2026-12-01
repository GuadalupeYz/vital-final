import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, Rol } from '../../services/auth';

interface ItemMenu {
  label: string;
  link: string;
  exacto?: boolean;
}

const MENUS: Record<Rol | 'publico', ItemMenu[]> = {
  publico: [
    { label: 'Inicio', link: '/', exacto: true },
    { label: 'Iniciar sesión', link: '/login' },
    { label: 'Crear cuenta', link: '/registro' },
  ],
  paciente: [
    { label: 'Inicio paciente', link: '/home-paciente' },
    { label: 'Mis planes', link: '/mis-planes' },
    { label: 'Mis turnos', link: '/mis-turnos' },
    { label: 'Mi perfil', link: '/mi-perfil' },
  ],
  profesional: [
    { label: 'Mis pacientes', link: '/mis-pacientes' },
    { label: 'Fichas', link: '/fichas-tratamiento' },
    { label: 'Tratamientos', link: '/listado-tratamientos' },
    { label: 'Ejercicios', link: '/ejercicios' },
  ],
  empleado: [
    { label: 'Pacientes', link: '/gestion-pacientes' },
    { label: 'Turnos', link: '/asignar-turno' },
  ],
  admin: [
    { label: 'Panel', link: '/panel-admin' },
    { label: 'Pacientes', link: '/gestion-pacientes' },
    { label: 'Profesionales', link: '/gestion-profesionales' },
    { label: 'Empleados', link: '/gestion-empleados' },
    { label: 'Fichas', link: '/fichas-tratamiento' },
    { label: 'Resúmenes IA', link: '/resumenes' },
    { label: 'Turnos', link: '/asignar-turno' },
  ],
};

const ETIQUETA_ROL: Record<Rol, string> = { admin: 'Administración', profesional: 'Profesional', paciente: 'Paciente', empleado: 'Recepción' };

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.scss'
})
export class HeaderComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  abierto = signal(false);
  rol = computed<Rol | null>(() => (this.auth.isLoggedIn() ? this.auth.getRol() : null));
  menu = computed(() => MENUS[this.rol() ?? 'publico']);
  etiquetaRol = computed(() => (this.rol() ? ETIQUETA_ROL[this.rol()!] : ''));
  inicio = computed(() => (this.rol() ? this.auth.rutaInicio() : '/'));

  alternar(): void {
    this.abierto.update(v => !v);
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  logout(): void {
    this.cerrar();
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
