import { of } from 'rxjs';
import { traerTodas } from './http';

describe('traerTodas', () => {
  it('itera todas las páginas y junta los registros', () => {
    const pedidas: number[] = [];
    const pedir = (page: number) => {
      pedidas.push(page);
      return of({ items: [page * 10, page * 10 + 1], page, pages: 3, total: 6, per_page: 2 });
    };
    let resultado: number[] = [];
    traerTodas(pedir, 'items').subscribe(r => (resultado = r));
    expect(pedidas).toEqual([1, 2, 3]);
    expect(resultado).toEqual([10, 11, 20, 21, 30, 31]);
  });
});
