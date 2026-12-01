from urllib.parse import urlsplit
from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required
from werkzeug.exceptions import BadRequest
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import EjercicioModel, PlanEjercicioModel
from main.utils.validation import json_body, text
from .. import db


def ejercicio_data():
    data = json_body(
        {"nombre", "descripcion", "instrucciones", "imagen_url"},
        "Se requieren nombre, descripcion e instrucciones (imagen_url es opcional)",
    )
    result = {
        "nombre": text(data, "nombre", 100),
        "descripcion": text(data, "descripcion", 200),
        "instrucciones": text(data, "instrucciones"),
    }
    imagen = text(data, "imagen_url", 255, required=False)
    if not imagen:
        result["imagen_url"] = None  # sin imagen: el frontend muestra un ícono
        return result
    result["imagen_url"] = imagen
    try:
        url = urlsplit(imagen)
        valid_url = url.scheme in ("http", "https") and bool(url.hostname)
    except ValueError:
        valid_url = False
    if not valid_url or any(c.isspace() for c in imagen):
        raise BadRequest("imagen_url debe ser una URL http o https válida")
    return result


def ejercicio_asignado(id):
    return db.session.query(PlanEjercicioModel.id).filter_by(ejercicio_id=id).first() is not None


class Ejercicio(Resource):
    @jwt_required()
    def get(self, id):
        ejercicio = db.session.query(EjercicioModel).get_or_404(id)
        return ejercicio.to_json(), 200

    @role_required(["admin", "profesional"])
    def put(self, id):
        ejercicio = db.session.query(EjercicioModel).get_or_404(id)
        if ejercicio_asignado(id):
            return {"message": "No se puede editar un ejercicio asignado a un plan"}, 409
        for key, value in ejercicio_data().items():
            setattr(ejercicio, key, value)
        db.session.commit()
        return ejercicio.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        ejercicio = db.session.query(EjercicioModel).get_or_404(id)
        # La relación tiene delete-orphan: nunca disparar esa cascada sobre planes clínicos.
        if ejercicio_asignado(id):
            return {"message": "No se puede eliminar un ejercicio asignado a un plan"}, 409
        return delete_entity(ejercicio, "Ejercicio eliminado con éxito")


class Ejercicios(Resource):
    @jwt_required()
    def get(self):
        nombre = request.args.get("nombre")
        descripcion = request.args.get("descripcion")
        query = db.session.query(EjercicioModel)
        if nombre:
            query = query.filter(EjercicioModel.nombre.ilike(f"%{nombre}%"))
        if descripcion:
            query = query.filter(EjercicioModel.descripcion.ilike(f"%{descripcion}%"))
        return paginate_response(
            query.order_by(EjercicioModel.id), "ejercicios", default_per_page=2, max_per_page=100
        )

    @role_required(["admin", "profesional"])
    def post(self):
        ejercicio = EjercicioModel.from_json(ejercicio_data())
        db.session.add(ejercicio)
        db.session.commit()
        return ejercicio.to_json(), 201
