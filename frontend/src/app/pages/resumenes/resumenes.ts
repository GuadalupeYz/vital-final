import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { PageHeader } from '../../components/page-header/page-header';
import { ResumenCard } from '../../components/resumen-card/resumen-card';
import { TableCard } from '../../components/table-card/table-card';
import { ResultadoIA } from '../../models/clinica';
import { IaService } from '../../services/ia';
import { etiquetaTipoProfesional } from '../../utils/etiquetas';
import { aFechaLocal, mensajeError } from '../../utils/formato';

type Clave = 'especialidad' | 'estancados' | 'informe';

interface Estado {
  cargando: boolean;
  error: string | null;
  resultado: ResultadoIA | null;
}

const MOTIVOS: Record<string, string> = {
  sin_notas_recientes: 'Sin notas recientes',
  sin_mejora_ultimas_3_notas: 'Sin mejora en las últimas 3 notas',
};

function mesActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-resumenes',
  standalone: true,
  imports: [FormsModule, PageHeader, ResumenCard, TableCard],
  templateUrl: './resumenes.html',
  styleUrl: './resumenes.scss',
})
export class Resumenes {
  private ia = inject(IaService);
  private destroyRef = inject(DestroyRef);

  dias = signal(14);
  mes = signal(mesActual());

  estados = signal<Record<Clave, Estado>>({
    especialidad: { cargando: false, error: null, resultado: null },
    estancados: { cargando: false, error: null, resultado: null },
    informe: { cargando: false, error: null, resultado: null },
  });

  generarEspecialidad(): void { this.ejecutar('especialidad', this.ia.especialidadDemandada()); }

  generarEstancados(): void {
    const dias = Number(this.dias());
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) {
      this.poner('estancados', { cargando: false, error: 'Ingresá una cantidad de días entera entre 1 y 365.', resultado: null });
      return;
    }
    this.ejecutar('estancados', this.ia.pacientesEstancados(dias));
  }

  generarInforme(): void {
    if (!/^\d{4}-\d{2}$/.test(this.mes())) {
      this.poner('informe', { cargando: false, error: 'Elegí un mes válido (AAAA-MM).', resultado: null });
      return;
    }
    this.ejecutar('informe', this.ia.informeProfesionales(this.mes()));
  }

  private poner(clave: Clave, estado: Estado): void {
    this.estados.update(e => ({ ...e, [clave]: estado }));
  }

  private ejecutar(clave: Clave, peticion: Observable<ResultadoIA>): void {
    if (this.estados()[clave].cargando) return;
    this.poner(clave, { cargando: true, error: null, resultado: null });
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: resultado => this.poner(clave, { cargando: false, error: null, resultado }),
      error: err => this.poner(clave, { cargando: false, error: mensajeError(err, 'No se pudo generar el resumen. Intentá nuevamente.'), resultado: null }),
    });
  }

  motivo(m: string): string { return MOTIVOS[m] ?? m; }
  tipo(t: string): string { return etiquetaTipoProfesional(t); }
  /** "1 ficha" / "2 fichas". */
  plural(n: unknown, singular: string, plural: string): string { return `${n} ${Number(n) === 1 ? singular : plural}`; }
  /** YYYY-MM-DD -> DD-MM-YYYY (conserva el valor si no tiene ese formato). */
  fecha(iso: unknown): string { return aFechaLocal(String(iso ?? '')); }
  /** YYYY-MM -> MM-YYYY */
  mesLegible(valor: unknown): string { const m = /^(\d{4})-(\d{2})$/.exec(String(valor ?? '')); return m ? `${m[2]}-${m[1]}` : String(valor ?? ''); }
  lista(valor: unknown): any[] { return Array.isArray(valor) ? valor : []; }
  totales(valor: unknown): { clave: string; valor: unknown }[] {
    return valor && typeof valor === 'object' ? Object.entries(valor as object).map(([clave, v]) => ({ clave: clave.replace(/_/g, ' '), valor: v })) : [];
  }
  texto(valor: unknown): string { return Array.isArray(valor) ? valor.join(', ') : String(valor ?? '—'); }
}
