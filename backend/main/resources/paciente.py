from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from sqlalchemy import or_
from werkzeug.exceptions import BadRequest
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.auth.clinical import FORBIDDEN, own_professional_id, professional_has_patient
from main.models import PacienteModel, FichaModel, UsuarioModel
from main.models.paciente import ESTADOS_VALIDACION, ESTADOS_ACCESO
from main.utils.validation import json_body, choice, query_bool, existing
from .. import db


def acceso_update(paciente, estado_acceso, motivo):
    """Aplica estado_acceso/motivo_suspension validados."""
    choice(estado_acceso, "estado_acceso", ESTADOS_ACCESO)
    if estado_acceso == "activo":
        motivo = None
    elif motivo is not None:
        if not isinstance(motivo, str) or len(motivo.strip()) > 100:
            raise BadRequest("motivo_suspension debe ser texto de hasta 100 caracteres")
        motivo = motivo.strip() or None
    paciente.estado_acceso = estado_acceso
    paciente.motivo_suspension = motivo


class Paciente(Resource):
    @jwt_required()
    def get(self, id):
        paciente = db.session.query(PacienteModel).get_or_404(id)
        usuario = current_user
        permitido = usuario.rol in ("admin", "empleado") or paciente.usuario_id == usuario.id
        if usuario.rol == "profesional":
            permitido = permitido or professional_has_patient(paciente.id)
        if not permitido:
            return {"message": "Sin permiso para consultar este paciente"}, 403
        return paciente.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        paciente = db.session.query(PacienteModel).get_or_404(id)
        data = json_body({"estado_validacion", "estado_acceso", "motivo_suspension"})
        if "estado_validacion" in data:
            paciente.estado_validacion = choice(data["estado_validacion"], "estado_validacion", ESTADOS_VALIDACION)
        if "estado_acceso" in data or "motivo_suspension" in data:
            acceso_update(
                paciente,
                data.get("estado_acceso", paciente.estado_acceso),
                data.get("motivo_suspension", paciente.motivo_suspension),
            )
        db.session.commit()
        return paciente.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        paciente = db.session.query(PacienteModel).get_or_404(id)
        return delete_entity(paciente, "Paciente eliminado con éxito")


class PacienteValidacion(Resource):
    # La validación la hace un empleado en la primera visita (o el admin).
    @role_required(["admin", "empleado"])
    def put(self, id):
        paciente = db.session.query(PacienteModel).get_or_404(id)
        paciente.estado_validacion = "validado"
        db.session.commit()
        return paciente.to_json(), 200


class PacienteAcceso(Resource):
    @role_required(["admin", "profesional", "empleado"])
    def put(self, id):
        paciente = db.session.query(PacienteModel).get_or_404(id)
        if current_user.rol == "profesional" and not professional_has_patient(paciente.id):
            return FORBIDDEN
        data = json_body({"estado_acceso", "motivo_suspension"})
        if "estado_acceso" not in data:
            raise BadRequest("estado_acceso es obligatorio")
        acceso_update(paciente, data["estado_acceso"], data.get("motivo_suspension"))
        db.session.commit()
        return paciente.to_json(), 200


class Pacientes(Resource):
    @role_required(["admin", "profesional", "empleado"])
    def get(self):
        params = request.args

        query = db.session.query(PacienteModel).join(UsuarioModel, PacienteModel.usuario_id == UsuarioModel.id)

        if current_user.rol == "profesional":
            # Un profesional ve a sus pacientes (con ficha propia) y a todos los pacientes VALIDADOS,
            # para poder crearles una ficha. Con ?mios=1 solo ve los suyos.
            propios = PacienteModel.fichas.any(FichaModel.profesional_id == own_professional_id())
            if query_bool(params, "mios"):
                query = query.filter(propios)
            else:
                query = query.filter(or_(PacienteModel.estado_validacion == "validado", propios))

        # filtros
        if "estado_validacion" in params:
            query = query.filter(PacienteModel.estado_validacion == params["estado_validacion"])
        if "estado_acceso" in params:
            query = query.filter(PacienteModel.estado_acceso == params["estado_acceso"])
        if "usuario_id" in params:
            query = query.filter(PacienteModel.usuario_id == params["usuario_id"])
        if params.get("q"):
            like = f"%{params['q'].strip()}%"
            query = query.filter(or_(UsuarioModel.nombre.ilike(like), UsuarioModel.dni.ilike(like)))
        if params.get("nombre"):
            query = query.filter(UsuarioModel.nombre.ilike(f"%{params['nombre'].strip()}%"))
        if params.get("dni"):
            query = query.filter(UsuarioModel.dni.ilike(f"%{params['dni'].strip()}%"))

        return paginate_response(query.order_by(PacienteModel.id), "pacientes")

    @role_required(["admin"])
    def post(self):
        data = json_body()
        paciente = PacienteModel.from_json(data)
        choice(paciente.estado_validacion, "estado_validacion", ESTADOS_VALIDACION)
        choice(paciente.estado_acceso, "estado_acceso", ESTADOS_ACCESO)
        existing(db, UsuarioModel, paciente.usuario_id, "usuario_id")
        db.session.add(paciente)
        db.session.commit()
        return paciente.to_json(), 201
