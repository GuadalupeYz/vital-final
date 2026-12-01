from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import EspecialidadModel, ProfesionalModel
from main.utils.validation import json_body, text, existing
from .. import db

CAMPOS_ESPECIALIDAD = {"nombre", "descripcion", "profesional_id"}


def apply_especialidad_fields(especialidad, data):
    """Valida y aplica los campos. Datos inválidos -> 400 (nunca 500)."""
    if "profesional_id" in data:
        especialidad.profesional_id = existing(db, ProfesionalModel, data["profesional_id"], "profesional_id").id
    if "nombre" in data:
        especialidad.nombre = text(data, "nombre", 100)
    if "descripcion" in data:
        especialidad.descripcion = text(data, "descripcion", 200)


class Especialidad(Resource):
    @jwt_required()
    def get(self, id):
        especialidad = db.session.query(EspecialidadModel).get_or_404(id)
        return especialidad.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        especialidad = db.session.query(EspecialidadModel).get_or_404(id)
        apply_especialidad_fields(especialidad, json_body(CAMPOS_ESPECIALIDAD))
        db.session.commit()
        return especialidad.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        especialidad = db.session.query(EspecialidadModel).get_or_404(id)
        return delete_entity(especialidad, "Especialidad eliminada con éxito")


class Especialidades(Resource):
    @jwt_required()
    def get(self):
        params = request.args
        query = db.session.query(EspecialidadModel)

        if "estado" in params:
            return {"message": "Especialidad no tiene filtro estado"}, 400
        if "nombre" in params:
            query = query.filter_by(nombre=params["nombre"])

        return paginate_response(query.order_by(EspecialidadModel.id), "especialidades",
                                 default_per_page=2, max_per_page=100)

    @role_required(["admin"])
    def post(self):
        data = json_body(CAMPOS_ESPECIALIDAD)
        for campo in CAMPOS_ESPECIALIDAD:
            if data.get(campo) in (None, ""):
                return {"message": f"{campo} es obligatorio"}, 400
        especialidad = EspecialidadModel()
        apply_especialidad_fields(especialidad, data)
        db.session.add(especialidad)
        db.session.commit()
        return especialidad.to_json(), 201
