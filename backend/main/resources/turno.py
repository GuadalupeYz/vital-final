from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import apply_attrs, delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.auth.clinical import scope
from main.models import TurnoModel
from main.utils.validation import json_body, parse_date
from .. import db


class Turno(Resource):
    @jwt_required()
    def get(self, id):
        turno = scope(db.session.query(TurnoModel), TurnoModel, "turno").filter(TurnoModel.id == id).first_or_404()
        return turno.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        turno = db.session.query(TurnoModel).get_or_404(id)
        return apply_attrs(turno)

    @role_required(["admin"])
    def delete(self, id):
        turno = db.session.query(TurnoModel).get_or_404(id)
        return delete_entity(turno, "Turno eliminado con éxito")


class Turnos(Resource):
    @jwt_required()
    def get(self):
        params = request.args

        # filtros
        query = scope(db.session.query(TurnoModel), TurnoModel, "turno")
        if "paciente_id" in params:
            query = query.filter_by(paciente_id=params["paciente_id"])
        elif "fecha" in params:
            query = query.filter_by(fecha=parse_date(params["fecha"], "fecha"))

        return paginate_response(query, "turnos")

    @role_required(["admin"])
    def post(self):
        turno = TurnoModel.from_json(json_body())
        db.session.add(turno)
        db.session.commit()
        return turno.to_json(), 201
