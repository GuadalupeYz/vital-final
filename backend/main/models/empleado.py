from .. import db
from .mixins import TimestampMixin


class Empleado(TimestampMixin, db.Model):
    """Personal administrativo / recepción: valida pacientes en su primera visita,
    controla su acceso y asigna turnos. No ve datos clínicos (fichas, planes, notas)."""

    # FK hacia usuario (1:1)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), nullable=False)

    # 1:1 con Usuario
    usuario = db.relationship("Usuario", back_populates="empleado", uselist=False, single_parent=True)

    def __repr__(self):
        return "<Empleado: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "usuario": self.usuario.to_json_contact(),
            "nombre": str(self.usuario.nombre),
            "email": str(self.usuario.email),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "usuario_id": self.usuario_id,
            "nombre": str(self.usuario.nombre) if self.usuario else None,
        }
