import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MiPerfilDatos } from './usuarios-datos';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';
describe('usuarios consulta de pantalla',()=>{
 beforeEach(()=>{localStorage.clear();localStorage.setItem('token',`x.${btoa(JSON.stringify({sub:'4',rol:'paciente'}))}.y`);TestBed.configureTestingModule({imports:[MiPerfilDatos],providers:[provideHttpClient(withInterceptors([authInterceptor])),provideHttpClientTesting()]});});
 afterEach(()=>{TestBed.inject(HttpTestingController).verify();localStorage.clear();});
 it('usa el JSON recibido y JWT en una pantalla',()=>{const f=TestBed.createComponent(MiPerfilDatos);f.detectChanges(); const h=TestBed.inject(HttpTestingController);const req=h.expectOne(r=>r.url===`${API_URL}/usuario/4`);expect(req.request.headers.has('Authorization')).toBe(true);expect(req.request.method).toBe('GET');req.flush({"id": 4, "nombre": "Perfil real", "dni": "12345678", "email": "real@example.test", "telefono": "1234"});f.detectChanges();expect(f.componentInstance.items()).toEqual([{"id": 4, "nombre": "Perfil real", "dni": "12345678", "email": "real@example.test", "telefono": "1234"}]);expect(f.nativeElement.textContent).toContain('Perfil real');});
 it('muestra error y permite reintentar',()=>{const f=TestBed.createComponent(MiPerfilDatos);f.detectChanges();const h=TestBed.inject(HttpTestingController);h.expectOne(r=>r.url===`${API_URL}/usuario/4`).flush({},{status:403,statusText:'Forbidden'});f.detectChanges();expect(f.nativeElement.textContent).toContain('No se pudieron cargar');f.nativeElement.querySelector('button').click();h.expectOne(r=>r.url===`${API_URL}/usuario/4`).flush({"id": 4, "nombre": "Perfil real", "dni": "12345678", "email": "real@example.test", "telefono": "1234"});f.detectChanges();expect(f.componentInstance.error()).toBe(false);});
});
