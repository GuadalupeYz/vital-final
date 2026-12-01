import { PageHeader } from '../../components/page-header/page-header';
import { MiPerfilDatos } from '../../components/usuarios-datos/usuarios-datos';
import { Component } from '@angular/core';


@Component({
  selector: 'app-mi-perfil',
  standalone: true,
  imports: [MiPerfilDatos, PageHeader],
  templateUrl: './mi-perfil.html',
  styleUrl: './mi-perfil.scss',
})
export class MiPerfil {}
