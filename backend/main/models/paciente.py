from .. import db
from .mixins import TimestampMixin

ESTADOS_VALIDACION = ("espera_validacion", "validado")
ESTADOS_ACCESO = ("activo", "suspendido")
MOTIVOS_SUSPENSION = ("sesiones_impagas", "alta_pendiente")


class Paciente(TimestampMixin, db.Model):
    # FK hacia usuario (1:1)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), nullable=False)
    # 'espera_validacion' | 'validado'
    estado_validacion = db.Column(db.String(20), nullable=False, default="espera_validacion")
    # 'activo' | 'suspendido'
    estado_acceso = db.Column(db.String(20), nullable=False, default="activo", server_default="activo")
    # null | 'sesiones_impagas' | 'alta_pendiente' | texto libre corto
    motivo_suspension = db.Column(db.String(100), nullable=True)

    # 1:1 con Usuario
    usuario = db.relationship("Usuario", back_populates="paciente", uselist=False, single_parent=True)

    # 1:N con Turno y Ficha
    turnos = db.relationship("Turno", back_populates="paciente", cascade="all, delete-orphan")
    fichas = db.relationship("Ficha", back_populates="paciente", cascade="all, delete-orphan")

    def __repr__(self):
        return "<Paciente: %r>" % (self.id)

    @property
    def bloqueo(self):
        """None si el paciente puede ver sus datos clínicos; si no, 'pendiente_validacion' o 'suspendido'."""
        if self.estado_validacion != "validado":
            return "pendiente_validacion"
        if self.estado_acceso == "suspendido":
            return "suspendido"
        return None

    def to_json_estado(self):
        return {
            "id": self.id,
            "estado_validacion": str(self.estado_validacion),
            "estado_acceso": str(self.estado_acceso),
            "motivo_suspension": self.motivo_suspension,
            "bloqueo": self.bloqueo,
        }

    def to_json(self):
        return {
            "id": self.id,
            "usuario": self.usuario.to_json_contact(),
            "nombre": str(self.usuario.nombre),
            "estado_validacion": str(self.estado_validacion),
            "estado_acceso": str(self.estado_acceso),
            "motivo_suspension": self.motivo_suspension,
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "usuario_id": self.usuario_id,
            "nombre": str(self.usuario.nombre) if self.usuario else None,
            "estado_validacion": str(self.estado_validacion),
            "estado_acceso": str(self.estado_acceso),
        }

    @staticmethod
    def from_json(paciente_json):
        usuario_id = paciente_json.get("usuario_id")
        estado_validacion = paciente_json.get("estado_validacion", "espera_validacion")
        estado_acceso = paciente_json.get("estado_acceso", "activo")
        return Paciente(
            usuario_id=usuario_id,
            estado_validacion=estado_validacion,
            estado_acceso=estado_acceso,
            motivo_suspension=paciente_json.get("motivo_suspension"),
        )
