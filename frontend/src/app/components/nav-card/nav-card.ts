import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-nav-card',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './nav-card.html',
})
export class NavCard {
  titulo = input.required<string>();
  descripcion = input.required<string>();
  link = input.required<string>();
  textoBoton = input.required<string>();
  icono = input<string>();
}
