from datetime import date
from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required, clinical_access
from main.auth.clinical import scope, can_manage_ficha, get_managed_or_404, FORBIDDEN
from main.models import NotaModel, PlanModel
from main.models.nota import PROGRESOS
from main.utils.validation import json_body, parse_date, text, choice, existing
from .. import db


def apply_nota_fields(nota, data):
    if "fecha" in data:
        nota.fecha = parse_date(data["fecha"], "fecha")
    if "contenido" in data:
        nota.contenido = text(data, "contenido", 5000)
    if "progreso" in data:
        nota.progreso = None if data["progreso"] is None else choice(data["progreso"], "progreso", PROGRESOS)


class Nota(Resource):
    @jwt_required()
    @clinical_access
    def get(self, id):
        nota = scope(db.session.query(NotaModel), NotaModel, "nota").filter(NotaModel.id == id).first_or_404()
        return nota.to_json(), 200

    @role_required(["admin", "profesional"])
    def put(self, id):
        nota = get_managed_or_404(NotaModel, id, lambda n: n.plan.ficha)
        data = json_body({"fecha", "contenido", "progreso"})
        apply_nota_fields(nota, data)
        db.session.commit()
        return nota.to_json(), 200

    @role_required(["admin", "profesional"])
    def delete(self, id):
        nota = get_managed_or_404(NotaModel, id, lambda n: n.plan.ficha)
        return delete_entity(nota, "Nota eliminada con éxito")


class Notas(Resource):
    @jwt_required()
    @clinical_access
    def get(self):
        params = request.args
        query = scope(db.session.query(NotaModel), NotaModel, "nota")

        if "plan_id" in params:
            query = query.filter(NotaModel.plan_id == params["plan_id"])
        if "fecha" in params:
            query = query.filter(NotaModel.fecha == parse_date(params["fecha"], "fecha"))
        if "progreso" in params:
            query = query.filter(NotaModel.progreso == params["progreso"])

        return paginate_response(
            query.order_by(NotaModel.fecha.desc(), NotaModel.id.desc()),
            "notas",
            default_per_page=2,
            max_per_page=100,
        )

    @role_required(["admin", "profesional"])
    def post(self):
        data = json_body()
        plan = existing(db, PlanModel, data.get("plan_id"), "plan_id")
        if not can_manage_ficha(plan.ficha):
            return FORBIDDEN
        nota = NotaModel(plan_id=plan.id, fecha=date.today())
        apply_nota_fields(
            nota,
            {"contenido": data.get("contenido"), **{k: v for k, v in data.items() if k in ("fecha", "progreso")}},
        )
        db.session.add(nota)
        db.session.commit()
        return nota.to_json(), 201
