import { Component } from '@angular/core';
import { PacientesGestion } from '../../components/pacientes-gestion/pacientes-gestion';
import { PageHeader } from '../../components/page-header/page-header';

@Component({
  selector: 'app-mis-pacientes',
  standalone: true,
  imports: [PageHeader, PacientesGestion],
  templateUrl: './mis-pacientes.html',
})
export class MisPacientes {}
