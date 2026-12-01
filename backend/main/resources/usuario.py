from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import UsuarioModel, PacienteModel
from main.utils.validation import USER_FIELDS, json_body, user_fields, ensure_unique_user, apply_user_updates
from .. import db


class Usuario(Resource):
    @jwt_required()
    def get(self, id):
        usuario = db.session.query(UsuarioModel).get_or_404(id)
        if current_user.rol != "admin" and usuario.id != current_user.id:
            return {"message": "Sin permiso para acceder a este usuario"}, 403
        return usuario.to_json(), 200

    @jwt_required()
    def put(self, id):
        usuario = db.session.query(UsuarioModel).get_or_404(id)
        if current_user.rol != "admin" and usuario.id != current_user.id:
            return {"message": "Sin permiso para acceder a este usuario"}, 403
        data = json_body(USER_FIELDS, "Solo se pueden actualizar datos personales del usuario")
        apply_user_updates(db, usuario, data)
        db.session.add(usuario)
        db.session.commit()
        return usuario.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        usuario = db.session.query(UsuarioModel).get_or_404(id)
        return delete_entity(usuario, "Usuario eliminado con éxito")


class Usuarios(Resource):
    @role_required(["admin"])
    def get(self):
        params = request.args

        # filtros
        query = db.session.query(UsuarioModel)
        if "email" in params:
            query = query.filter(UsuarioModel.email == params["email"])
        if "estado_acceso" in params:
            # el estado de acceso vive en la ficha de paciente
            query = query.filter(UsuarioModel.paciente.has(PacienteModel.estado_acceso == params["estado_acceso"]))

        return paginate_response(query, "usuarios")

    @role_required(["admin"])
    def post(self):
        campos = user_fields(json_body())
        ensure_unique_user(db, campos["email"], campos["dni"])
        usuario = UsuarioModel.from_json(campos)
        db.session.add(usuario)
        db.session.commit()
        return usuario.to_json(), 201
