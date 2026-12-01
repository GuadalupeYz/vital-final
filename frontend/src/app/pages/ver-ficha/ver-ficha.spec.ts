import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VerFicha } from './ver-ficha';

describe('VerFicha', () => {
  let component: VerFicha;
  let fixture: ComponentFixture<VerFicha>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerFicha], providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(VerFicha);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
