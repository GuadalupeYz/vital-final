import { Component, computed, input, signal } from '@angular/core';

/** Imagen de un ejercicio; si no hay URL (o no carga) muestra un ícono en su lugar. */
@Component({
  selector: 'app-ejercicio-imagen',
  standalone: true,
  template: `
    @if (mostrarImagen()) {
      <img class="ejercicio-img" [class.ejercicio-img-sm]="pequena()" [src]="url()" [alt]="alt()" loading="lazy" (error)="fallida.set(url())" />
    } @else {
      <span class="ejercicio-img ejercicio-img-vacia" [class.ejercicio-img-sm]="pequena()" role="img" [attr.aria-label]="'Sin imagen: ' + alt()">
        <i class="bi bi-image" aria-hidden="true"></i>
      </span>
    }
  `,
})
export class EjercicioImagen {
  url = input<string | null | undefined>(null);
  alt = input('');
  pequena = input(false);

  fallida = signal<string | null | undefined>(null);
  mostrarImagen = computed(() => !!this.url() && this.fallida() !== this.url());
}
