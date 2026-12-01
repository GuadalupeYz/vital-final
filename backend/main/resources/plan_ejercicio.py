from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required, clinical_access
from main.auth.clinical import scope, can_manage_ficha, get_managed_or_404, FORBIDDEN
from main.models import PlanEjercicioModel, PlanModel, EjercicioModel
from main.models.plan_ejercicio import SERIES_RANGE, REPETICIONES_RANGE
from main.utils.validation import json_body, integer, existing
from .. import db


class PlanEjercicio(Resource):
    @jwt_required()
    @clinical_access
    def get(self, id):
        plan_ejercicio = scope(
            db.session.query(PlanEjercicioModel), PlanEjercicioModel, "assignment"
        ).filter(PlanEjercicioModel.id == id).first_or_404()
        return plan_ejercicio.to_json(), 200

    @role_required(["admin", "profesional"])
    def put(self, id):
        plan_ejercicio = get_managed_or_404(PlanEjercicioModel, id, lambda pe: pe.plan.ficha)
        data = json_body({"ejercicio_id", "series", "repeticiones"})
        if "ejercicio_id" in data:
            plan_ejercicio.ejercicio_id = existing(db, EjercicioModel, data["ejercicio_id"], "ejercicio_id").id
        if "series" in data:
            plan_ejercicio.series = integer(data["series"], "series", *SERIES_RANGE)
        if "repeticiones" in data:
            plan_ejercicio.repeticiones = integer(data["repeticiones"], "repeticiones", *REPETICIONES_RANGE)
        db.session.commit()
        return plan_ejercicio.to_json(), 200

    @role_required(["admin", "profesional"])
    def delete(self, id):
        plan_ejercicio = get_managed_or_404(PlanEjercicioModel, id, lambda pe: pe.plan.ficha)
        return delete_entity(plan_ejercicio, "PlanEjercicio eliminado con éxito")


class PlanesEjercicio(Resource):
    @jwt_required()
    @clinical_access
    def get(self):
        params = request.args

        # filtros
        query = scope(db.session.query(PlanEjercicioModel), PlanEjercicioModel, "assignment")
        if "plan_id" in params:
            query = query.filter(PlanEjercicioModel.plan_id == params["plan_id"])
        if "ejercicio_id" in params:
            query = query.filter(PlanEjercicioModel.ejercicio_id == params["ejercicio_id"])

        return paginate_response(query.order_by(PlanEjercicioModel.id), "planes_ejercicio")

    @role_required(["admin", "profesional"])
    def post(self):
        data = json_body()
        plan = existing(db, PlanModel, data.get("plan_id"), "plan_id")
        if not can_manage_ficha(plan.ficha):
            return FORBIDDEN
        ejercicio = existing(db, EjercicioModel, data.get("ejercicio_id"), "ejercicio_id")
        plan_ejercicio = PlanEjercicioModel(
            plan_id=plan.id,
            ejercicio_id=ejercicio.id,
            series=integer(data.get("series"), "series", *SERIES_RANGE),
            repeticiones=integer(data.get("repeticiones"), "repeticiones", *REPETICIONES_RANGE),
        )
        db.session.add(plan_ejercicio)
        db.session.commit()
        return plan_ejercicio.to_json(), 201
