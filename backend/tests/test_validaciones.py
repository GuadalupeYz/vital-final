"""Regresiones de los errores 500 en turnos, especialidades y admins: datos inválidos deben dar 400/404/409.
Ejecutar desde backend: python -m unittest tests.test_validaciones -v
"""
import unittest
from datetime import date

from main import db
from main.models import TurnoModel, EspecialidadModel, AdminModel, UsuarioModel

from tests.test_features import BaseCase


class TurnoValidationTests(BaseCase):
    def test_post_acepta_fecha_iso_y_dd_mm_yyyy(self):
        for fecha, esperado in [("2027-02-02", "02-02-2027"), ("03-02-2027", "03-02-2027")]:
            with self.subTest(fecha=fecha):
                res = self.req("POST", "/turnos", json={"paciente_id": 1, "fecha": fecha})
                self.assertEqual(res.status_code, 201)
                self.assertEqual(res.json["fecha"], esperado)

    def test_post_con_datos_invalidos_da_400_y_no_500(self):
        for payload in [{"paciente_id": 1, "fecha": "02/02/2027"}, {"paciente_id": 1}, {"fecha": "2027-02-02"},
                        {"paciente_id": 9999, "fecha": "2027-02-02"}, {"paciente_id": 1, "fecha": "2027-02-02", "hora": "10"}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.req("POST", "/turnos", json=payload).status_code, 400)
        self.assertEqual(db.session.query(TurnoModel).count(), 0)

    def test_put_actualiza_fecha_y_valida(self):
        turno = TurnoModel(paciente_id=1, fecha=date(2027, 1, 1))
        db.session.add(turno)
        db.session.commit()
        res = self.req("PUT", f"/turno/{turno.id}", json={"fecha": "2027-03-04"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json["fecha"], "04-03-2027")
        for payload in [{"fecha": "mañana"}, {"paciente_id": 9999}, {"id": 5}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.req("PUT", f"/turno/{turno.id}", json=payload).status_code, 400)
        self.assertEqual(self.req("PUT", "/turno/9999", json={"fecha": "2027-03-04"}).status_code, 404)

    def test_listado_ordenado_por_fecha(self):
        for d in [date(2027, 5, 1), date(2027, 1, 1), date(2027, 3, 1)]:
            db.session.add(TurnoModel(paciente_id=1, fecha=d))
        db.session.commit()
        fechas = [t["fecha"] for t in self.req("GET", "/turnos").json["turnos"]]
        self.assertEqual(fechas, ["01-01-2027", "01-03-2027", "01-05-2027"])


class EspecialidadValidationTests(BaseCase):
    def test_put_con_profesional_inexistente_da_400(self):
        res = self.req("PUT", "/especialidad/1", json={"profesional_id": 9999})
        self.assertEqual(res.status_code, 400)
        db.session.expire_all()
        self.assertEqual(db.session.get(EspecialidadModel, 1).profesional_id, 1)

    def test_put_valido_y_campos_no_permitidos(self):
        res = self.req("PUT", "/especialidad/1", json={"nombre": "Deportología", "profesional_id": 2})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json["nombre"], "Deportología")
        self.assertEqual(res.json["profesional"]["id"], 2)
        for payload in [{"id": 7}, {"nombre": ""}, {"nombre": 5}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.req("PUT", "/especialidad/1", json=payload).status_code, 400)

    def test_post_valida_campos(self):
        res = self.req("POST", "/especialidades", json={"nombre": "Postural", "descripcion": "d", "profesional_id": 1})
        self.assertEqual(res.status_code, 201)
        for payload in [{"nombre": "X", "descripcion": "d"}, {"nombre": "X", "descripcion": "d", "profesional_id": 9999}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.req("POST", "/especialidades", json=payload).status_code, 400)


class LimitesPlanTests(BaseCase):
    """Los límites del backend son los mismos que los del formulario de Angular (plan-form.ts)."""

    def test_series_repeticiones_y_semanas(self):
        base = {"ficha_id": 1, "nombre": "Plan", "fecha_inicio": "2027-01-01", "enviar_email": False}
        ok = {**base, "duracion_semanas": 104, "ejercicios": [{"ejercicio_id": 1, "series": 99, "repeticiones": 999}]}
        self.assertEqual(self.req("POST", "/planes", json=ok).status_code, 201)
        for cambio in [{"duracion_semanas": 105},
                       {"ejercicios": [{"ejercicio_id": 1, "series": 100, "repeticiones": 10}]},
                       {"ejercicios": [{"ejercicio_id": 1, "series": 3, "repeticiones": 1000}]}]:
            with self.subTest(cambio=cambio):
                self.assertEqual(self.req("POST", "/planes", json={**ok, **cambio}).status_code, 400)
        self.assertEqual(self.req("PUT", "/plan_ejercicio/1", json={"series": 100}).status_code, 400)


class AdminValidationTests(BaseCase):
    def test_put_no_permite_cambiar_usuario_id(self):
        res = self.req("PUT", "/admin/1", json={"usuario_id": 4})
        self.assertEqual(res.status_code, 400)
        db.session.expire_all()
        self.assertEqual(db.session.get(AdminModel, 1).usuario_id, 1)
        self.assertNotEqual(db.session.get(UsuarioModel, 4).rol, "admin")

    def test_post_valida_usuario(self):
        self.assertEqual(self.req("POST", "/admins", json={"usuario_id": 9999}).status_code, 400)
        self.assertEqual(self.req("POST", "/admins", json={"usuario_id": 4}).status_code, 409)  # ya es paciente
        nuevo = UsuarioModel(nombre="Nuevo", email="nuevo@example.test", dni="1234", telefono="0", contrasena="x")
        db.session.add(nuevo)
        db.session.commit()
        res = self.req("POST", "/admins", json={"usuario_id": nuevo.id})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(db.session.get(UsuarioModel, nuevo.id).rol, "admin")


if __name__ == "__main__":
    unittest.main()
