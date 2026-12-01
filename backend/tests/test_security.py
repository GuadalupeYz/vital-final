"""Ejecutar: python -m unittest discover -s tests -v (desde backend).
Todas las escrituras ocurren en una SQLite creada por TemporaryDirectory.
"""
import os
import secrets
import tempfile
import unittest
from datetime import timedelta
from unittest.mock import patch

from main import create_app, db
from main.models import UsuarioModel, AdminModel, PacienteModel, ProfesionalModel, FichaModel
from flask_jwt_extended import create_access_token


class SecurityTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="tp103-security-")
        self.env = patch.dict(os.environ, {"DATABASE_PATH": self.tmp.name, "DATABASE_NAME": "test.sqlite"})
        self.env.start()
        self.app = create_app()
        # No propagar excepciones: comprobar los códigos reales de producción, no ocultar 500.
        self.app.config.update(TESTING=False, PROPAGATE_EXCEPTIONS=False, MAIL_SUPPRESS_SEND=True,
                               JWT_SECRET_KEY=secrets.token_urlsafe(48))
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        self.users = {}
        for n, rol in enumerate(["admin", "profesional", "profesional", "paciente", "paciente"], 1):
            u = UsuarioModel(nombre=f"Prueba {n}", email=f"test{n}@example.test",
                             dni=str(90000000+n), telefono="00000000", contrasena="solo-test")
            db.session.add(u)
            db.session.flush()
            entity = {"admin": AdminModel, "profesional": ProfesionalModel, "paciente": PacienteModel}[rol](usuario_id=u.id)
            db.session.add(entity)
            self.users[n] = u
        db.session.flush()
        db.session.add(FichaModel(paciente_id=1, profesional_id=1, diagnostico="Prueba",
                                 motivo_consulta="Prueba", antecedentes="Prueba"))
        db.session.commit()
        self.tokens = {n: create_access_token(identity=u.id) for n, u in self.users.items()}
        self.client = self.app.test_client()
        self.mail = patch("main.auth.routes.mail.send_mail")
        self.mail.start()

    def tearDown(self):
        self.mail.stop()
        db.session.remove()
        db.engine.dispose()
        self.ctx.pop()
        self.env.stop()
        self.tmp.cleanup()

    def request(self, method, path, user=1, **kwargs):
        return self.client.open(path, method=method,
                                headers={"Authorization": "Bearer " + self.tokens[user]}, **kwargs)

    def test_admin_lists_and_filters(self):
        for path, field, value in [("/pacientes", "estado_validacion", "espera_validacion"),
                                   ("/profesionales", "estado", "activo")]:
            with self.subTest(path=path):
                res = self.request("GET", path, query_string={field: value})
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.json["total"], 2)
                self.assertEqual(res.json["page"], 1)
                empty = self.request("GET", path, query_string={field: "sin-coincidencias"})
                self.assertEqual(empty.status_code, 200)
                self.assertEqual(empty.json["total"], 0)

    def validate_patients(self):
        # Desde el bloqueo por estado, un paciente en espera_validacion no accede a datos clínicos (403).
        for paciente in db.session.query(PacienteModel).all():
            paciente.estado_validacion = "validado"
        db.session.commit()

    def test_patient_and_professional_cannot_use_administrative_operations(self):
        for user in [2, 4]:
            for collection, detail in [("/pacientes", "/paciente/1"), ("/profesionales", "/profesional/1")]:
                for method, path in [("GET", collection), ("POST", collection), ("PUT", detail), ("DELETE", detail)]:
                    # Actualizado: GET /pacientes ahora también es accesible para el profesional
                    # (solo sus pacientes y los validados); sigue prohibido para pacientes.
                    if user == 2 and (method, path) == ("GET", "/pacientes"):
                        continue
                    with self.subTest(user=user, method=method, path=path):
                        res = self.request(method, path, user=user, json={"estado": "suspendido"})
                        self.assertEqual(res.status_code, 403)
        self.assertEqual(db.session.get(ProfesionalModel, 1).estado, "activo")
        self.assertEqual(db.session.query(PacienteModel).count(), 2)

    def test_own_profiles_and_assigned_clinical_reads_remain_available(self):
        for user, path in [(4,"/paciente/1"), (2,"/profesional/1"),
                           (2,"/paciente/1"), (4,"/profesional/1")]:
            with self.subTest(user=user, path=path):
                self.assertEqual(self.request("GET", path, user=user).status_code, 200)

    def test_unrelated_profiles_are_forbidden(self):
        for user, path in [(4,"/paciente/2"), (2,"/paciente/2"),
                           (4,"/profesional/2"), (2,"/profesional/2")]:
            with self.subTest(user=user, path=path):
                self.assertEqual(self.request("GET", path, user=user).status_code, 403)

    def test_admin_can_read_all_profiles(self):
        for path in ["/paciente/1", "/paciente/2", "/profesional/1", "/profesional/2"]:
            self.assertEqual(self.request("GET", path).status_code, 200)

    def test_admin_put_preserves_identity_and_required_fields(self):
        for path, model, field, value in [("/paciente/1", PacienteModel,"estado_validacion","validado"),
                                           ("/profesional/1", ProfesionalModel,"estado","suspendido")]:
            with self.subTest(path=path):
                usuario_id = db.session.get(model, 1).usuario_id
                res = self.request("PUT", path, json={field: value})
                self.assertEqual(res.status_code, 200)
                db.session.expire_all()
                item = db.session.get(model, 1)
                self.assertEqual(item.usuario_id, usuario_id)
                self.assertEqual(getattr(item, field), value)
                self.assertEqual(self.request("GET", path).json[field], value)

    def test_admin_can_create_and_delete_disposable_entities(self):
        for collection, detail, model in [("/pacientes","/paciente/",PacienteModel),
                                           ("/profesionales","/profesional/",ProfesionalModel)]:
            u = UsuarioModel(nombre="Alta", email=collection+"@example.test", dni=collection,
                             telefono="00000000", contrasena="solo-test")
            db.session.add(u)
            db.session.commit()
            res = self.request("POST", collection, json={"usuario_id": u.id})
            self.assertEqual(res.status_code, 201)
            entity_id = res.json["id"]
            self.assertEqual(self.request("DELETE", detail+str(entity_id)).status_code, 200)
            self.assertIsNone(db.session.get(model, entity_id))

    def test_missing_invalid_and_expired_jwt_have_json_errors(self):
        expired = create_access_token(identity=1, expires_delta=timedelta(seconds=-1))
        for path in ["/pacientes", "/profesionales", "/paciente/1", "/profesional/1", "/turnos"]:
            for token, expected in [(None,401), ("invalido",422), (expired,401)]:
                with self.subTest(path=path, expected=expected):
                    headers = {"Authorization":"Bearer "+token} if token else {}
                    res = self.client.get(path, headers=headers)
                    self.assertEqual(res.status_code, expected)
                    self.assertTrue(res.is_json)
                    self.assertIn("msg", res.json)

    def test_invalid_signature_is_422(self):
        token = self.tokens[1]
        signature = token.rsplit(".",1)[1]
        invalid = token.rsplit(".",1)[0]+"."+("A" if signature[0] != "A" else "B")+signature[1:]
        res = self.client.get("/profesionales", headers={"Authorization":"Bearer "+invalid})
        self.assertEqual(res.status_code, 422)

    def test_revoked_role_does_not_keep_admin_access_from_old_claim(self):
        # Un token firmado con claim admin no concede más que el rol actual de la BD.
        self.tokens[4] = create_access_token(identity=4, additional_claims={"rol":"admin"})
        self.assertEqual(self.request("GET", "/profesionales",user=4).status_code, 403)

    def test_deleted_user_token_is_401(self):
        db.session.delete(self.users[5])
        db.session.commit()
        self.assertEqual(self.request("GET", "/pacientes",user=5).status_code, 401)

    def test_admin_creation_and_account_takeover_bypasses_are_closed(self):
        for user in [2,4]:
            for method,path,payload in [("GET","/admins",{}),("POST","/admins",{"usuario_id":user}),
                                        ("PUT","/admin/1",{"usuario_id":user}),("DELETE","/admin/1",{}),
                                        ("GET","/usuarios",{}),("POST","/usuarios",{}),
                                        ("GET","/usuario/1",{}),("PUT","/usuario/1",{"contrasena":"otra"}),
                                        ("DELETE","/usuario/1",{})]:
                with self.subTest(user=user,method=method,path=path):
                    self.assertEqual(self.request(method,path,user=user,json=payload).status_code,403)
        self.assertEqual(db.session.get(UsuarioModel,1).contrasena,"solo-test")
        self.assertEqual(db.session.query(AdminModel).count(),1)

    def test_users_keep_own_profile_read_and_update_without_role_changes(self):
        for user in [2,4]:
            self.assertEqual(self.request("GET",f"/usuario/{user}",user=user).status_code,200)
            res=self.request("PUT",f"/usuario/{user}",user=user,json={"telefono":"11111111"})
            self.assertEqual(res.status_code,200)
            self.assertEqual(res.json["telefono"],"11111111")
            res=self.request("PUT",f"/usuario/{user}",user=user,json={"admin":{"usuario_id":user}})
            self.assertEqual(res.status_code,400)

    def test_invalid_pagination_is_400(self):
        for path in ["/pacientes", "/profesionales", "/admins", "/ejercicios", "/especialidades",
                     "/fichas", "/notas", "/notificaciones", "/planes", "/planes_ejercicio", "/turnos", "/usuarios"]:
            for key in ["page", "per_page"]:
                for value in ["abc", "", "0", "-1", "1.5"]:
                    with self.subTest(path=path,key=key,value=value):
                        res = self.request("GET", path, query_string={key:value})
                        self.assertEqual(res.status_code, 400)
                        self.assertIn(key, res.json["message"])

    def test_valid_pagination_contract_and_page_size_cap(self):
        for n in range(21):
            u = UsuarioModel(nombre="Extra", email=f"extra{n}@example.test", dni=str(80000000+n),
                             telefono="00000000", contrasena="solo-test")
            db.session.add(u)
            db.session.flush()
            db.session.add(ProfesionalModel(usuario_id=u.id))
        db.session.commit()
        seen = set()
        for page, count in [(1,10),(2,10),(3,3)]:
            res = self.request("GET", f"/profesionales?page={page}&per_page=10")
            self.assertEqual(res.status_code,200)
            self.assertEqual({k:res.json[k] for k in ["page","per_page","pages","total"]},
                             {"page":page,"per_page":10,"pages":3,"total":23})
            ids = {x["id"] for x in res.json["profesionales"]}
            self.assertEqual(len(ids),count)
            self.assertFalse(seen & ids)
            seen |= ids
        self.assertEqual(self.request("GET","/profesionales?per_page=100").json["per_page"],20)
        beyond=self.request("GET","/profesionales?page=100")
        self.assertEqual(beyond.status_code,200)
        self.assertEqual(beyond.json["profesionales"],[])

    def test_all_listings_keep_their_default_page_size(self):
        for path, default in [("/pacientes",10),("/profesionales",10),("/planes",10),
                              ("/planes_ejercicio",10),("/turnos",10),("/usuarios",10),
                              ("/admins",2),("/ejercicios",2),("/especialidades",2),
                              ("/fichas",2),("/notas",2),("/notificaciones",2)]:
            with self.subTest(path=path):
                res=self.request("GET",path)
                self.assertEqual(res.status_code,200)
                self.assertEqual(res.json["per_page"],default)
                self.assertEqual(res.json["page"],1)

    def test_cors_preflight_and_error_headers(self):
        res=self.client.options("/profesional/1",headers={"Origin":"http://localhost:4200",
                     "Access-Control-Request-Method":"PUT", "Access-Control-Request-Headers":"authorization,content-type"})
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.headers["Access-Control-Allow-Origin"],"http://localhost:4200")
        res=self.client.get("/profesionales",headers={"Origin":"http://localhost:4200"})
        self.assertEqual(res.status_code,401)
        self.assertEqual(res.headers["Access-Control-Allow-Origin"],"http://localhost:4200")

    def test_public_patient_registration_and_login(self):
        res=self.client.post("/auth/register",json={"rol":"paciente","nombre":"Nuevo",
             "email":"nuevo@example.test","dni":"99999999","telefono":"00000000","contrasena":"solo-test"})
        self.assertEqual(res.status_code,201)
        self.assertIn("access_token",res.json)
        res=self.client.post("/auth/login",json={"email":"nuevo@example.test","contrasena":"solo-test"})
        self.assertEqual(res.status_code,200)

    def test_privileged_registration_requires_admin(self):
        for role in ["admin","profesional"]:
            payload={"rol":role,"nombre":"Nuevo","email":role+"@example.test",
                     "dni":role[:8],"telefono":"00000000","contrasena":"solo-test"}
            self.assertEqual(self.client.post("/auth/register",json=payload).status_code,401)
            self.assertEqual(self.request("POST","/auth/register",user=4,json=payload).status_code,403)
            self.assertEqual(self.request("POST","/auth/register",user=2,json=payload).status_code,403)
            self.assertEqual(self.request("POST","/auth/register",json=payload).status_code,201)

    def test_all_existing_roles_can_login(self):
        for n in [1,2,4]:
            res=self.client.post("/auth/login",json={"email":f"test{n}@example.test","contrasena":"solo-test"})
            self.assertEqual(res.status_code,200)

    def test_unmodified_patient_professional_resources_still_respond(self):
        self.validate_patients()
        for user,path in [(4,"/turnos?paciente_id=1"),(4,"/planes"),(2,"/fichas"),(2,"/planes")]:
            self.assertEqual(self.request("GET",path,user=user).status_code,200)

    def ejercicio_payload(self, nombre="Ejercicio de prueba"):
        return {"nombre":nombre,"descripcion":"Movilidad de prueba","instrucciones":"Solo datos ficticios",
                "imagen_url":"https://example.test/ejercicio.png"}

    def test_exercise_real_crud_admin(self):
        res=self.request("POST","/ejercicios",json=self.ejercicio_payload())
        self.assertEqual(res.status_code,201)
        id=res.json["id"]
        self.assertEqual(self.request("GET",f"/ejercicio/{id}").json["nombre"],"Ejercicio de prueba")
        res=self.request("PUT",f"/ejercicio/{id}",json=self.ejercicio_payload("Editado"))
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.json["nombre"],"Editado")
        self.assertEqual(self.request("DELETE",f"/ejercicio/{id}").status_code,200)
        self.assertEqual(self.request("GET",f"/ejercicio/{id}").status_code,404)
        self.assertEqual(db.session.query(FichaModel).count(),1)

    def test_exercise_image_is_optional_and_datetimes_are_utc_iso(self):
        payload=self.ejercicio_payload()
        del payload["imagen_url"]
        for body in (payload,{**payload,"imagen_url":None},{**payload,"imagen_url":""}):
            res=self.request("POST","/ejercicios",json=body)
            self.assertEqual(res.status_code,201)
            self.assertIsNone(res.json["imagen_url"])
            self.assertRegex(res.json["create_at"],r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")

    def test_exercise_roles_preserve_reads_and_restrict_writes(self):
        res=self.request("POST","/ejercicios",user=2,json=self.ejercicio_payload())
        self.assertEqual(res.status_code,201)
        id=res.json["id"]
        self.assertEqual(self.request("PUT",f"/ejercicio/{id}",user=2,json=self.ejercicio_payload("Profesional")).status_code,200)
        self.assertEqual(self.request("DELETE",f"/ejercicio/{id}",user=2).status_code,403)
        for path in ["/ejercicios",f"/ejercicio/{id}"]:
            self.assertEqual(self.request("GET",path,user=4).status_code,200)
        for method,path in [("POST","/ejercicios"),("PUT",f"/ejercicio/{id}"),("DELETE",f"/ejercicio/{id}")]:
            self.assertEqual(self.request(method,path,user=4,json=self.ejercicio_payload()).status_code,403)

    def test_assigned_exercises_cannot_be_changed_or_deleted(self):
        from main.models import PlanModel, PlanEjercicioModel, EjercicioModel
        from datetime import date
        id=self.request("POST","/ejercicios",json=self.ejercicio_payload()).json["id"]
        plan=PlanModel(ficha_id=1,nombre="Plan prueba",descripcion="Prueba",duracion_semanas=1,
                       fecha_inicio=date(2026,1,1),fecha_fin=date(2026,1,8),activo=True)
        db.session.add(plan)
        db.session.flush()
        assignment=PlanEjercicioModel(plan_id=plan.id,ejercicio_id=id,series=1,repeticiones=2)
        db.session.add(assignment)
        db.session.commit()
        for method in ["PUT","DELETE"]:
            res=self.request(method,f"/ejercicio/{id}",json=self.ejercicio_payload("No debe guardarse"))
            self.assertEqual(res.status_code,409)
        self.assertEqual(self.request("PUT",f"/ejercicio/{id}",user=2,json=self.ejercicio_payload()).status_code,409)
        db.session.expire_all()
        self.assertEqual(db.session.get(EjercicioModel,id).nombre,"Ejercicio de prueba")
        self.assertEqual(db.session.query(PlanEjercicioModel).count(),1)
        self.assertEqual(db.session.query(PlanModel).count(),1)
        self.assertEqual(db.session.query(FichaModel).count(),1)

    def test_exercise_payload_validation(self):
        payloads=[None,[],{}, {**self.ejercicio_payload(),"id":123},
                  {**self.ejercicio_payload(),"nombre":" "},
                  {**self.ejercicio_payload(),"nombre":"a"*101},
                  {**self.ejercicio_payload(),"descripcion":"a"*201},
                  {**self.ejercicio_payload(),"instrucciones":None},
                  {**self.ejercicio_payload(),"imagen_url":"javascript:alert(1)"},
                  {**self.ejercicio_payload(),"imagen_url":"http://"}]
        id=self.request("POST","/ejercicios",json=self.ejercicio_payload()).json["id"]
        for data in payloads:
            for method,path in [("POST","/ejercicios"),("PUT",f"/ejercicio/{id}")]:
                with self.subTest(data=data,method=method):
                    # Enviar JSON null explícito para verificar el cuerpo inválido.
                    import json
                    res=self.request(method,path,data=json.dumps(data),content_type="application/json")
                    self.assertEqual(res.status_code,400)
        self.assertEqual(self.request("GET",f"/ejercicio/{id}").json["nombre"],"Ejercicio de prueba")

    def test_exercise_backend_filters_combine_and_paginate(self):
        for name in ["Rodilla uno","Rodilla dos","Brazo"]:
            self.assertEqual(self.request("POST","/ejercicios",json=self.ejercicio_payload(name)).status_code,201)
        res=self.request("GET","/ejercicios?nombre=rodilla&descripcion=movilidad&page=2&per_page=1")
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.json["total"],2)
        self.assertEqual(res.json["page"],2)
        self.assertEqual(res.json["pages"],2)
        self.assertEqual(res.json["ejercicios"][0]["nombre"],"Rodilla dos")

    def test_clinical_domains_isolate_patients_and_professionals(self):
        from main.models import PlanModel, NotaModel, TurnoModel
        from datetime import date
        other=FichaModel(paciente_id=2,profesional_id=2,diagnostico="OTRO",motivo_consulta="Privado",antecedentes="Privado")
        db.session.add(other);db.session.flush()
        for ficha_id in [1,other.id]:
            p=PlanModel(ficha_id=ficha_id,nombre="Plan",descripcion="Privado",duracion_semanas=1,fecha_inicio=date(2027,1,1),fecha_fin=date(2027,1,8))
            db.session.add(p);db.session.flush()
            db.session.add(NotaModel(plan_id=p.id,fecha=date(2027,1,1),contenido="Privado"))
        for paciente_id in [1,2]:db.session.add(TurnoModel(paciente_id=paciente_id,fecha=date(2027,1,1)))
        db.session.commit()
        self.validate_patients()
        for collection,detail in [("fichas","ficha"),("planes","plan"),("notas","nota"),("turnos","turno")]:
            for user in [2,4]:
                with self.subTest(collection=collection,user=user):
                    res=self.request("GET","/"+collection,user=user)
                    self.assertEqual(res.status_code,200)
                    self.assertEqual(res.json["total"],1)
                    self.assertEqual(self.request("GET",f"/{detail}/1",user=user).status_code,200)
                    self.assertEqual(self.request("GET",f"/{detail}/2",user=user).status_code,404)
                    self.assertEqual(self.request("PUT",f"/{detail}/2",user=user,json={}).status_code,403)
            self.assertEqual(self.request("GET","/"+collection).json["total"],2)

    def test_unknown_resource_and_malformed_json_keep_http_errors(self):
        self.assertEqual(self.request("GET","/profesional/9999").status_code,404)
        res=self.request("PUT","/profesional/1",data="{",content_type="application/json")
        self.assertEqual(res.status_code,400)


if __name__ == "__main__":
    unittest.main()
