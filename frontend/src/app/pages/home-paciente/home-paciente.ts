import { Component, OnInit, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AvisoAcceso } from '../../components/aviso-acceso/aviso-acceso';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { LoadingState } from '../../components/loading-state/loading-state';
import { NavCard } from '../../components/nav-card/nav-card';
import { NavCardItem } from '../../models/nav-card-item';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-home-paciente',
  standalone: true,
  imports: [NavCard, AvisoAcceso, LoadingState, ErrorAlert],
  templateUrl: './home-paciente.html',
  styleUrl: './home-paciente.scss',
})
export class HomePaciente implements OnInit {
  auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);
  error = signal(false);
  cargando = signal(false);

  accesos: NavCardItem[] = [
    { titulo: 'MIS TURNOS', descripcion: 'Consultá tus próximos turnos.', link: '/mis-turnos', textoBoton: 'VER TURNOS', icono: 'bi-calendar3' },
    { titulo: 'MIS PLANES', descripcion: 'Consultá tus tratamientos y ejercicios.', link: '/mis-planes', textoBoton: 'VER PLANES', icono: 'bi-folder-fill' },
    { titulo: 'MI PERFIL', descripcion: 'Consultá los datos asociados a tu cuenta personal.', link: '/mi-perfil', textoBoton: 'VER PERFIL', icono: 'bi-person' },
  ];

  ngOnInit(): void { this.cargarPerfil(); }

  /** El estado de validación/acceso puede cambiar: se vuelve a pedir a /auth/me. */
  cargarPerfil(): void {
    if (this.cargando()) return;
    this.cargando.set(true);
    this.error.set(false);
    this.auth.refrescar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.cargando.set(false),
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }
}
