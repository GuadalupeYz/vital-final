from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from sqlalchemy import or_
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import EmpleadoModel, UsuarioModel
from main.utils.validation import USER_FIELDS, json_body, user_fields, ensure_unique_user, apply_user_updates
from .. import db


class Empleado(Resource):
    @jwt_required()
    def get(self, id):
        empleado = db.session.query(EmpleadoModel).get_or_404(id)
        if current_user.rol != "admin" and empleado.usuario_id != current_user.id:
            return {"message": "Sin permiso para consultar este empleado"}, 403
        return empleado.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        empleado = db.session.query(EmpleadoModel).get_or_404(id)
        apply_user_updates(db, empleado.usuario, json_body(USER_FIELDS))
        db.session.commit()
        return empleado.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        empleado = db.session.query(EmpleadoModel).get_or_404(id)
        # Se borra la cuenta completa: un usuario sin rol no tiene sentido en el sistema.
        return delete_entity(empleado.usuario, "Empleado eliminado con éxito")


class Empleados(Resource):
    @role_required(["admin"])
    def get(self):
        query = db.session.query(EmpleadoModel).join(UsuarioModel, EmpleadoModel.usuario_id == UsuarioModel.id)
        q = request.args.get("q", "").strip()
        if q:
            like = f"%{q}%"
            query = query.filter(or_(UsuarioModel.nombre.ilike(like), UsuarioModel.email.ilike(like)))
        return paginate_response(query.order_by(EmpleadoModel.id), "empleados")

    @role_required(["admin"])
    def post(self):
        # Alta completa en una llamada: usuario (con contraseña hasheada) + empleado.
        campos = user_fields(json_body(USER_FIELDS))
        ensure_unique_user(db, campos["email"], campos["dni"])
        empleado = EmpleadoModel(usuario=UsuarioModel.from_json(campos))
        db.session.add(empleado)
        db.session.commit()
        return empleado.to_json(), 201
