import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TurnosDatos } from './turnos-datos';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';
describe('turnos consulta de pantalla',()=>{
 beforeEach(()=>{localStorage.clear();localStorage.setItem('token',`x.${btoa(JSON.stringify({sub:'4',rol:'paciente'}))}.y`);TestBed.configureTestingModule({imports:[TurnosDatos],providers:[provideHttpClient(withInterceptors([authInterceptor])),provideHttpClientTesting()]});});
 afterEach(()=>{TestBed.inject(HttpTestingController).verify();localStorage.clear();});
 it('usa el JSON recibido y JWT en una pantalla',()=>{const f=TestBed.createComponent(TurnosDatos);f.detectChanges(); const h=TestBed.inject(HttpTestingController);const req=h.expectOne(r=>r.url===`${API_URL}/turnos`);expect(req.request.headers.has('Authorization')).toBe(true);expect(req.request.method).toBe('GET');req.flush({"turnos": [{"id": 1, "fecha": "01-01-2027", "paciente": {"id": 1}}], "page": 1, "pages": 1, "per_page": 10, "total": 1});f.detectChanges();expect(f.componentInstance.items()).toEqual([{"id": 1, "fecha": "01-01-2027", "paciente": {"id": 1}}]);expect(f.nativeElement.textContent).toContain('01-01-2027');});
 it('muestra error y permite reintentar',()=>{const f=TestBed.createComponent(TurnosDatos);f.detectChanges();const h=TestBed.inject(HttpTestingController);h.expectOne(r=>r.url===`${API_URL}/turnos`).flush({},{status:403,statusText:'Forbidden'});f.detectChanges();expect(f.nativeElement.textContent).toContain('No se pudieron cargar');f.nativeElement.querySelector('button').click();h.expectOne(r=>r.url===`${API_URL}/turnos`).flush({"turnos": [{"id": 1, "fecha": "01-01-2027", "paciente": {"id": 1}}], "page": 1, "pages": 1, "per_page": 10, "total": 1});f.detectChanges();expect(f.componentInstance.error()).toBe(false);});
});
