from flask_restful import Resource
from flask import request
from flask_jwt_extended import jwt_required, current_user
from sqlalchemy import or_
from werkzeug.exceptions import BadRequest
from .crud import delete_entity
from .pagination import paginate_response
from main.auth.decorators import role_required
from main.models import ProfesionalModel, FichaModel, UsuarioModel, EspecialidadModel
from main.models.profesional import TIPOS, ESTADOS
from main.utils.validation import (
    USER_FIELDS, json_body, user_fields, ensure_unique_user, apply_user_updates, choice, text, existing,
)
from .. import db


def parse_especialidades(raw):
    """Acepta ["Nombre", ...] o [{"nombre": ..., "descripcion": ...}]. Devuelve [(nombre, descripcion)]."""
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise BadRequest("especialidades debe ser una lista")
    result = []
    for item in raw:
        if isinstance(item, str):
            item = {"nombre": item}
        if not isinstance(item, dict):
            raise BadRequest("Cada especialidad debe ser un nombre o un objeto {nombre, descripcion}")
        nombre = text(item, "nombre", 100)
        descripcion = text(item, "descripcion", 200, required=False, default=nombre)
        if all(nombre.lower() != n.lower() for n, _ in result):
            result.append((nombre, descripcion))
    return result


def sync_especialidades(profesional, especialidades):
    wanted = {n.lower(): (n, d) for n, d in especialidades}
    for esp in list(profesional.especialidades):
        if esp.nombre.lower() in wanted:
            wanted.pop(esp.nombre.lower())
        else:
            profesional.especialidades.remove(esp)
    for nombre, descripcion in wanted.values():
        profesional.especialidades.append(EspecialidadModel(nombre=nombre, descripcion=descripcion))


class Profesional(Resource):
    @jwt_required()
    def get(self, id):
        profesional = db.session.query(ProfesionalModel).get_or_404(id)
        usuario = current_user
        permitido = usuario.rol == "admin" or profesional.usuario_id == usuario.id
        if usuario.rol == "paciente":
            permitido = permitido or db.session.query(FichaModel).filter_by(
                paciente_id=usuario.paciente.id,
                profesional_id=profesional.id,
            ).first() is not None
        if not permitido:
            return {"message": "Sin permiso para consultar este profesional"}, 403
        return profesional.to_json(), 200

    @role_required(["admin"])
    def put(self, id):
        profesional = db.session.query(ProfesionalModel).get_or_404(id)
        data = json_body({"tipo", "estado", "descripcion", "especialidades"} | USER_FIELDS)

        if "tipo" in data:
            profesional.tipo = choice(data["tipo"], "tipo", TIPOS)
        if "estado" in data:
            profesional.estado = choice(data["estado"], "estado", ESTADOS)
        if "descripcion" in data:
            profesional.descripcion = text(data, "descripcion", 300, required=False)
        especialidades = parse_especialidades(data["especialidades"]) if "especialidades" in data else None

        apply_user_updates(db, profesional.usuario, data)
        if especialidades is not None:
            sync_especialidades(profesional, especialidades)
        db.session.commit()
        return profesional.to_json(), 200

    @role_required(["admin"])
    def delete(self, id):
        profesional = db.session.query(ProfesionalModel).get_or_404(id)
        return delete_entity(profesional, "Profesional eliminado con éxito")


class Profesionales(Resource):
    @role_required(["admin"])
    def get(self):
        params = request.args

        # filtros
        query = db.session.query(ProfesionalModel).join(UsuarioModel, ProfesionalModel.usuario_id == UsuarioModel.id)
        if "estado" in params:
            query = query.filter(ProfesionalModel.estado == params["estado"])
        if "tipo" in params:
            query = query.filter(ProfesionalModel.tipo == params["tipo"])
        if "usuario_id" in params:
            query = query.filter(ProfesionalModel.usuario_id == params["usuario_id"])
        if params.get("especialidad"):
            query = query.filter(ProfesionalModel.especialidades.any(
                EspecialidadModel.nombre.ilike(f"%{params['especialidad'].strip()}%")))
        if params.get("q"):
            like = f"%{params['q'].strip()}%"
            query = query.filter(or_(UsuarioModel.nombre.ilike(like), UsuarioModel.email.ilike(like)))

        return paginate_response(query.order_by(ProfesionalModel.id), "profesionales")

    @role_required(["admin"])
    def post(self):
        data = json_body()

        if "usuario_id" in data and "email" not in data:
            # Compatibilidad: vincular un usuario ya existente.
            profesional = ProfesionalModel.from_json(data)
            choice(profesional.tipo, "tipo", TIPOS)
            choice(profesional.estado, "estado", ESTADOS)
            existing(db, UsuarioModel, profesional.usuario_id, "usuario_id")
            db.session.add(profesional)
            db.session.commit()
            return profesional.to_json(), 201

        # Alta completa en una sola llamada: usuario + profesional + especialidades.
        campos = user_fields(data)
        tipo = choice(text(data, "tipo", 20, required=False, default="kinesiologo"), "tipo", TIPOS)
        estado = choice(text(data, "estado", 20, required=False, default="activo"), "estado", ESTADOS)
        descripcion = text(data, "descripcion", 300, required=False)
        especialidades = parse_especialidades(data.get("especialidades"))
        ensure_unique_user(db, campos["email"], campos["dni"])

        usuario = UsuarioModel.from_json(campos)
        profesional = ProfesionalModel(tipo=tipo, estado=estado, descripcion=descripcion, usuario=usuario)
        for nombre, desc in especialidades:
            profesional.especialidades.append(EspecialidadModel(nombre=nombre, descripcion=desc))
        db.session.add(usuario)
        db.session.add(profesional)
        db.session.commit()
        return profesional.to_json(), 201
