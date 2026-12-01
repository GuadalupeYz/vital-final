"""Pruebas de las historias de usuario completadas (estados, bloqueo, profesionales, planes, IA, etc.).
Cada prueba usa su propia SQLite en TemporaryDirectory; nunca se toca DB/app_database.
Ejecutar desde backend: python -m unittest discover -s tests -v
"""
import json
import os
import secrets
import tempfile
import unittest
from datetime import date, timedelta
from unittest.mock import patch, MagicMock

from flask_jwt_extended import create_access_token
from sqlalchemy import text

from main import create_app, db
from main.migrations import run_migrations
from main.models import (
    UsuarioModel, AdminModel, PacienteModel, ProfesionalModel, EspecialidadModel, FichaModel, PlanModel,
    NotaModel, EjercicioModel, PlanEjercicioModel, NotificacionModel,
)
from main.utils import mail as mail_utils

REAL_SEND_MAIL = mail_utils.send_mail
NO_LLM = {"GEMINI_API_KEY": "", "LLM_BASE_URL": "", "LLM_MODEL": ""}
LLM_ENV = {"GEMINI_API_KEY": "k", "LLM_BASE_URL": "http://llm.invalid/v1", "LLM_MODEL": "m"}
CLINICAL_GETS = ["/planes", "/plan/1", "/planes_ejercicio", "/plan_ejercicio/1", "/fichas", "/ficha/1", "/notas", "/nota/1"]


