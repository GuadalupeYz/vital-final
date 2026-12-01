from .. import db
from .mixins import TimestampMixin
from werkzeug.security import generate_password_hash, check_password_hash
import hmac

HASH_PREFIXES = ("scrypt:", "pbkdf2:")


def hash_password(raw):
    return generate_password_hash(raw)


def is_hashed(stored):
    return isinstance(stored, str) and stored.startswith(HASH_PREFIXES)


class Usuario(TimestampMixin, db.Model):
    email = db.Column(db.String(100), nullable=False, unique=True)
    contrasena = db.Column(db.String(255), nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    telefono = db.Column(db.String(20), nullable=False)
    dni = db.Column(db.String(10), nullable=False, unique=True)

    # 1:1 con Admin, Paciente, Profesional, Empleado
    admin = db.relationship(
        "Admin",
        back_populates="usuario",
        uselist=False,
        cascade="all, delete-orphan",
        single_parent=True,
    )
    paciente = db.relationship(
        "Paciente",
        back_populates="usuario",
        uselist=False,
        cascade="all, delete-orphan",
        single_parent=True,
    )
    profesional = db.relationship(
        "Profesional",
        back_populates="usuario",
        uselist=False,
        cascade="all, delete-orphan",
        single_parent=True,
    )

    empleado = db.relationship(
        "Empleado",
        back_populates="usuario",
        uselist=False,
        cascade="all, delete-orphan",
        single_parent=True,
    )

    # 1:N con Notificacion
    notificaciones = db.relationship(
        "Notificacion", back_populates="usuario", cascade="all, delete-orphan"
    )

    @property
    def rol(self):
        if self.admin is not None:
            return "admin"
        if self.profesional is not None:
            return "profesional"
        if self.empleado is not None:
            return "empleado"
        if self.paciente is not None:
            return "paciente"
        return None

    def set_password(self, raw):
        self.contrasena = hash_password(raw)

    def check_password(self, raw):
        """Devuelve True si la contraseña coincide. Acepta contraseñas heredadas en texto plano."""
        stored = self.contrasena or ""
        if is_hashed(stored):
            return check_password_hash(stored, raw)
        return hmac.compare_digest(stored.encode(), str(raw).encode())

    @property
    def password_needs_upgrade(self):
        return not is_hashed(self.contrasena)

    def __repr__(self):
        return "<Usuario: %r>" % (self.email)

    def to_json_contact(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
            "email": str(self.email),
            "telefono": str(self.telefono),
            "dni": str(self.dni),
        }

    def session_json(self):
        """Usuario + rol + datos de paciente/profesional (login y /auth/me)."""
        return {
            "usuario": self.to_json(),
            "rol": self.rol,
            "paciente": self.paciente.to_json_estado() if self.paciente else None,
            "profesional": self.profesional.to_json_session() if self.profesional else None,
            "admin": {"id": self.admin.id} if self.admin else None,
            "empleado": {"id": self.empleado.id} if self.empleado else None,
        }

    def to_json(self):
        usuario_json = {
            "id": self.id,
            "email": str(self.email),
            "nombre": str(self.nombre),
            "telefono": str(self.telefono),
            "dni": str(self.dni),
            # contrasena NO se expone en el JSON
            **self.timestamps_json(),
            "rol": self.rol,
        }
        if self.paciente is not None:
            usuario_json["estado_validacion"] = self.paciente.estado_validacion
            usuario_json["estado_acceso"] = self.paciente.estado_acceso
            usuario_json["motivo_suspension"] = self.paciente.motivo_suspension
        if self.profesional is not None:
            usuario_json["estado"] = self.profesional.estado
        return usuario_json

    def to_json_short(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
            "email": str(self.email),
        }

    @staticmethod
    def from_json(usuario_json):
        email = usuario_json.get("email")
        contrasena = usuario_json.get("contrasena")
        contrasena = hash_password(contrasena) if contrasena else contrasena
        nombre = usuario_json.get("nombre")
        telefono = usuario_json.get("telefono")
        dni = usuario_json.get("dni")
        return Usuario(
            email=email,
            contrasena=contrasena,
            nombre=nombre,
            telefono=telefono,
            dni=dni,
        )
