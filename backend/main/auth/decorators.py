from .. import db
from .. import jwt
from functools import wraps
from flask_jwt_extended import verify_jwt_in_request, current_user
from main.models import UsuarioModel


def suspended_professional_response(usuario):
    if usuario is not None and usuario.profesional is not None and usuario.profesional.estado == "suspendido":
        return {"message": "Cuenta suspendida"}, 403
    return None


def patient_block_response(usuario):
    """403 con el motivo si el paciente no tiene acceso a sus datos clínicos."""
    paciente = usuario.paciente if usuario is not None else None
    if usuario is None or usuario.rol != "paciente" or paciente is None:
        return None
    motivo = paciente.bloqueo
    if motivo is None:
        return None
    message = (
        "Tu cuenta está pendiente de validación por la clínica"
        if motivo == "pendiente_validacion"
        else "Tu acceso está suspendido"
    )
    return {
        "message": message,
        "motivo": motivo,
        "motivo_suspension": paciente.motivo_suspension if motivo == "suspendido" else None,
    }, 403


# Decorador para restringir el acceso a usuarios por rol
def role_required(roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            # Consultar el rol actual evita conservar privilegios de un JWT antiguo.
            if current_user.rol in roles:
                return fn(*args, **kwargs)
            else:
                return {"message": "Rol sin permisos de acceso al recurso"}, 403

        return wrapper

    return decorator


def clinical_access(fn):
    """Bloquea (403) los datos clínicos a pacientes sin validar o suspendidos. Va debajo de @jwt_required()."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        blocked = patient_block_response(current_user)
        if blocked:
            return blocked
        return fn(*args, **kwargs)

    return wrapper


# Define el atributo que se utilizará para identificar el usuario
@jwt.user_identity_loader
def user_identity_lookup(identity):
    return str(identity)


# Define que atributos se guardarán dentro del token
@jwt.additional_claims_loader
def add_claims_to_access_token(identity):
    usuario = db.session.query(UsuarioModel).get(identity)
    if usuario is None:
        return {}
    claims = {
        "rol": usuario.rol,
        "id": usuario.id,
        "email": usuario.email,
    }
    if usuario.paciente is not None:
        # Solo informativo: la fuente de verdad es GET /auth/me.
        claims["estado_validacion"] = usuario.paciente.estado_validacion
        claims["estado_acceso"] = usuario.paciente.estado_acceso
    return claims


# Recuperar el objeto usuario desde la identidad del token
@jwt.user_lookup_loader
def user_lookup_callback(_jwt_header, jwt_data):
    identity = jwt_data["sub"]
    return db.session.query(UsuarioModel).get(identity)
