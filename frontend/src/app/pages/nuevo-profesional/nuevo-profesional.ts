import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ErrorAlert } from '../../components/error-alert/error-alert';
import { FormActions } from '../../components/form-actions/form-actions';
import { FormField } from '../../components/form-field/form-field';
import { LoadingState } from '../../components/loading-state/loading-state';
import { PageHeader } from '../../components/page-header/page-header';
import { ProfesionalData } from '../../models/clinica';
import { NotificacionService } from '../../services/notificaciones';
import { ProfesionalService } from '../../services/profesionales';
import { mensajeError } from '../../utils/formato';

const ESPECIALIDADES_BASE = ['Traumatología', 'Deportología', 'Postural', 'Neurológica', 'Entrenamiento funcional'];

/** Alta (/nuevo-profesional) y edición (/editar-profesional/:id) de profesionales. */
@Component({
  selector: 'app-nuevo-profesional',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageHeader, LoadingState, ErrorAlert, FormField, FormActions],
  templateUrl: './nuevo-profesional.html',
  styleUrl: './nuevo-profesional.scss',
})
export class NuevoProfesional implements OnInit {
  private servicio = inject(ProfesionalService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private notificaciones = inject(NotificacionService);

  id = signal<number | null>(null);
  cargando = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);
  errorCarga = signal<string | null>(null);
  opciones = signal<string[]>([...ESPECIALIDADES_BASE]);
  seleccionadas = signal<string[]>([]);
  nueva = signal('');

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email]],
    telefono: ['', [Validators.required, Validators.pattern(/^\+?\d{8,15}$/)]],
    dni: ['', [Validators.required, Validators.pattern(/^\d{7,8}$/)]],
    contrasena: ['', [Validators.minLength(4)]],
    tipo: ['kinesiologo' as 'kinesiologo' | 'entrenador'],
    descripcion: ['', Validators.maxLength(200)],
  });

  get editando(): boolean { return this.id() !== null; }

  ngOnInit(): void {
    const param = this.route.snapshot.paramMap.get('id');
    // Especialidades ya usadas en el centro, para sugerirlas
    this.servicio.staffPublico().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: grupos => this.sumarOpciones(grupos.map(g => g.especialidad).filter(n => n !== 'General')),
    });
    if (param === null) {
      this.form.controls.contrasena.addValidators(Validators.required);
      return;
    }
    const id = Number(param);
    if (!Number.isSafeInteger(id) || id < 1) { this.errorCarga.set('El profesional indicado no es válido.'); return; }
    this.id.set(id);
    this.cargando.set(true);
    this.servicio.obtener(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: p => {
        this.form.patchValue({
          nombre: p.usuario.nombre, email: p.usuario.email, telefono: p.usuario.telefono ?? '', dni: p.usuario.dni ?? '',
          tipo: p.tipo, descripcion: p.descripcion ?? '',
        });
        const nombres = p.especialidades.map(e => e.nombre);
        this.sumarOpciones(nombres);
        this.seleccionadas.set(nombres);
        this.cargando.set(false);
      },
      error: err => { this.cargando.set(false); this.errorCarga.set(err.status === 404 ? 'No se encontró al profesional.' : mensajeError(err, 'No se pudo cargar al profesional.')); },
    });
  }

  private sumarOpciones(nombres: string[]): void {
    this.opciones.update(actuales => [...actuales, ...nombres.filter(n => !actuales.some(a => a.toLowerCase() === n.toLowerCase()))]);
  }

  invalido(campo: 'nombre' | 'email' | 'telefono' | 'dni' | 'contrasena' | 'descripcion'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  marcada(nombre: string): boolean { return this.seleccionadas().includes(nombre); }

  alternar(nombre: string): void {
    this.seleccionadas.update(s => (s.includes(nombre) ? s.filter(x => x !== nombre) : [...s, nombre]));
  }

  agregarNueva(): void {
    const nombre = this.nueva().trim();
    if (!nombre) return;
    const existente = this.opciones().find(o => o.toLowerCase() === nombre.toLowerCase());
    if (!existente) this.opciones.update(o => [...o, nombre]);
    const final = existente ?? nombre;
    if (!this.seleccionadas().includes(final)) this.seleccionadas.update(s => [...s, final]);
    this.nueva.set('');
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const data: ProfesionalData = {
      nombre: v.nombre.trim(), email: v.email.trim(), telefono: v.telefono.trim(), dni: v.dni.trim(),
      tipo: v.tipo, descripcion: v.descripcion.trim(), especialidades: this.seleccionadas(),
    };
    if (v.contrasena) data.contrasena = v.contrasena;
    this.guardando.set(true);
    this.error.set(null);
    const id = this.id();
    const peticion = id === null ? this.servicio.crear(data) : this.servicio.actualizar(id, data);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificaciones.exito(id === null ? 'Profesional creado.' : 'Profesional actualizado.');
        this.router.navigate(['/gestion-profesionales']);
      },
      error: err => {
        this.guardando.set(false);
        this.error.set(err.status === 409 ? 'Ya existe un usuario con ese email o DNI.' : mensajeError(err, 'No se pudo guardar al profesional.'));
      },
    });
  }
}
