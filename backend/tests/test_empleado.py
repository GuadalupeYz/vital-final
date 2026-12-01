"""Rol Empleado (recepción): valida pacientes en la primera visita, controla su acceso y asigna turnos,
sin ver datos clínicos. Ejecutar desde backend: python -m unittest tests.test_empleado -v
"""
import os
import tempfile
import unittest
from datetime import date
from unittest.mock import patch

from flask_jwt_extended import create_access_token
from sqlalchemy import inspect, text

from main import create_app, db
from main.models import EmpleadoModel, UsuarioModel, PacienteModel, TurnoModel
from main.migrations import run_migrations

from tests.test_features import BaseCase


class EmpleadoTests(BaseCase):
    def setUp(self):
        super().setUp()
        u = UsuarioModel(nombre="Recepción", email="recepcion@example.test", dni="60000001", telefono="0",
                         contrasena="solo-test")
        db.session.add(u)
        db.session.flush()
        db.session.add(EmpleadoModel(usuario_id=u.id))
        db.session.commit()
        self.users["emp"] = u
        self.tokens["emp"] = create_access_token(identity=u.id)

    def test_rol_login_y_me(self):
        res = self.client.post("/auth/login", json={"email": "recepcion@example.test", "contrasena": "solo-test"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json["rol"], "empleado")
        self.assertIsNotNone(res.json["empleado"])
        self.assertEqual(self.req("GET", "/auth/me", user="emp").json["rol"], "empleado")

    def test_valida_y_controla_acceso_de_pacientes(self):
        res = self.req("GET", "/pacientes?estado_validacion=espera_validacion", user="emp")
        self.assertEqual(res.status_code, 200)
        self.assertEqual([p["id"] for p in res.json["pacientes"]], [3])
        self.assertEqual(self.req("GET", "/paciente/3", user="emp").status_code, 200)
        self.assertEqual(self.req("PUT", "/paciente/3/validacion", user="emp").json["estado_validacion"], "validado")
        res = self.req("PUT", "/paciente/1/acceso", user="emp",
                       json={"estado_acceso": "suspendido", "motivo_suspension": "sesiones_impagas"})
        self.assertEqual((res.status_code, res.json["estado_acceso"]), (200, "suspendido"))
        self.assertEqual(self.req("PUT", "/paciente/1/acceso", user="emp", json={"estado_acceso": "activo"}).status_code, 200)

    def test_asigna_y_ve_turnos(self):
        res = self.req("POST", "/turnos", user="emp", json={"paciente_id": 1, "fecha": "2027-02-02"})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(self.req("GET", "/turnos", user="emp").json["total"], 1)
        self.assertEqual(self.req("PUT", f"/turno/{res.json['id']}", user="emp", json={"fecha": "2027-02-03"}).status_code, 200)

    def test_no_ve_ni_toca_datos_clinicos(self):
        for path in ["/fichas", "/planes", "/notas", "/planes_ejercicio"]:
            with self.subTest(path=path):
                res = self.req("GET", path, user="emp")
                self.assertEqual((res.status_code, res.json["total"]), (200, 0))
        for path in ["/ficha/1", "/plan/1", "/nota/1"]:
            with self.subTest(path=path):
                self.assertEqual(self.req("GET", path, user="emp").status_code, 404)
        for method, path, body in [("POST", "/fichas", {"paciente_id": 1}), ("PUT", "/ficha/1", {}),
                                   ("POST", "/planes", {"ficha_id": 1}), ("POST", "/notas", {"plan_id": 1}),
                                   ("PUT", "/paciente/1", {"estado_validacion": "validado"}),
                                   ("GET", "/profesionales", None), ("GET", "/empleados", None),
                                   ("GET", "/ia/especialidad-demandada", None), ("GET", "/usuarios", None)]:
            with self.subTest(method=method, path=path):
                self.assertEqual(self.req(method, path, user="emp", json=body).status_code, 403)

    def test_otros_roles_no_validan(self):
        for user in (2, 4):  # profesional y paciente
            self.assertEqual(self.req("PUT", "/paciente/3/validacion", user=user).status_code, 403)
            self.assertEqual(self.req("POST", "/turnos", user=user, json={"paciente_id": 1, "fecha": "2027-02-02"}).status_code, 403)

    def test_admin_gestiona_empleados(self):
        datos = {"nombre": "Nueva Recepción", "email": "nueva@example.test", "telefono": "261", "dni": "60000002",
                 "contrasena": "clave-segura"}
        res = self.req("POST", "/empleados", json=datos)
        self.assertEqual(res.status_code, 201)
        emp_id = res.json["id"]
        usuario = db.session.get(UsuarioModel, res.json["usuario"]["id"])
        self.assertEqual(usuario.rol, "empleado")
        self.assertNotEqual(usuario.contrasena, "clave-segura")  # se guarda el hash
        self.assertEqual(self.req("POST", "/empleados", json=datos).status_code, 409)
        self.assertEqual(self.req("POST", "/empleados", json={"nombre": "x"}).status_code, 400)
        res = self.req("GET", "/empleados?q=nueva")
        self.assertEqual([e["id"] for e in res.json["empleados"]], [emp_id])
        self.assertEqual(self.req("PUT", f"/empleado/{emp_id}", json={"telefono": "262"}).json["usuario"]["telefono"], "262")
        self.assertEqual(self.req("DELETE", f"/empleado/{emp_id}").status_code, 200)
        self.assertIsNone(db.session.get(EmpleadoModel, emp_id))
        self.assertIsNone(db.session.query(UsuarioModel).filter_by(email="nueva@example.test").first())

    def test_registro_de_empleado_solo_por_admin(self):
        datos = {"rol": "empleado", "nombre": "R", "email": "r@example.test", "telefono": "1", "dni": "60000003",
                 "contrasena": "x"}
        self.assertEqual(self.client.post("/auth/register", json=datos).status_code, 401)
        self.assertEqual(self.req("POST", "/auth/register", user=4, json=datos).status_code, 403)
        res = self.req("POST", "/auth/register", json=datos)
        self.assertEqual((res.status_code, res.json["rol"]), (201, "empleado"))


class EmpleadoMigrationTests(unittest.TestCase):
    def test_crea_la_tabla_empleado_en_una_base_existente_sin_tocar_datos(self):
        with tempfile.TemporaryDirectory() as tmp, \
                patch.dict(os.environ, {"DATABASE_PATH": tmp, "DATABASE_NAME": "vieja.sqlite"}):
            app = create_app()
            with app.app_context():
                db.create_all()
                db.session.add(UsuarioModel(nombre="A", email="a@example.test", dni="1", telefono="0", contrasena="x"))
                db.session.commit()
                with db.engine.begin() as conn:
                    conn.execute(text("DROP TABLE empleado"))
                self.assertNotIn("empleado", inspect(db.engine).get_table_names())
                run_migrations(db)
                run_migrations(db)  # idempotente
                self.assertIn("empleado", inspect(db.engine).get_table_names())
                self.assertEqual(db.session.query(UsuarioModel).count(), 1)
                db.session.remove()
                db.engine.dispose()


if __name__ == "__main__":
    unittest.main()
