from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from .crud import apply_attrs, delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import EspecialidadModel
from main.utils.validation import json_body
from .. import db


class Especialidad(Resource):
    @jwt_required()
    def get(self, id):
        especialidad = db.session.query(EspecialidadModel).get_or_404(id)
        return especialidad.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        especialidad = db.session.query(EspecialidadModel).get_or_404(id)
        return apply_attrs(especialidad)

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

        return paginate_response(query, "especialidades", default_per_page=2, max_per_page=100)

    @role_required(["admin"])
    def post(self):
        especialidad = EspecialidadModel.from_json(json_body())
        db.session.add(especialidad)
        db.session.commit()
        return especialidad.to_json(), 201
