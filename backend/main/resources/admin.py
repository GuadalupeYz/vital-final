from flask_restful import Resource
from flask import request
from .crud import apply_attrs, delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import AdminModel
from main.utils.validation import json_body
from .. import db


class Admin(Resource):
    @role_required(["admin"])
    def get(self, id):
        admin = db.session.query(AdminModel).get_or_404(id)
        return admin.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        admin = db.session.query(AdminModel).get_or_404(id)
        return apply_attrs(admin)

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

        return paginate_response(query, "admins", default_per_page=2, max_per_page=100)

    @role_required(["admin"])
    def post(self):
        admin = AdminModel.from_json(json_body())
        db.session.add(admin)
        db.session.commit()
        return admin.to_json(), 201
