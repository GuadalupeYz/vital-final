from datetime import timedelta
from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from werkzeug.exceptions import BadRequest
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required, clinical_access
from main.auth.clinical import scope, can_manage_ficha, get_managed_or_404, FORBIDDEN
from main.models import PlanModel, FichaModel, EjercicioModel, PlanEjercicioModel
from main.models.plan_ejercicio import SERIES_RANGE, REPETICIONES_RANGE
from main.utils.validation import json_body, parse_date, text, integer, boolean, query_bool, existing
from main.utils.plan_email import send_plan_email
from .. import db


def parse_ejercicios(raw):
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise BadRequest("ejercicios debe ser una lista")
    items = []
    for item in raw:
        if not isinstance(item, dict):
            raise BadRequest("Cada ejercicio debe ser un objeto {ejercicio_id, series, repeticiones}")
        ejercicio = existing(db, EjercicioModel, item.get("ejercicio_id"), "ejercicio_id")
        items.append((
            ejercicio.id,
            integer(item.get("series"), "series", *SERIES_RANGE),
            integer(item.get("repeticiones"), "repeticiones", *REPETICIONES_RANGE),
        ))
    return items


def apply_plan_fields(plan, data):
    """Aplica nombre, descripcion, duracion_semanas, fecha_inicio, fecha_fin, activo (todos opcionales)."""
    if "nombre" in data:
        plan.nombre = text(data, "nombre", 100)
    if "descripcion" in data:
        plan.descripcion = text(data, "descripcion", 200, required=False, default="") or ""
    if "duracion_semanas" in data:
        plan.duracion_semanas = integer(data["duracion_semanas"], "duracion_semanas", 1, 104)  # igual que plan-form.ts
    if "fecha_inicio" in data:
        plan.fecha_inicio = parse_date(data["fecha_inicio"], "fecha_inicio")
    if data.get("fecha_fin") is not None:
        plan.fecha_fin = parse_date(data["fecha_fin"], "fecha_fin")
    elif plan.id is None:
        # alta: si no se indica fecha_fin se calcula con la duración
        plan.fecha_fin = plan.fecha_inicio + timedelta(weeks=plan.duracion_semanas)
    if "activo" in data:
        plan.activo = boolean(data["activo"], "activo")
    if plan.fecha_inicio and plan.fecha_fin and plan.fecha_fin < plan.fecha_inicio:
        raise BadRequest("fecha_fin no puede ser anterior a fecha_inicio")


class Plan(Resource):
    @jwt_required()
    @clinical_access
    def get(self, id):
        plan = scope(db.session.query(PlanModel), PlanModel, "plan").filter(PlanModel.id == id).first_or_404()
        return plan.to_json(), 200

    @role_required(["admin", "profesional"])
    def put(self, id):
        plan = get_managed_or_404(PlanModel, id, lambda p: p.ficha)
        data = json_body({"nombre", "descripcion", "duracion_semanas", "fecha_inicio", "fecha_fin", "activo"})
        apply_plan_fields(plan, data)
        db.session.commit()
        return plan.to_json(), 200

    @role_required(["admin", "profesional"])
    def delete(self, id):
        plan = get_managed_or_404(PlanModel, id, lambda p: p.ficha)
        return delete_entity(plan, "Plan eliminado con éxito")


class PlanEnviarEmail(Resource):
    @role_required(["admin", "profesional"])
    def post(self, id):
        plan = get_managed_or_404(PlanModel, id, lambda p: p.ficha)
        enviado, motivo = send_plan_email(plan)
        if enviado:
            return {"message": "Plan enviado por email al paciente", "enviado": True, "motivo": None}, 200
        if motivo == "error_envio":
            return {"message": "No se pudo enviar el email", "enviado": False, "motivo": motivo}, 502
        return {
            "message": "No se envió el email: el paciente no tiene acceso activo",
            "enviado": False,
            "motivo": motivo,
        }, 409


class Planes(Resource):
    @jwt_required()
    @clinical_access
    def get(self):
        params = request.args

        # filtros
        query = scope(db.session.query(PlanModel), PlanModel, "plan")
        if "activo" in params:
            query = query.filter(PlanModel.activo == query_bool(params, "activo"))
        if "ficha_id" in params:
            query = query.filter(PlanModel.ficha_id == params["ficha_id"])
        if "paciente_id" in params:
            query = query.filter(PlanModel.ficha.has(FichaModel.paciente_id == params["paciente_id"]))

        return paginate_response(
            query.order_by(PlanModel.fecha_inicio.desc(), PlanModel.id.desc()),
            "planes",
        )

    @role_required(["admin", "profesional"])
    def post(self):
        data = json_body()
        ficha = existing(db, FichaModel, data.get("ficha_id"), "ficha_id")
        if not can_manage_ficha(ficha):
            return FORBIDDEN

        for field in ("nombre", "duracion_semanas", "fecha_inicio"):
            if data.get(field) in (None, ""):
                raise BadRequest(f"{field} es obligatorio")
        ejercicios = parse_ejercicios(data.get("ejercicios"))
        plan = PlanModel(ficha_id=ficha.id, activo=True, descripcion="")
        apply_plan_fields(plan, data)
        for ejercicio_id, series, repeticiones in ejercicios:
            plan.plan_ejercicios.append(
                PlanEjercicioModel(ejercicio_id=ejercicio_id, series=series, repeticiones=repeticiones)
            )
        db.session.add(plan)
        db.session.commit()

        response = plan.to_json()
        if data.get("enviar_email", True) is not False:
            enviado, motivo = send_plan_email(plan)
            response["email"] = {"enviado": enviado, "motivo": motivo}
        return response, 201
