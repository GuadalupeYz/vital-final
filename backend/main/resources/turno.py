from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.auth.clinical import scope
from main.models import TurnoModel, PacienteModel
from main.utils.validation import json_body, parse_date, existing
from .. import db

CAMPOS_TURNO = {"paciente_id", "fecha"}


def apply_turno_fields(turno, data):
    """Valida y aplica paciente_id y fecha. Datos inválidos -> 400 (nunca 500)."""
    if "paciente_id" in data:
        turno.paciente_id = existing(db, PacienteModel, data["paciente_id"], "paciente_id").id
    if "fecha" in data:
        turno.fecha = parse_date(data["fecha"], "fecha")


class Turno(Resource):
    @jwt_required()
    def get(self, id):
        turno = scope(db.session.query(TurnoModel), TurnoModel, "turno").filter(TurnoModel.id == id).first_or_404()
        return turno.to_json(), 200

    @role_required(["admin", "empleado"])
    def put(self, id):
        turno = db.session.query(TurnoModel).get_or_404(id)
        apply_turno_fields(turno, json_body(CAMPOS_TURNO))
        db.session.commit()
        return turno.to_json(), 200

    @role_required(["admin", "empleado"])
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

        # orden fijo (próximo turno primero) para que la paginación sea estable
        return paginate_response(query.order_by(TurnoModel.fecha, TurnoModel.id), "turnos")

    @role_required(["admin", "empleado"])
    def post(self):
        data = json_body(CAMPOS_TURNO)
        for campo in CAMPOS_TURNO:
            if data.get(campo) in (None, ""):
                return {"message": f"{campo} es obligatorio"}, 400
        turno = TurnoModel()
        apply_turno_fields(turno, data)
        db.session.add(turno)
        db.session.commit()
        return turno.to_json(), 201
