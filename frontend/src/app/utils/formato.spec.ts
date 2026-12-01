import { markdownSimple, mensajeBloqueo, motivoLabel, sumarSemanas, aFechaLocal } from './formato';

describe('formato', () => {
  it('arma el mensaje de bloqueo según el motivo', () => {
    expect(mensajeBloqueo('pendiente_validacion')).toContain('en espera de validación');
    expect(mensajeBloqueo('suspendido', 'sesiones_impagas')).toBe('Tu acceso está suspendido: sesiones impagas. Comunicate con el centro.');
    expect(mensajeBloqueo('suspendido', 'Otro motivo')).toContain('Otro motivo');
    expect(mensajeBloqueo(null)).toBe('');
    expect(motivoLabel('alta_pendiente')).toBe('alta médica pendiente');
  });

  it('suma semanas y convierte fechas', () => {
    expect(sumarSemanas('2026-11-01', 4)).toBe('2026-11-29');
    expect(sumarSemanas('x', 4)).toBe('');
    expect(aFechaLocal('2026-12-01')).toBe('01-12-2026');
  });

  it('renderiza markdown simple escapando HTML', () => {
    const html = markdownSimple('# Título\n**Hola** <b>x</b>\n- uno\n- dos');
    expect(html).toContain('<strong>Hola</strong>');
    expect(html).toContain('&lt;b&gt;');
    expect(html).not.toContain('<b>');
    expect(html).toContain('<li>uno</li>');
  });
});
