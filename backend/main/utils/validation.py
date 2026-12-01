"""Validaciones de entrada compartidas por los recursos. Lanzan excepciones HTTP (400/409)."""
from datetime import datetime
from flask import request
from werkzeug.exceptions import BadRequest, Conflict

USER_FIELDS = frozenset({"nombre", "email", "telefono", "dni", "contrasena"})


def json_body(allowed=None, error_message=None):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise BadRequest("Se requiere un cuerpo JSON (objeto)")
    if allowed is not None and set(data) - set(allowed):
        raise BadRequest(error_message or ("Campos permitidos: " + ", ".join(sorted(allowed))))
    return data


def parse_date(value, field="fecha"):
    """Acepta YYYY-MM-DD (formato oficial) y, por compatibilidad, DD-MM-YYYY."""
    if isinstance(value, str):
        for fmt in ("%Y-%m-%d", "%d-%m-%Y"):
            try:
                return datetime.strptime(value.strip(), fmt).date()
            except ValueError:
                continue
    raise BadRequest(f"{field} inválida: usar el formato YYYY-MM-DD")


def text(data, field, max_len=None, required=True, default=None):
    value = data.get(field)
    if value is None:
        if required:
            raise BadRequest(f"{field} es obligatorio")
        return default
    if not isinstance(value, str):
        raise BadRequest(f"{field} debe ser texto")
    value = value.strip()
    if required and not value:
        raise BadRequest(f"{field} es obligatorio")
    if max_len is not None and len(value) > max_len:
        raise BadRequest(f"{field} supera los {max_len} caracteres")
    return value


def integer(value, field, minimum=1, maximum=None):
    if isinstance(value, bool) or not isinstance(value, int):
        if isinstance(value, str) and value.strip().lstrip("-").isdigit():
            value = int(value)
        else:
            raise BadRequest(f"{field} debe ser un entero")
    if value < minimum or (maximum is not None and value > maximum):
        raise BadRequest(f"{field} fuera de rango")
    return value


def boolean(value, field):
    if not isinstance(value, bool):
        raise BadRequest(f"{field} debe ser booleano")
    return value


def query_bool(params, name):
    return params.get(name, "").lower() in ("true", "1", "yes")


def existing(db, model, value, field):
    value = integer(value, field)
    obj = db.session.get(model, value)
    if obj is None:
        raise BadRequest(f"{field} inexistente")
    return obj


def choice(value, field, options):
    if value not in options:
        raise BadRequest(f"{field} inválido: debe ser uno de {', '.join(options)}")
    return value


def user_fields(data, required=True):
    """Valida los datos personales de un usuario. Devuelve un dict solo con los campos presentes."""
    limits = {"nombre": 100, "email": 100, "telefono": 20, "dni": 10}
    out = {}
    for field, limit in limits.items():
        if field in data or required:
            out[field] = text(data, field, limit, required=True)
    if "email" in out and ("@" not in out["email"] or " " in out["email"]):
        raise BadRequest("email inválido")
    if "contrasena" in data or required:
        password = data.get("contrasena")
        if not isinstance(password, str) or not password:
            raise BadRequest("contrasena es obligatorio")
        out["contrasena"] = password
    return out


def ensure_unique_user(db, email=None, dni=None, exclude_id=None):
    from main.models import UsuarioModel

    for field, value in (("email", email), ("dni", dni)):
        if value is None:
            continue
        query = db.session.query(UsuarioModel.id).filter(getattr(UsuarioModel, field) == value)
        if exclude_id is not None:
            query = query.filter(UsuarioModel.id != exclude_id)
        if query.first() is not None:
            raise Conflict(f"Ya existe un usuario con ese {field}")


def apply_user_updates(db, usuario, data):
    """Valida y aplica cambios en los datos personales de un UsuarioModel."""
    campos = user_fields({k: v for k, v in data.items() if k in USER_FIELDS}, required=False)
    ensure_unique_user(db, campos.get("email"), campos.get("dni"), exclude_id=usuario.id)
    for key, value in campos.items():
        if key == "contrasena":
            usuario.set_password(value)
        else:
            setattr(usuario, key, value)
