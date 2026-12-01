from flask_jwt_extended import current_user
from sqlalchemy import false
from werkzeug.exceptions import Forbidden
from main.models import PacienteModel, ProfesionalModel, FichaModel, PlanModel
from .. import db

FORBIDDEN = ({"message": "Sin permiso sobre este recurso"}, 403)


def own_professional_id():
    if current_user.rol == "profesional" and current_user.profesional is not None:
        return current_user.profesional.id
    return None


def can_manage_ficha(ficha):
    """Admin: cualquier ficha. Profesional: solo las propias."""
    if current_user.rol == "admin":
        return True
    return current_user.rol == "profesional" and ficha.profesional_id == own_professional_id()


def get_managed_or_404(model, id, get_ficha=lambda obj: obj):
    obj = db.session.query(model).get_or_404(id)
    if not can_manage_ficha(get_ficha(obj)):
        raise Forbidden("Sin permiso sobre este recurso")
    return obj


def professional_has_patient(paciente_id):
    pid = own_professional_id()
    if pid is None:
        return False
    return db.session.query(FichaModel.id).filter_by(paciente_id=paciente_id, profesional_id=pid).first() is not None


def ficha_access():
    if current_user.rol == "paciente":
        return FichaModel.paciente.has(PacienteModel.usuario_id == current_user.id)
    if current_user.rol == "profesional":
        return FichaModel.profesional.has(ProfesionalModel.usuario_id == current_user.id)
    return false()


def scope(query, model, kind):
    if current_user.rol == "admin":
        return query
    if current_user.rol == "empleado":
        # Recepción: ve todos los turnos, pero ningún dato clínico (fichas, planes, notas).
        return query if kind == "turno" else query.filter(false())
    condition = ficha_access()
    if kind == "ficha":
        return query.filter(condition)
    if kind == "plan":
        return query.filter(model.ficha.has(condition))
    if kind in ("nota", "assignment"):
        return query.filter(model.plan.has(PlanModel.ficha.has(condition)))
    if kind == "turno":
        if current_user.rol == "paciente":
            return query.filter(model.paciente.has(PacienteModel.usuario_id == current_user.id))
        if current_user.rol == "profesional":
            return query.filter(model.paciente.has(PacienteModel.fichas.any(condition)))
    return query.filter(false())
