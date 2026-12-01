import { TestBed } from '@angular/core/testing';
import { NotificacionService } from './notificaciones';

describe('NotificacionService', () => {
  it('muestra y cierra un aviso', () => {
    const s = TestBed.inject(NotificacionService);
    s.exito('Hecho.');
    expect(s.actual()).toEqual({ tipo: 'exito', texto: 'Hecho.' });
    s.cerrar();
    expect(s.actual()).toBeNull();
  });
});
