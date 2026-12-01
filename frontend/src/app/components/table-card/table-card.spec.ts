import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TableCard } from './table-card';

@Component({
  standalone: true,
  imports: [TableCard],
  template: `
    <app-table-card [conTarjeta]="conTarjeta">
      <tr table-head><th>Col</th></tr>
      <ng-container table-body><tr><td>Dato</td></tr></ng-container>
    </app-table-card>
  `,
})
class HostComponent {
  conTarjeta = true;
}

describe('TableCard', () => {
  it('renders card wrapper and table sections', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.card.vital-card')).not.toBeNull();
    expect(el.querySelector('table thead th')?.textContent).toBe('Col');
    expect(el.querySelector('table tbody td')?.textContent).toBe('Dato');
  });
});
