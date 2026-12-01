import { FichasDatos } from '../../components/fichas-datos/fichas-datos';
import { PageHeader } from '../../components/page-header/page-header';
import { Component } from '@angular/core';

@Component({
  selector: 'app-fichas-tratamiento',
  standalone: true,
  imports: [FichasDatos, PageHeader],
  templateUrl: './fichas-tratamiento.html',
  styleUrl: './fichas-tratamiento.scss',
})
export class FichasTratamiento {}
