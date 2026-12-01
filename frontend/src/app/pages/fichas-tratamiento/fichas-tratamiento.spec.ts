import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FichasTratamiento } from './fichas-tratamiento';

describe('FichasTratamiento', () => {
  let component: FichasTratamiento;
  let fixture: ComponentFixture<FichasTratamiento>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
      imports: [FichasTratamiento],
    }).compileComponents();

    fixture = TestBed.createComponent(FichasTratamiento);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