class BaseCase(unittest.TestCase):
    """Usuarios: 1 admin | 2 profesional A (Traumatología) | 3 profesional B (Postural) | 4 paciente validado |
    5 paciente validado (ficha con B) | 6 paciente en espera | 7 paciente suspendido | 8 profesional suspendido."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="tp-features-")
        self.env = patch.dict(os.environ, {"DATABASE_PATH": self.tmp.name, "DATABASE_NAME": "test.sqlite"})
        self.env.start()
        self.app = create_app()
        self.app.config.update(TESTING=False, PROPAGATE_EXCEPTIONS=False, MAIL_SUPPRESS_SEND=True,
                               JWT_SECRET_KEY=secrets.token_urlsafe(48))
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        self.users = {}
        spec = [("admin", None), ("profesional", {"Traumatología"}), ("profesional", {"Postural"}),
                ("paciente", ("validado", "activo", None)), ("paciente", ("validado", "activo", None)),
                ("paciente", ("espera_validacion", "activo", None)),
                ("paciente", ("validado", "suspendido", "sesiones_impagas")),
                ("profesional", {"Neurológica"})]
        for n, (rol, extra) in enumerate(spec, 1):
            u = UsuarioModel(nombre=f"Usuario {n}", email=f"u{n}@example.test", dni=str(70000000 + n),
                             telefono="00000000", contrasena="solo-test")  # texto plano heredado
            db.session.add(u)
            db.session.flush()
            if rol == "admin":
                db.session.add(AdminModel(usuario_id=u.id))
            elif rol == "profesional":
                p = ProfesionalModel(usuario_id=u.id, tipo="kinesiologo", estado="suspendido" if n == 8 else "activo")
                p.especialidades.append(EspecialidadModel(nombre=next(iter(extra)), descripcion="Desc"))
                db.session.add(p)
            else:
                db.session.add(PacienteModel(usuario_id=u.id, estado_validacion=extra[0], estado_acceso=extra[1],
                                             motivo_suspension=extra[2]))
            self.users[n] = u
        db.session.flush()
        for pac, prof in [(1, 1), (2, 2), (4, 1)]:
            db.session.add(FichaModel(paciente_id=pac, profesional_id=prof, diagnostico="Dx", motivo_consulta="M", antecedentes="A"))
        db.session.add(EjercicioModel(nombre="Ej1", descripcion="d", instrucciones="Hacer 1", imagen_url="https://example.test/1.png"))
        db.session.add(EjercicioModel(nombre="Ej2", descripcion="d", instrucciones="Hacer 2", imagen_url="https://example.test/2.png"))
        db.session.flush()
        hoy = date.today()
        for ficha_id, inicio in [(1, hoy - timedelta(days=30)), (1, hoy - timedelta(days=5)), (2, hoy - timedelta(days=10)), (3, hoy - timedelta(days=3))]:
            db.session.add(PlanModel(ficha_id=ficha_id, nombre=f"Plan {ficha_id}", descripcion="d", duracion_semanas=2,
                                     fecha_inicio=inicio, fecha_fin=inicio + timedelta(days=14), activo=True))
        db.session.flush()
        db.session.add(PlanEjercicioModel(plan_id=1, ejercicio_id=1, series=3, repeticiones=10))
        db.session.add(NotaModel(plan_id=1, fecha=hoy, contenido="Nota", progreso="mejora"))
        db.session.commit()
        self.tokens = {n: create_access_token(identity=u.id) for n, u in self.users.items()}
        self.client = self.app.test_client()
        self.mail = patch("main.utils.mail.send_mail")
        self.send_mail = self.mail.start()
        self.send_mail.return_value = True

    def tearDown(self):
        self.mail.stop()
        db.session.remove()
        db.engine.dispose()
        self.ctx.pop()
        self.env.stop()
        self.tmp.cleanup()

    def req(self, method, path, user=1, **kwargs):
        headers = {"Authorization": "Bearer " + self.tokens[user]} if user else {}
        headers.update(kwargs.pop("headers", {}))
        return self.client.open(path, method=method, headers=headers, **kwargs)

    def login(self, n, password="solo-test"):
        return self.client.post("/auth/login", json={"email": f"u{n}@example.test", "contrasena": password})


class AccessAndStatesTests(BaseCase):
    def test_blocked_patients_get_403_with_reason_on_clinical_endpoints(self):
        for user, motivo, motivo_susp in [(6, "pendiente_validacion", None), (7, "suspendido", "sesiones_impagas")]:
            for path in CLINICAL_GETS:
                with self.subTest(user=user, path=path):
                    res = self.req("GET", path, user=user)
                    self.assertEqual(res.status_code, 403)
                    self.assertEqual(res.json["motivo"], motivo)
                    self.assertEqual(res.json["motivo_suspension"], motivo_susp)
                    self.assertIn("message", res.json)
        for path in CLINICAL_GETS:
            self.assertEqual(self.req("GET", path, user=4).status_code, 200)

    def test_blocked_patients_can_login_and_see_their_state(self):
        for user, validacion, acceso in [(6, "espera_validacion", "activo"), (7, "validado", "suspendido")]:
            res = self.login(user)
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json["usuario"]["estado_validacion"], validacion)
            self.assertEqual(res.json["usuario"]["estado_acceso"], acceso)
            token = res.json["access_token"]
            me = self.client.get("/auth/me", headers={"Authorization": "Bearer " + token})
            self.assertEqual(me.status_code, 200)
            self.assertEqual(me.json["rol"], "paciente")
            self.assertEqual(me.json["paciente"]["estado_acceso"], acceso)
            self.assertIsNotNone(me.json["paciente"]["bloqueo"])
            self.assertEqual(self.req("GET", f"/usuario/{user}", user=user).json["estado_acceso"], acceso)

    def test_auth_me_for_each_role(self):
        self.assertEqual(self.req("GET", "/auth/me", user=1).json["rol"], "admin")
        me = self.req("GET", "/auth/me", user=2).json
        self.assertEqual(me["rol"], "profesional")
        self.assertEqual(me["profesional"]["tipo"], "kinesiologo")
        self.assertEqual(me["profesional"]["especialidades"][0]["nombre"], "Traumatología")
        self.assertNotIn("contrasena", me["usuario"])
        self.assertEqual(self.client.get("/auth/me").status_code, 401)

    def test_patient_state_endpoints(self):
        # validación: solo admin
        self.assertEqual(self.req("PUT", "/paciente/3/validacion", user=2).status_code, 403)
        self.assertEqual(self.req("PUT", "/paciente/3/validacion", user=6).status_code, 403)
        res = self.req("PUT", "/paciente/3/validacion")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json["estado_validacion"], "validado")
        self.assertEqual(self.req("GET", "/planes", user=6).status_code, 200)
        # acceso: admin o profesional con ficha del paciente
        body = {"estado_acceso": "suspendido", "motivo_suspension": "alta_pendiente"}
        self.assertEqual(self.req("PUT", "/paciente/1/acceso", user=2, json=body).status_code, 200)
        self.assertEqual(self.req("GET", "/planes", user=4).json["motivo"], "suspendido")
        self.assertEqual(self.req("PUT", "/paciente/2/acceso", user=2, json=body).status_code, 403)
        self.assertEqual(self.req("PUT", "/paciente/1/acceso", user=4, json=body).status_code, 403)
        res = self.req("PUT", "/paciente/1/acceso", user=1, json={"estado_acceso": "activo", "motivo_suspension": "x"})
        self.assertEqual((res.status_code, res.json["estado_acceso"], res.json["motivo_suspension"]), (200, "activo", None))
        for bad in [{"estado_acceso": "otro"}, {}, {"estado_acceso": "suspendido", "motivo_suspension": "x" * 101}]:
            self.assertEqual(self.req("PUT", "/paciente/1/acceso", user=1, json=bad).status_code, 400)
        # valores inválidos en el PUT genérico
        self.assertEqual(self.req("PUT", "/paciente/1", json={"estado_validacion": "pendiente"}).status_code, 400)
        self.assertEqual(self.req("PUT", "/paciente/1", json={"usuario_id": 3}).status_code, 400)

    def test_patient_listing_filters_and_professional_scope(self):
        res = self.req("GET", "/pacientes", user=1, query_string={"estado_acceso": "suspendido"})
        self.assertEqual([p["id"] for p in res.json["pacientes"]], [4])
        first = res.json["pacientes"][0]
        for key in ("nombre", "email", "telefono", "dni"):
            self.assertIn(key, first["usuario"])
        self.assertEqual(self.req("GET", "/pacientes", query_string={"q": "Usuario 6"}).json["total"], 1)
        self.assertEqual(self.req("GET", "/pacientes", query_string={"q": "70000005"}).json["total"], 1)
        self.assertEqual(self.req("GET", "/pacientes", query_string={"estado_validacion": "espera_validacion"}).json["total"], 1)
        # el profesional ve a los validados y a los suyos, no a los pacientes en espera
        res = self.req("GET", "/pacientes", user=2)
        self.assertEqual(sorted(p["id"] for p in res.json["pacientes"]), [1, 2, 4])
        res = self.req("GET", "/pacientes", user=2, query_string={"mios": "1"})
        self.assertEqual(sorted(p["id"] for p in res.json["pacientes"]), [1, 4])
        self.assertEqual(self.req("GET", "/pacientes", user=4).status_code, 403)


class ProfessionalTests(BaseCase):
    def test_suspended_professional_cannot_login_or_use_old_token(self):
        res = self.login(8)
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.json["message"], "Cuenta suspendida")
        for path in ["/fichas", "/planes", "/auth/me", "/ejercicios"]:
            res = self.req("GET", path, user=8)
            self.assertEqual(res.status_code, 403, path)
            self.assertEqual(res.json["message"], "Cuenta suspendida")
        # con contraseña incorrecta sigue siendo 401 (no revela el estado)
        self.assertEqual(self.login(8, "mala").status_code, 401)

    def test_professional_creates_ficha_for_validated_patients_only(self):
        body = {"paciente_id": 5 - 3, "profesional_id": 2, "diagnostico": "Dx nuevo", "motivo_consulta": "Motivo", "antecedentes": "Ninguno"}
        res = self.req("POST", "/fichas", user=2, json=body)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json["profesional"]["id"], 1)  # forzado al profesional autenticado
        self.assertEqual(res.json["paciente_nombre"], "Usuario 5")
        self.assertEqual(res.json["profesional_nombre"], "Usuario 2")
        for paciente_id in (3, 4):  # 3 en espera de validación; 4 suspendido pero validado
            res = self.req("POST", "/fichas", user=2, json={**body, "paciente_id": paciente_id})
            self.assertEqual(res.status_code, 400 if paciente_id == 3 else 201)
        self.assertEqual(self.req("POST", "/fichas", user=4, json=body).status_code, 403)
        self.assertEqual(self.req("POST", "/fichas", user=2, json={**body, "diagnostico": ""}).status_code, 400)
        # el administrador debe indicar el profesional
        self.assertEqual(self.req("POST", "/fichas", user=1, json={**body, "profesional_id": None}).status_code, 400)
        self.assertEqual(self.req("POST", "/fichas", user=1, json={**body, "profesional_id": 2}).json["profesional"]["id"], 2)

    def test_professional_edits_own_fichas_only(self):
        self.assertEqual(self.req("PUT", "/ficha/1", user=2, json={"diagnostico": "Editado"}).json["diagnostico"], "Editado")
        self.assertEqual(self.req("PUT", "/ficha/2", user=2, json={"diagnostico": "Ajena"}).status_code, 403)
        self.assertEqual(self.req("PUT", "/ficha/1", user=2, json={"profesional_id": 2}).status_code, 400)
        self.assertEqual(self.req("DELETE", "/ficha/1", user=2).status_code, 403)
        self.assertEqual(self.req("PUT", "/ficha/2", user=1, json={"estado": "cerrada"}).status_code, 200)
        self.assertEqual(self.req("DELETE", "/ficha/2", user=1).status_code, 200)

    def test_fichas_filters_include_names(self):
        res = self.req("GET", "/fichas", user=1, query_string={"profesional_id": 1, "per_page": 20})
        self.assertEqual(res.json["total"], 2)
        self.assertEqual(res.json["fichas"][0]["profesional_nombre"], "Usuario 2")
        self.assertEqual(self.req("GET", "/fichas", query_string={"paciente_id": 2}).json["total"], 1)
        self.assertEqual(self.req("GET", "/fichas", query_string={"estado": "cerrada"}).json["total"], 0)

    def test_professional_plans_routines_and_notes_on_own_fichas(self):
        hoy = date.today()
        body = {"ficha_id": 1, "nombre": "Nuevo plan", "descripcion": "Desc", "duracion_semanas": 2,
                "fecha_inicio": hoy.isoformat(), "ejercicios": [{"ejercicio_id": 1, "series": 3, "repeticiones": 8}]}
        res = self.req("POST", "/planes", user=2, json=body)
        self.assertEqual(res.status_code, 201)
        plan_id = res.json["id"]
        self.assertEqual(res.json["fecha_fin_iso"], (hoy + timedelta(weeks=2)).isoformat())
        self.assertEqual(res.json["ejercicios"][0]["nombre"], "Ej1")
        self.assertEqual(res.json["profesional"]["nombre"], "Usuario 2")
        self.assertEqual(res.json["especialidad"], "Traumatología")
        self.assertEqual(res.json["email"], {"enviado": True, "motivo": None})
        # ajeno: 403 (profesional B sobre ficha de A) y paciente
        self.assertEqual(self.req("POST", "/planes", user=3, json=body).status_code, 403)
        self.assertEqual(self.req("POST", "/planes", user=4, json=body).status_code, 403)
        # PUT / DELETE
        self.assertEqual(self.req("PUT", f"/plan/{plan_id}", user=2, json={"nombre": "Renombrado"}).json["nombre"], "Renombrado")
        self.assertEqual(self.req("PUT", f"/plan/{plan_id}", user=3, json={"nombre": "x"}).status_code, 403)
        self.assertEqual(self.req("PUT", "/plan/3", user=2, json={"nombre": "x"}).status_code, 403)
        self.assertEqual(self.req("DELETE", "/plan/3", user=2).status_code, 403)
        self.assertEqual(self.req("PUT", f"/plan/{plan_id}", user=2, json={"fecha_inicio": "no-es-fecha"}).status_code, 400)
        self.assertEqual(self.req("PUT", f"/plan/{plan_id}", user=2, json={"ficha_id": 2}).status_code, 400)
        # rutinas
        res = self.req("POST", "/planes_ejercicio", user=2, json={"plan_id": plan_id, "ejercicio_id": 2, "series": 2, "repeticiones": 5})
        self.assertEqual(res.status_code, 201)
        pe_id = res.json["id"]
        self.assertEqual(self.req("POST", "/planes_ejercicio", user=2, json={"plan_id": 3, "ejercicio_id": 2, "series": 2, "repeticiones": 5}).status_code, 403)
        self.assertEqual(self.req("PUT", f"/plan_ejercicio/{pe_id}", user=2, json={"series": 4}).json["series"], 4)
        self.assertEqual(self.req("PUT", f"/plan_ejercicio/{pe_id}", user=3, json={"series": 9}).status_code, 403)
        self.assertEqual(self.req("PUT", f"/plan_ejercicio/{pe_id}", user=2, json={"series": 0}).status_code, 400)
        self.assertEqual(self.req("DELETE", f"/plan_ejercicio/{pe_id}", user=3).status_code, 403)
        self.assertEqual(self.req("DELETE", f"/plan_ejercicio/{pe_id}", user=2).status_code, 200)
        # notas
        res = self.req("POST", "/notas", user=2, json={"plan_id": plan_id, "fecha": hoy.isoformat(), "contenido": "Sesión 1", "progreso": "mejora"})
        self.assertEqual(res.status_code, 201)
        nota_id = res.json["id"]
        self.assertEqual(self.req("POST", "/notas", user=3, json={"plan_id": plan_id, "contenido": "x"}).status_code, 403)
        self.assertEqual(self.req("POST", "/notas", user=2, json={"plan_id": plan_id, "contenido": "x", "progreso": "genial"}).status_code, 400)
        self.assertEqual(self.req("POST", "/notas", user=2, json={"plan_id": plan_id, "contenido": ""}).status_code, 400)
        self.assertEqual(self.req("PUT", f"/nota/{nota_id}", user=2, json={"contenido": "Editada"}).json["contenido"], "Editada")
        self.assertEqual(self.req("PUT", f"/nota/{nota_id}", user=3, json={"contenido": "x"}).status_code, 403)
        self.assertEqual(self.req("DELETE", f"/nota/{nota_id}", user=3).status_code, 403)
        self.assertEqual(self.req("DELETE", f"/nota/{nota_id}", user=2).status_code, 200)
        self.assertEqual(self.req("DELETE", f"/plan/{plan_id}", user=2).status_code, 200)
        # admin puede todo
        self.assertEqual(self.req("PUT", "/plan/3", user=1, json={"activo": False}).json["activo"], False)

    def test_notes_filter_by_plan_and_sorted_desc(self):
        hoy = date.today()
        for dias in (5, 1, 3):
            self.req("POST", "/notas", user=2, json={"plan_id": 1, "fecha": (hoy - timedelta(days=dias)).isoformat(), "contenido": f"n{dias}"})
        self.req("POST", "/notas", user=3, json={"plan_id": 3, "contenido": "otro plan"})
        res = self.req("GET", "/notas", user=1, query_string={"plan_id": 1, "per_page": 20})
        fechas = [n["fecha_iso"] for n in res.json["notas"]]
        self.assertEqual(fechas, sorted(fechas, reverse=True))
        self.assertEqual(res.json["total"], 4)

    def test_admin_creates_professional_in_one_call(self):
        body = {"nombre": "Nuevo Pro", "email": "nuevo.pro@example.test", "telefono": "123", "dni": "30111222",
                "contrasena": "clave-segura", "tipo": "entrenador", "especialidades": ["Deportología", "Postural"]}
        self.assertEqual(self.req("POST", "/profesionales", user=2, json=body).status_code, 403)
        res = self.req("POST", "/profesionales", json=body)
        self.assertEqual(res.status_code, 201)
        pro = res.json
        self.assertEqual((pro["nombre"], pro["email"], pro["tipo"], pro["estado"]), ("Nuevo Pro", "nuevo.pro@example.test", "entrenador", "activo"))
        self.assertEqual([e["nombre"] for e in pro["especialidades"]], ["Deportología", "Postural"])
        # puede loguear y la contraseña quedó hasheada
        res = self.client.post("/auth/login", json={"email": "nuevo.pro@example.test", "contrasena": "clave-segura"})
        self.assertEqual((res.status_code, res.json["rol"]), (200, "profesional"))
        self.assertTrue(db.session.query(UsuarioModel).filter_by(email="nuevo.pro@example.test").one().contrasena.startswith(("scrypt:", "pbkdf2:")))
        # duplicados y validaciones
        self.assertEqual(self.req("POST", "/profesionales", json={**body, "dni": "1"}).status_code, 409)
        self.assertEqual(self.req("POST", "/profesionales", json={**body, "email": "otro@example.test"}).status_code, 409)
        self.assertEqual(self.req("POST", "/profesionales", json={**body, "email": "a@example.test", "dni": "2", "tipo": "medico"}).status_code, 400)
        self.assertEqual(self.req("POST", "/profesionales", json={"nombre": "X"}).status_code, 400)
        # PUT con whitelist
        pid = pro["id"]
        res = self.req("PUT", f"/profesional/{pid}", json={"nombre": "Renombrado", "tipo": "kinesiologo", "estado": "suspendido", "especialidades": ["Postural"]})
        self.assertEqual(res.status_code, 200)
        self.assertEqual((res.json["nombre"], res.json["tipo"], res.json["estado"]), ("Renombrado", "kinesiologo", "suspendido"))
        self.assertEqual([e["nombre"] for e in res.json["especialidades"]], ["Postural"])
        self.assertEqual(self.req("PUT", f"/profesional/{pid}", json={"usuario_id": 1}).status_code, 400)
        self.assertEqual(self.req("PUT", f"/profesional/{pid}", json={"estado": "otro"}).status_code, 400)
        self.assertEqual(self.req("PUT", f"/profesional/{pid}", json={"email": "u1@example.test"}).status_code, 409)
        listado = self.req("GET", "/profesionales", query_string={"tipo": "kinesiologo", "per_page": 20}).json
        self.assertTrue(all(p["tipo"] == "kinesiologo" for p in listado["profesionales"]))
        for key in ("nombre", "email", "tipo", "estado", "especialidades"):
            self.assertIn(key, listado["profesionales"][0])

    def test_public_staff_is_open_grouped_and_has_no_sensitive_data(self):
        res = self.client.get("/public/staff")
        self.assertEqual(res.status_code, 200)
        grupos = {g["especialidad"]: g["profesionales"] for g in res.json}
        self.assertEqual(set(grupos), {"Traumatología", "Postural"})  # el suspendido (Neurológica) no figura
        profesional = grupos["Traumatología"][0]
        self.assertEqual(set(profesional) - {"descripcion"}, {"id", "nombre", "tipo"})
        raw = res.get_data(as_text=True)
        for secreto in ("@example.test", "70000002", "00000000", "contrasena"):
            self.assertNotIn(secreto, raw)


class PlansAndEmailTests(BaseCase):
    def test_plans_are_sorted_by_start_date_then_id_desc_and_filtered(self):
        hoy = date.today()
        db.session.add(PlanModel(ficha_id=1, nombre="Empate", descripcion="d", duracion_semanas=1, fecha_inicio=hoy - timedelta(days=5),
                                 fecha_fin=hoy, activo=True))
        db.session.commit()
        res = self.req("GET", "/planes", user=4)
        ids = [p["id"] for p in res.json["planes"]]
        self.assertEqual(ids, [5, 2, 1])  # 5 y 2 empatan en fecha: id desc; 1 es el más antiguo
        self.assertEqual(self.req("GET", "/planes", user=1, query_string={"ficha_id": 2}).json["total"], 1)
        self.assertEqual(self.req("GET", "/planes", user=1, query_string={"paciente_id": 2}).json["planes"][0]["id"], 3)
        plan = res.json["planes"][2]
        self.assertEqual(plan["ejercicios"][0]["instrucciones"], "Hacer 1")
        self.assertIn("imagen_url", plan["ejercicios"][0])

    def test_plan_date_validation(self):
        body = {"ficha_id": 1, "nombre": "P", "descripcion": "d", "duracion_semanas": 1, "fecha_inicio": "2026-02-30"}
        for bad in ("2026-02-30", "31/12/2026", "mañana", 123):
            self.assertEqual(self.req("POST", "/planes", user=2, json={**body, "fecha_inicio": bad}).status_code, 400)
        self.assertEqual(self.req("POST", "/planes", user=2, json={**body, "fecha_inicio": "2026-03-01", "fecha_fin": "2026-01-01"}).status_code, 400)
        self.assertEqual(self.req("POST", "/planes", user=2, json={**body, "fecha_inicio": "2026-03-01", "ejercicios": [{"ejercicio_id": 99, "series": 1, "repeticiones": 1}]}).status_code, 400)
        self.assertEqual(self.req("POST", "/planes", user=2, json={**body, "fecha_inicio": "2026-03-01"}).status_code, 201)
        self.assertEqual(db.session.query(PlanModel).count(), 5)  # los 400 no dejaron planes a medias

    def test_plan_email_on_demand_notifies_patient(self):
        res = self.req("POST", "/plan/1/enviar-email", user=2)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json["enviado"])
        kwargs = self.send_mail.call_args.kwargs
        self.assertEqual(kwargs["to"], "u4@example.test")
        self.assertEqual(kwargs["template"], "mail/plan")
        self.assertEqual(kwargs["ejercicios"][0]["nombre"], "Ej1")
        notifs = db.session.query(NotificacionModel).filter_by(usuario_id=4).all()
        self.assertEqual([n.tipo for n in notifs], ["plan"])
        # permisos
        self.assertEqual(self.req("POST", "/plan/1/enviar-email", user=3).status_code, 403)
        self.assertEqual(self.req("POST", "/plan/1/enviar-email", user=4).status_code, 403)
        self.assertEqual(self.req("POST", "/plan/1/enviar-email", user=1).status_code, 200)
        self.assertEqual(self.req("POST", "/plan/999/enviar-email", user=1).status_code, 404)

    def test_plan_email_not_sent_to_suspended_or_unvalidated_patients(self):
        self.send_mail.reset_mock()
        res = self.req("POST", "/plan/4/enviar-email", user=2)  # ficha 3: paciente suspendido
        self.assertEqual((res.status_code, res.json["motivo"]), (409, "suspendido"))
        paciente = db.session.get(PacienteModel, 1)
        paciente.estado_validacion = "espera_validacion"
        db.session.commit()
        res = self.req("POST", "/plan/1/enviar-email", user=2)
        self.assertEqual((res.status_code, res.json["motivo"]), (409, "pendiente_validacion"))
        # al crear un plan tampoco se envía, pero el plan se crea
        res = self.req("POST", "/planes", user=2, json={"ficha_id": 1, "nombre": "P", "duracion_semanas": 1, "fecha_inicio": date.today().isoformat()})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json["email"], {"enviado": False, "motivo": "pendiente_validacion"})
        self.send_mail.assert_not_called()
        self.assertEqual(db.session.query(NotificacionModel).count(), 0)

    def test_plan_email_in_demo_mode_renders_template_and_reports_ok(self):
        with patch("main.utils.mail.send_mail", REAL_SEND_MAIL), patch("main.utils.mail.mail") as smtp:
            res = self.req("POST", "/plan/1/enviar-email", user=2)
            self.assertEqual(res.status_code, 200)
            smtp.send.assert_not_called()  # MAIL_SUPPRESS_SEND: se registra en el log pero no se envía
        self.assertEqual(db.session.query(NotificacionModel).filter_by(usuario_id=4).count(), 1)

    def test_plan_email_template_content(self):
        with self.app.test_request_context():
            from flask import render_template
            plan = db.session.get(PlanModel, 1)
            html = render_template("mail/plan.html", paciente_nombre="Ana", profesional_nombre="Dr X", especialidad="Postural",
                                   plan=plan, ejercicios=plan.ejercicios_json(), fecha_inicio="01/01/2026", fecha_fin="15/01/2026")
        for fragment in ("Ana", "Dr X", "Plan 1", "Ej1", "3 series x 10 repeticiones", "Hacer 1"):
            self.assertIn(fragment, html)


class IATests(BaseCase):
    PATHS = ["/ia/especialidad-demandada", "/ia/pacientes-estancados", "/ia/informe-profesionales"]

    def test_requires_token_and_admin_role(self):
        for path in self.PATHS:
            self.assertEqual(self.client.get(path).status_code, 401)
            for user in (2, 4):
                self.assertEqual(self.req("GET", path, user=user).status_code, 403)

    def test_local_summary_without_llm_config(self):
        with patch.dict(os.environ, NO_LLM), patch("main.resources.ia.get_llm_client") as client:
            for path in self.PATHS:
                res = self.req("GET", path)
                self.assertEqual(res.status_code, 200, path)
                self.assertEqual(res.json["fuente"], "local")
                self.assertIsInstance(res.json["resumen"], str)
                self.assertTrue(res.json["resumen"])
                self.assertIn("datos", res.json)
            client.assert_not_called()

    def test_metrics_values(self):
        with patch.dict(os.environ, NO_LLM):
            datos = self.req("GET", "/ia/especialidad-demandada").json["datos"]
            self.assertEqual(datos["mas_demandada"], "Traumatología")
            self.assertEqual(datos["especialidades"][0]["fichas"], 2)
            self.assertEqual(datos["total_fichas"], 3)
            informe = self.req("GET", "/ia/informe-profesionales").json["datos"]
            self.assertEqual(informe["mes"], date.today().strftime("%Y-%m"))
            self.assertEqual(informe["totales"]["fichas_nuevas"], 3)
            self.assertEqual(informe["totales"]["planes_creados"], 4)
            antiguo = self.req("GET", "/ia/informe-profesionales?mes=2020-01").json["datos"]
            self.assertEqual(antiguo["totales"]["fichas_nuevas"], 0)

    def test_stalled_patients_by_days_and_by_progress(self):
        hoy = date.today()
        # paciente 5 (ficha 2, plan 3): plan iniciado hace 10 días y sin notas -> estancado con dias=7
        with patch.dict(os.environ, NO_LLM):
            d7 = self.req("GET", "/ia/pacientes-estancados?dias=7").json["datos"]
            self.assertEqual([p["paciente_id"] for p in d7["pacientes"]], [2])
            self.assertEqual(d7["pacientes"][0]["motivos"], ["sin_notas_recientes"])
            self.assertEqual(self.req("GET", "/ia/pacientes-estancados?dias=14").json["datos"]["cantidad_estancados"], 0)
            # 3 últimas notas sin mejora -> estancado aunque sean recientes
            for dias, progreso in ((3, "estable"), (2, "empeora"), (1, "estable")):
                db.session.add(NotaModel(plan_id=3, fecha=hoy - timedelta(days=dias), contenido="n", progreso=progreso))
            db.session.commit()
            datos = self.req("GET", "/ia/pacientes-estancados?dias=14").json["datos"]
            self.assertEqual([(p["paciente_id"], p["motivos"]) for p in datos["pacientes"]], [(2, ["sin_mejora_ultimas_3_notas"])])
            for bad in ("0", "abc", "400"):
                self.assertEqual(self.req("GET", f"/ia/pacientes-estancados?dias={bad}").status_code, 400)
            self.assertEqual(self.req("GET", "/ia/informe-profesionales?mes=2026-13").status_code, 400)

    def test_llm_summary_receives_only_aggregated_metrics(self):
        fake = MagicMock()
        fake.chat.completions.create.return_value.choices = [
            MagicMock(message=MagicMock(content=json.dumps({"resumen": "Resumen del modelo."})))]
        with patch.dict(os.environ, LLM_ENV), patch("main.resources.ia.get_llm_client", return_value=fake):
            res = self.req("GET", "/ia/pacientes-estancados?dias=7")
        self.assertEqual((res.json["fuente"], res.json["resumen"]), ("llm", "Resumen del modelo."))
        prompt = json.dumps(fake.chat.completions.create.call_args.kwargs["messages"], ensure_ascii=False)
        for privado in ("Usuario 5", "u5@example.test", "70000005", "Dx"):
            self.assertNotIn(privado, prompt)
        self.assertIn("U. 5.", prompt)  # iniciales
        # modo JSON forzado (TP-IA punto 3)
        self.assertEqual(fake.chat.completions.create.call_args.kwargs["response_format"], {"type": "json_object"})

    def test_llm_answer_that_is_not_the_expected_json_falls_back_to_local(self):
        for content in ("texto suelto, no JSON", "[1, 2]", json.dumps({"otro": "x"}), json.dumps({"resumen": "  "}), None):
            fake = MagicMock()
            fake.chat.completions.create.return_value.choices = [MagicMock(message=MagicMock(content=content))]
            with self.subTest(content=content), patch.dict(os.environ, LLM_ENV), \
                    patch("main.resources.ia.get_llm_client", return_value=fake):
                res = self.req("GET", "/ia/especialidad-demandada")
                self.assertEqual((res.status_code, res.json["fuente"]), (200, "local"))
                self.assertTrue(res.json["resumen"])

    def test_llm_failure_falls_back_to_local_without_leaking_error(self):
        fake = MagicMock()
        fake.chat.completions.create.side_effect = RuntimeError("secreto-interno http://llm.invalid")
        with patch.dict(os.environ, LLM_ENV), patch("main.resources.ia.get_llm_client", return_value=fake):
            for path in self.PATHS:
                res = self.req("GET", path)
                self.assertEqual((res.status_code, res.json["fuente"]), (200, "local"))
                self.assertNotIn("secreto-interno", res.get_data(as_text=True))


class AuthAndSecurityTests(BaseCase):
    def test_login_requires_json_and_fields(self):
        self.assertEqual(self.client.post("/auth/login").status_code, 400)
        self.assertEqual(self.client.post("/auth/login", data="no json", content_type="text/plain").status_code, 400)
        self.assertEqual(self.client.post("/auth/login", data="{", content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post("/auth/login", json={"email": "u1@example.test"}).status_code, 400)
        self.assertEqual(self.client.post("/auth/login", json=[1]).status_code, 400)

    def test_legacy_plaintext_password_is_migrated_to_hash_on_first_login(self):
        usuario = db.session.get(UsuarioModel, 1)
        self.assertEqual(usuario.contrasena, "solo-test")
        self.assertEqual(self.login(1, "incorrecta").status_code, 401)
        db.session.refresh(usuario)
        self.assertEqual(usuario.contrasena, "solo-test")  # un intento fallido no migra
        self.assertEqual(self.login(1).status_code, 200)
        db.session.refresh(usuario)
        self.assertTrue(usuario.contrasena.startswith(("scrypt:", "pbkdf2:")))
        self.assertNotIn("solo-test", usuario.contrasena)
        self.assertEqual(self.login(1).status_code, 200)
        self.assertEqual(self.login(1, "incorrecta").status_code, 401)

    def test_password_changes_are_hashed(self):
        self.assertEqual(self.req("PUT", "/usuario/4", user=4, json={"contrasena": "nueva-clave"}).status_code, 200)
        self.assertTrue(db.session.get(UsuarioModel, 4).contrasena.startswith(("scrypt:", "pbkdf2:")))
        self.assertEqual(self.login(4, "nueva-clave").status_code, 200)
        self.assertEqual(self.req("PUT", "/usuario/4", user=4, json={"email": "u1@example.test"}).status_code, 409)

    def test_register_validates_required_fields_and_duplicates(self):
        base = {"rol": "paciente", "nombre": "Nueva", "email": "nueva@example.test", "telefono": "123", "dni": "40111222", "contrasena": "clave"}
        for campo in ("nombre", "email", "telefono", "dni", "contrasena"):
            faltante = {k: v for k, v in base.items() if k != campo}
            res = self.client.post("/auth/register", json=faltante)
            self.assertEqual(res.status_code, 400, campo)
            self.assertIn(campo, res.json["message"])
        self.assertEqual(self.client.post("/auth/register", data="x", content_type="text/plain").status_code, 400)
        res = self.client.post("/auth/register", json=base)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json["usuario"]["estado_validacion"], "espera_validacion")
        self.assertEqual(res.json["paciente"]["bloqueo"], "pendiente_validacion")
        self.assertEqual(self.client.post("/auth/register", json={**base, "dni": "40999999"}).status_code, 409)  # email repetido
        self.assertEqual(self.client.post("/auth/register", json={**base, "email": "otra@example.test"}).status_code, 409)  # dni repetido
        self.assertEqual(db.session.query(UsuarioModel).filter(UsuarioModel.email.like("%nueva%")).count(), 1)

    def test_notifications_are_private_to_their_owner(self):
        for user in (4, 5):
            db.session.add(NotificacionModel(usuario_id=user, tipo="plan", asunto=f"Para {user}", mensaje="m"))
        db.session.commit()
        res = self.req("GET", "/notificaciones", user=4, query_string={"per_page": 20, "usuario_id": 5})
        self.assertEqual([n["asunto"] for n in res.json["notificaciones"]], ["Para 4"])
        self.assertEqual(self.req("GET", "/notificaciones", user=1, query_string={"per_page": 20}).json["total"], 2)
        self.assertEqual(self.req("GET", "/notificacion/2", user=4).status_code, 403)
        self.assertEqual(self.req("PUT", "/notificacion/2", user=4, json={"leida": True}).status_code, 403)
        self.assertEqual(self.req("DELETE", "/notificacion/2", user=4).status_code, 403)
        self.assertEqual(self.req("PUT", "/notificacion/1", user=4, json={"leida": True}).json["leida"], True)
        self.assertEqual(self.req("PUT", "/notificacion/1", user=4, json={"usuario_id": 5}).status_code, 400)
        self.assertEqual(self.req("POST", "/notificaciones", user=4, json={"usuario_id": 5, "tipo": "x", "asunto": "a", "mensaje": "m"}).status_code, 403)
        self.assertEqual(self.req("POST", "/notificaciones", user=4, json={"tipo": "x", "asunto": "a", "mensaje": "m"}).status_code, 201)
        self.assertEqual(self.req("GET", "/notificacion/2", user=1).status_code, 200)

    def test_usuarios_filter_by_estado_acceso(self):
        res = self.req("GET", "/usuarios", query_string={"estado_acceso": "suspendido"})
        self.assertEqual((res.status_code, [u["id"] for u in res.json["usuarios"]]), (200, [7]))

    def test_cors_allows_the_angular_dev_server_on_new_routes(self):
        res = self.client.options("/paciente/1/acceso", headers={"Origin": "http://localhost:4200", "Access-Control-Request-Method": "PUT",
                                                                 "Access-Control-Request-Headers": "authorization,content-type"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers["Access-Control-Allow-Origin"], "http://localhost:4200")
        res = self.client.get("/public/staff", headers={"Origin": "http://localhost:4200"})
        self.assertEqual(res.headers["Access-Control-Allow-Origin"], "http://localhost:4200")
        res = self.req("GET", "/planes", user=6, headers={"Origin": "http://localhost:4200"})
        self.assertEqual(res.status_code, 403)


class MigrationTests(unittest.TestCase):
    def test_migration_adds_missing_columns_idempotently_and_keeps_data(self):
        with tempfile.TemporaryDirectory(prefix="tp-migration-") as tmp, patch.dict(os.environ, {"DATABASE_PATH": tmp, "DATABASE_NAME": "old.sqlite"}):
            app = create_app()
            app.config.update(JWT_SECRET_KEY=secrets.token_urlsafe(48), MAIL_SUPPRESS_SEND=True)
            with app.app_context():
                db.session.execute(text("CREATE TABLE paciente (id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL, estado_validacion VARCHAR(20) NOT NULL, create_at DATETIME, update_at DATETIME)"))
                db.session.execute(text("CREATE TABLE profesional (id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL, estado VARCHAR(20) NOT NULL, create_at DATETIME, update_at DATETIME)"))
                db.session.execute(text("CREATE TABLE nota (id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL, fecha DATE, contenido TEXT, create_at DATETIME, update_at DATETIME)"))
                db.session.execute(text("INSERT INTO paciente (id, usuario_id, estado_validacion) VALUES (1, 1, 'validado')"))
                db.session.execute(text("INSERT INTO profesional (id, usuario_id, estado) VALUES (1, 2, 'activo')"))
                db.session.commit()
                for _ in range(2):  # idempotente
                    run_migrations(db)
                row = db.session.execute(text("SELECT estado_validacion, estado_acceso, motivo_suspension FROM paciente")).one()
                self.assertEqual(tuple(row), ("validado", "activo", None))
                row = db.session.execute(text("SELECT estado, tipo, descripcion FROM profesional")).one()
                self.assertEqual(tuple(row), ("activo", "kinesiologo", None))
                self.assertIn("progreso", [c[1] for c in db.session.execute(text("PRAGMA table_info(nota)")).all()])
                db.session.remove()
                db.engine.dispose()


class DemoDataTests(unittest.TestCase):
    def test_demo_fixtures_load_and_feed_the_dashboards(self):
        from demo_data import load_demo_data
        with tempfile.TemporaryDirectory(prefix="tp-demo-") as tmp, patch.dict(os.environ, {"DATABASE_PATH": tmp, "DATABASE_NAME": "demo.sqlite", **NO_LLM}):
            app = create_app()
            app.config.update(JWT_SECRET_KEY=secrets.token_urlsafe(48), MAIL_SUPPRESS_SEND=True, TESTING=False, PROPAGATE_EXCEPTIONS=False)
            with app.app_context():
                db.create_all()
                load_demo_data()
                client = app.test_client()
                with patch("main.utils.mail.send_mail"):
                    tokens = {}
                    for email in ("admin@example.test", "profesional@example.test", "paciente@example.test", "pendiente@example.test", "suspendido.paciente@example.test"):
                        res = client.post("/auth/login", json={"email": email, "contrasena": "solo-demo"})
                        self.assertEqual(res.status_code, 200, email)
                        tokens[email] = {"Authorization": "Bearer " + res.json["access_token"]}
                    self.assertEqual(client.post("/auth/login", json={"email": "suspendido@example.test", "contrasena": "solo-demo"}).status_code, 403)
                planes = client.get("/planes", headers=tokens["paciente@example.test"]).json["planes"]
                self.assertEqual(len(planes), 3)
                fechas = [p["fecha_inicio_iso"] for p in planes]
                self.assertEqual(fechas, sorted(fechas, reverse=True))
                self.assertEqual(client.get("/planes", headers=tokens["pendiente@example.test"]).json["motivo"], "pendiente_validacion")
                self.assertEqual(client.get("/planes", headers=tokens["suspendido.paciente@example.test"]).json["motivo_suspension"], "sesiones_impagas")
                self.assertTrue(all(p["profesional"]["nombre"] == "Camila Rojas" for p in planes))
                admin = tokens["admin@example.test"]
                self.assertEqual(client.get("/ia/especialidad-demandada", headers=admin).json["datos"]["mas_demandada"], "Traumatología")
                nombres = {p["nombre"] for p in client.get("/ia/pacientes-estancados", headers=admin).json["datos"]["pacientes"]}
                self.assertTrue({"Ramiro Costa", "Julia Benítez"} <= nombres)
                informe = client.get("/ia/informe-profesionales", headers=admin).json["datos"]["totales"]
                self.assertGreater(informe["fichas_nuevas"], 0)
                self.assertGreater(informe["planes_creados"], 0)
                self.assertGreater(informe["notas_cargadas"], 0)
                self.assertGreaterEqual(client.get("/profesionales?per_page=20", headers=admin).json["total"], 12)
                grupos = client.get("/public/staff").json
                self.assertEqual({g["especialidad"] for g in grupos}, {"Deportología", "Neurológica", "Postural", "Traumatología"})
                db.session.remove()
                db.engine.dispose()


if __name__ == "__main__":
    unittest.main()
