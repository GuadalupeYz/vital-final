import { TestBed } from '@angular/core/testing';
import { LoadingState } from './loading-state';

describe('LoadingState', () => {
  it('renders status message with spinner by default', () => {
    const fixture = TestBed.createComponent(LoadingState);
    fixture.componentRef.setInput('mensaje', 'Cargando fichas...');
    fixture.componentRef.setInput('centrado', true);
    fixture.detectChanges();
    const p = fixture.nativeElement.querySelector('p[role="status"]');
    expect(p?.textContent?.trim()).toBe('Cargando fichas...');
    expect(p?.classList).toContain('text-center');
    expect(p?.querySelector('.spinner-border')).not.toBeNull();
  });

  it('hides spinner when spinner is false', () => {
    const fixture = TestBed.createComponent(LoadingState);
    fixture.componentRef.setInput('spinner', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.spinner-border')).toBeNull();
  });
});
