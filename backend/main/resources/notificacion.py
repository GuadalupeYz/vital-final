from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from .crud import delete_entity
from .pagination import paginate_response
from main.models import NotificacionModel, UsuarioModel
from main.auth.clinical import FORBIDDEN
from main.utils.validation import json_body, text, boolean, query_bool, existing
from .. import db


def owns(notificacion):
    return current_user.rol == "admin" or notificacion.usuario_id == current_user.id


class Notificacion(Resource):
    @jwt_required()
    def get(self, id):
        notificacion = db.session.query(NotificacionModel).get_or_404(id)
        if not owns(notificacion):
            return FORBIDDEN
        return notificacion.to_json(), 200

    @jwt_required()
    def put(self, id):
        notificacion = db.session.query(NotificacionModel).get_or_404(id)
        if not owns(notificacion):
            return FORBIDDEN
        data = json_body({"leida"}, "Solo se puede modificar leida")
        if "leida" in data:
            notificacion.leida = boolean(data["leida"], "leida")
        db.session.commit()
        return notificacion.to_json(), 200

    @jwt_required()
    def delete(self, id):
        notificacion = db.session.query(NotificacionModel).get_or_404(id)
        if not owns(notificacion):
            return FORBIDDEN
        return delete_entity(notificacion, "Notificacion eliminada con éxito")


class Notificaciones(Resource):
    @jwt_required()
    def get(self):
        params = request.args
        query = db.session.query(NotificacionModel)

        # Cada usuario ve solo las suyas; el admin ve todas y puede filtrar por usuario_id.
        if current_user.rol != "admin":
            query = query.filter(NotificacionModel.usuario_id == current_user.id)
        elif "usuario_id" in params:
            query = query.filter(NotificacionModel.usuario_id == params["usuario_id"])
        if "leida" in params:
            query = query.filter(NotificacionModel.leida == query_bool(params, "leida"))

        return paginate_response(
            query.order_by(NotificacionModel.id.desc()),
            "notificaciones",
            default_per_page=2,
            max_per_page=100,
        )

    @jwt_required()
    def post(self):
        data = json_body()
        usuario_id = data.get("usuario_id", current_user.id)
        if current_user.rol != "admin" and usuario_id != current_user.id:
            return FORBIDDEN
        usuario = existing(db, UsuarioModel, usuario_id, "usuario_id")
        notificacion = NotificacionModel(
            usuario_id=usuario.id,
            tipo=text(data, "tipo", 50),
            asunto=text(data, "asunto", 200),
            mensaje=text(data, "mensaje", 500),
            leida=False,
        )
        db.session.add(notificacion)
        db.session.commit()
        return notificacion.to_json(), 201
