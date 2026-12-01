from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from werkzeug.exceptions import BadRequest
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required, clinical_access
from main.auth.clinical import scope, get_managed_or_404, own_professional_id
from main.models import FichaModel, PacienteModel, ProfesionalModel
from main.utils.validation import json_body, text, existing
from .. import db


class Ficha(Resource):
    @jwt_required()
    @clinical_access
    def get(self, id):
        ficha = scope(db.session.query(FichaModel), FichaModel, "ficha").filter(FichaModel.id == id).first_or_404()
        return ficha.to_json(), 200

    @role_required(["admin", "profesional"])
    def put(self, id):
        ficha = get_managed_or_404(FichaModel, id)
        allowed = {"diagnostico", "motivo_consulta", "antecedentes", "estado"}
        if current_user.rol == "admin":
            allowed = allowed | {"profesional_id"}
        data = json_body(allowed)
        for field in ("diagnostico", "motivo_consulta"):
            if field in data:
                setattr(ficha, field, text(data, field, 200))
        if "antecedentes" in data:
            ficha.antecedentes = text(data, "antecedentes", 200, required=False, default="") or ""
        if "estado" in data:
            ficha.estado = text(data, "estado", 20)
        if "profesional_id" in data:
            ficha.profesional_id = existing(db, ProfesionalModel, data["profesional_id"], "profesional_id").id
        db.session.commit()
        return ficha.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        ficha = db.session.query(FichaModel).get_or_404(id)
        return delete_entity(ficha, "Ficha eliminada con éxito")


class Fichas(Resource):
    @jwt_required()
    @clinical_access
    def get(self):
        params = request.args
        query = scope(db.session.query(FichaModel), FichaModel, "ficha")

        if "estado" in params:
            query = query.filter(FichaModel.estado == params["estado"])
        if "profesional_id" in params:
            query = query.filter(FichaModel.profesional_id == params["profesional_id"])
        if "paciente_id" in params:
            query = query.filter(FichaModel.paciente_id == params["paciente_id"])

        return paginate_response(query.order_by(FichaModel.id.desc()), "fichas", default_per_page=2, max_per_page=100)

    @role_required(["admin", "profesional"])
    def post(self):
        data = json_body()
        paciente = existing(db, PacienteModel, data.get("paciente_id"), "paciente_id")
        if paciente.estado_validacion != "validado":
            raise BadRequest("Solo se puede crear una ficha para un paciente validado")

        if current_user.rol == "profesional":
            profesional_id = own_professional_id()
        else:
            profesional_id = existing(db, ProfesionalModel, data.get("profesional_id"), "profesional_id").id

        ficha = FichaModel(
            paciente_id=paciente.id,
            profesional_id=profesional_id,
            diagnostico=text(data, "diagnostico", 200),
            motivo_consulta=text(data, "motivo_consulta", 200),
            antecedentes=text(data, "antecedentes", 200, required=False, default="") or "",
            estado=text(data, "estado", 20, required=False, default="activa"),
        )
        db.session.add(ficha)
        db.session.commit()
        return ficha.to_json(), 201
