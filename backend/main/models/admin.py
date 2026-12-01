from .. import db
from .mixins import TimestampMixin


class Admin(TimestampMixin, db.Model):
    # FK hacia usuario (1:1)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), nullable=False)

    # 1:1 con Usuario
    usuario = db.relationship("Usuario", back_populates="admin", uselist=False, single_parent=True)

    def __repr__(self):
        return "<Admin: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "usuario": self.usuario.to_json_short(),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "usuario_id": self.usuario_id,
        }

    @staticmethod
    def from_json(admin_json):
        usuario_id = admin_json.get("usuario_id")
        return Admin(usuario_id=usuario_id)
