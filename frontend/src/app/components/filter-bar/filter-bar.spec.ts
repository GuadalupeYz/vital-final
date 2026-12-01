import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FilterBar } from './filter-bar';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, FilterBar],
  template: `
    <app-filter-bar [formGroup]="form" (filtrar)="filtrados = filtrados + 1" (limpiar)="limpiados = limpiados + 1">
      <div class="col"><input formControlName="q" /></div>
    </app-filter-bar>
  `,
})
class HostComponent {
  form = new FormGroup({ q: new FormControl('') });
  filtrados = 0;
  limpiados = 0;
}

describe('FilterBar', () => {
  it('binds reactive form controls and emits filtrar and limpiar', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = 'ana';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.form.controls.q.value).toBe('ana');

    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    (el.querySelector('button[type="button"]') as HTMLButtonElement).click();
    expect(fixture.componentInstance.filtrados).toBe(1);
    expect(fixture.componentInstance.limpiados).toBe(1);
  });
});
