import { Component } from '@angular/core';
import { PacientesGestion } from '../../components/pacientes-gestion/pacientes-gestion';
import { PageHeader } from '../../components/page-header/page-header';

@Component({
  selector: 'app-gestion-pacientes',
  standalone: true,
  imports: [PageHeader, PacientesGestion],
  templateUrl: './gestion-pacientes.html',
  styleUrl: './gestion-pacientes.scss',
})
export class GestionPacientes {}
