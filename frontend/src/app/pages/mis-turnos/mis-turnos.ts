import { PageHeader } from '../../components/page-header/page-header';
import { TurnosDatos } from '../../components/turnos-datos/turnos-datos';
import { Component } from '@angular/core';


@Component({
  selector: 'app-mis-turnos',
  standalone: true,
  imports: [TurnosDatos, PageHeader],
  templateUrl: './mis-turnos.html',
  styleUrl: './mis-turnos.scss',
})
export class MisTurnos {}

