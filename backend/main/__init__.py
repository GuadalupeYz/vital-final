from flask import Flask, request
from dotenv import load_dotenv
from .auth.api import JWTApi
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, verify_jwt_in_request, get_current_user
from flask_mail import Mail
from flask_cors import CORS
from datetime import timedelta
from sqlalchemy.exc import LegacyAPIWarning
import os
import warnings

# iniciamos la base de datos
db = SQLAlchemy()
# iniciamos jwt
jwt = JWTManager()
# iniciamos mail
mail = Mail()


# inicializando la app flask
def create_app():
    # Las consultas usan db.session.query(Modelo).get(id) / get_or_404(id), como en la Clase 4.
    # SQLAlchemy 2 las marca como "legacy" (siguen funcionando); se silencia solo esa advertencia.
    warnings.filterwarnings("ignore", category=LegacyAPIWarning)

    app = Flask(__name__)
    api = JWTApi()

    load_dotenv()

    # permitimos peticiones desde el front de Angular
    CORS(app, origins=["http://localhost:4200", "http://127.0.0.1:4200"])

    db_path = os.path.abspath(
        os.path.join(os.getenv("DATABASE_PATH"), os.getenv("DATABASE_NAME"))
    )
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    if not os.path.exists(db_path):
        open(db_path, "a").close()

    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///" + db_path

    # configuración JWT
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(
        hours=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES", 24))
    )

    db.init_app(app)
    jwt.init_app(app)

    # configuracion mail
    app.config["MAIL_SERVER"] = os.getenv("MAIL_SERVER")
    app.config["MAIL_PORT"] = int(os.getenv("MAIL_PORT", 587))
    app.config["MAIL_USE_TLS"] = os.getenv("MAIL_USE_TLS", "true").lower() == "true"
    app.config["MAIL_USERNAME"] = os.getenv("MAIL_USERNAME")
    app.config["MAIL_PASSWORD"] = os.getenv("MAIL_PASSWORD")
    app.config["MAIL_DEFAULT_SENDER"] = os.getenv("MAIL_SENDER")
    mail.init_app(app)

    from main.auth import decorators
    from main.auth.routes import auth
    from main.migrations import run_migrations

    # Agrega columnas nuevas a bases existentes (idempotente; no crea ni borra tablas).
    with app.app_context():
        run_migrations(db)

    app.register_blueprint(auth)

    @app.before_request
    def block_suspended_professional():
        """Un profesional suspendido pierde el acceso aunque conserve un token vigente."""
        if request.method == "OPTIONS":
            return None
        try:
            verify_jwt_in_request(optional=True)
            usuario = get_current_user()
        except Exception:
            return None  # los errores de JWT los reporta cada endpoint protegido
        return decorators.suspended_professional_response(usuario)

    import main.resources as resources

    routes = [
        # Pacientes
        (resources.PacienteResource, "/paciente/<id>"),
        (resources.PacientesResource, "/pacientes"),
        (resources.PacienteValidacionResource, "/paciente/<int:id>/validacion"),
        (resources.PacienteAccesoResource, "/paciente/<int:id>/acceso"),
        # Profesionales
        (resources.ProfesionalResource, "/profesional/<id>"),
        (resources.ProfesionalesResource, "/profesionales"),
        # Fichas
        (resources.FichaResource, "/ficha/<id>"),
        (resources.FichasResource, "/fichas"),
        # Planes
        (resources.PlanResource, "/plan/<id>"),
        (resources.PlanesResource, "/planes"),
        (resources.PlanEnviarEmailResource, "/plan/<int:id>/enviar-email"),
        # Público (sin autenticación)
        (resources.PublicStaffResource, "/public/staff"),
        # Empleados (recepción)
        (resources.EmpleadoResource, "/empleado/<id>"),
        (resources.EmpleadosResource, "/empleados"),
        # Admins
        (resources.AdminResource, "/admin/<id>"),
        (resources.AdminsResource, "/admins"),
        # Notificaciones
        (resources.NotificacionResource, "/notificacion/<id>"),
        (resources.NotificacionesResource, "/notificaciones"),
        # Usuarios
        (resources.UsuarioResource, "/usuario/<id>"),
        (resources.UsuariosResource, "/usuarios"),
        # Especialidades
        (resources.EspecialidadResource, "/especialidad/<id>"),
        (resources.EspecialidadesResource, "/especialidades"),
        # Turnos
        (resources.TurnoResource, "/turno/<id>"),
        (resources.TurnosResource, "/turnos"),
        # Planes Ejercicio
        (resources.PlanEjercicioResource, "/plan_ejercicio/<id>"),
        (resources.PlanesEjercicioResource, "/planes_ejercicio"),
        # Ejercicios
        (resources.EjercicioResource, "/ejercicio/<id>"),
        (resources.EjerciciosResource, "/ejercicios"),
        # Notas
        (resources.NotaResource, "/nota/<id>"),
        (resources.NotasResource, "/notas"),
        # IA
        (resources.IAEspecialidadResource, "/ia/especialidad-demandada"),
        (resources.IAPacientesEstancadosResource, "/ia/pacientes-estancados"),
        (resources.IAInformeProfesionalesResource, "/ia/informe-profesionales"),
    ]
    for resource, path in routes:
        api.add_resource(resource, path)

    api.init_app(app)

    return app
