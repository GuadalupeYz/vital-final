from .. import db
from .mixins import TimestampMixin


class Notificacion(TimestampMixin, db.Model):
    # FK hacia usuario (N:1)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), nullable=False)
    tipo = db.Column(db.String(50), nullable=False)
    asunto = db.Column(db.String(200), nullable=False)
    mensaje = db.Column(db.String(500), nullable=False)
    leida = db.Column(db.Boolean, nullable=False, default=False)

    # N:1 con Usuario
    usuario = db.relationship("Usuario", back_populates="notificaciones", uselist=False, single_parent=True)

    def __repr__(self):
        return "<Notificacion: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "usuario": self.usuario.to_json_short(),
            "tipo": str(self.tipo),
            "asunto": str(self.asunto),
            "mensaje": str(self.mensaje),
            "leida": self.leida,
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "asunto": str(self.asunto),
            "leida": self.leida,
        }
