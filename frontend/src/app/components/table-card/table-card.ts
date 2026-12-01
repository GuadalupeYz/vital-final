import { Component, input } from '@angular/core';

@Component({
  selector: 'app-table-card',
  standalone: true,
  template: `
    <div [class]="conTarjeta() ? 'card vital-card p-3 p-md-4' : ''">
      <table class="table table-vital table-borderless table-stack align-middle" [class]="tablaClase()">
        <thead><ng-content select="[table-head]" /></thead>
        <tbody><ng-content select="[table-body]" /></tbody>
      </table>
    </div>
  `,
})
export class TableCard {
  conTarjeta = input(true);
  tablaClase = input('mb-0');
}
