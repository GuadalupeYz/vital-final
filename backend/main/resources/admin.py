from flask_restful import Resource
from flask import request
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import AdminModel, UsuarioModel
from main.utils.validation import json_body, existing
from .. import db


class Admin(Resource):
    @role_required(["admin"])
    def get(self, id):
        admin = db.session.query(AdminModel).get_or_404(id)
        return admin.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        # Un admin no tiene campos propios editables. Cambiar usuario_id convertiría a otra cuenta
        # en administradora, así que no se permite; los datos personales se editan en /usuario/<id>.
        db.session.query(AdminModel).get_or_404(id)
        json_body()
        return {"message": "Admin no tiene campos editables; los datos personales se editan en /usuario/<id>"}, 400

    @role_required(["admin"])
    def delete(self, id):
        admin = db.session.query(AdminModel).get_or_404(id)
        return delete_entity(admin, "Admin eliminado con éxito")


class Admins(Resource):
    @role_required(["admin"])
    def get(self):
        usuario_id = request.args.get("usuario_id", type=int)
        fecha_desde = request.args.get("fecha_desde")

        query = db.session.query(AdminModel)
        if usuario_id:
            query = query.filter(AdminModel.usuario_id == usuario_id)
        if fecha_desde:
            query = query.filter(AdminModel.create_at >= fecha_desde)

        return paginate_response(query.order_by(AdminModel.id), "admins", default_per_page=2, max_per_page=100)

    @role_required(["admin"])
    def post(self):
        data = json_body({"usuario_id"})
        usuario = existing(db, UsuarioModel, data.get("usuario_id"), "usuario_id")
        if usuario.rol is not None:
            return {"message": f"El usuario ya tiene el rol {usuario.rol}"}, 409
        admin = AdminModel(usuario_id=usuario.id)
        db.session.add(admin)
        db.session.commit()
        return admin.to_json(), 201
