from flask import Blueprint, jsonify
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException
from .. import db
from main.models import UsuarioModel, AdminModel, PacienteModel, ProfesionalModel, EmpleadoModel
from flask_jwt_extended import create_access_token, verify_jwt_in_request, current_user, jwt_required
from main.auth.decorators import suspended_professional_response
from main.utils import mail
from main.utils.validation import json_body, user_fields, ensure_unique_user, choice, text
from main.models.profesional import TIPOS


auth = Blueprint("auth", __name__, url_prefix="/auth")


@auth.errorhandler(HTTPException)
def http_error(e):
    return jsonify({"message": e.description}), e.code


@auth.route("/login", methods=["POST"])
def login():
    data = json_body()
    email = data.get("email")
    contrasena = data.get("contrasena")

    if not email or not contrasena or not isinstance(email, str) or not isinstance(contrasena, str):
        return {"message": "Email y contraseña son obligatorios"}, 400

    usuario = db.session.query(UsuarioModel).filter_by(email=email).first()

    if not usuario or not usuario.check_password(contrasena):
        return {"message": "Email o contraseña incorrectos"}, 401

    # Migración transparente: las contraseñas guardadas en texto plano pasan a hash al primer login correcto.
    if usuario.password_needs_upgrade:
        usuario.set_password(contrasena)
        db.session.commit()

    blocked = suspended_professional_response(usuario)
    if blocked:
        return blocked

    access_token = create_access_token(identity=usuario.id)
    mail.send_mail(
        to=usuario.email,
        subject="¡Se ha iniciado sesión!",
        template="mail/login_notification",
    )

    return {"access_token": access_token, **usuario.session_json()}, 200


@auth.route("/me", methods=["GET"])
@jwt_required()
def me():
    return current_user.session_json(), 200


@auth.route("/register", methods=["POST"])
def register():
    data = json_body()
    rol = data.get("rol")

    if rol not in ("admin", "paciente", "profesional", "empleado"):
        return {"message": "Rol inválido. Debe ser: admin, paciente, profesional o empleado"}, 400

    # El registro público solo crea pacientes. El alta de otros roles es administrativa.
    if rol != "paciente":
        verify_jwt_in_request()
        if current_user.rol != "admin":
            return {"message": "Solo un administrador puede crear este rol"}, 403

    campos = user_fields(data)
    tipo = choice(text(data, "tipo", 20, required=False, default="kinesiologo"), "tipo", TIPOS) if rol == "profesional" else None
    ensure_unique_user(db, email=campos["email"], dni=campos["dni"])

    usuario = UsuarioModel.from_json({**campos, "rol": rol})
    db.session.add(usuario)
    try:
        db.session.flush()

        if rol == "admin":
            entidad = AdminModel(usuario_id=usuario.id)
        elif rol == "paciente":
            entidad = PacienteModel(usuario_id=usuario.id)
        elif rol == "empleado":
            entidad = EmpleadoModel(usuario_id=usuario.id)
        else:
            entidad = ProfesionalModel(usuario_id=usuario.id, tipo=tipo)

        db.session.add(entidad)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return {"message": "Ya existe un usuario con ese email o dni"}, 409

    access_token = create_access_token(identity=usuario.id)

    mail.send_mail(
        to=usuario.email,
        subject="¡Bienvenido/a!",
        template="mail/welcome",
    )

    return {"access_token": access_token, **usuario.session_json()}, 201
