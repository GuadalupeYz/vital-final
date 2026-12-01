import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MisTurnos } from './mis-turnos';

describe('MisTurnos', () => {
  let component: MisTurnos;
  let fixture: ComponentFixture<MisTurnos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
      imports: [MisTurnos],
    }).compileComponents();

    fixture = TestBed.createComponent(MisTurnos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
