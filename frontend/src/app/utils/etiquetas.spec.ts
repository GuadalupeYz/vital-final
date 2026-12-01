import { etiquetaEstadoFicha, etiquetaTipoProfesional } from './etiquetas';

describe('etiquetas', () => {
  it('mapea estados de ficha a etiquetas consistentes', () => {
    expect(etiquetaEstadoFicha('activa')).toBe('Activa');
    expect(etiquetaEstadoFicha('cerrada')).toBe('Cerrada');
    expect(etiquetaEstadoFicha('Activa')).toBe('Activa');
  });

  it('mapea tipos de profesional', () => {
    expect(etiquetaTipoProfesional('kinesiologo')).toBe('Kinesiólogo/a');
    expect(etiquetaTipoProfesional('entrenador')).toBe('Entrenador/a');
  });
});
