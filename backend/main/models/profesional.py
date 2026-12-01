from .. import db
from .mixins import TimestampMixin

TIPOS = ("kinesiologo", "entrenador")
ESTADOS = ("activo", "suspendido")


class Profesional(TimestampMixin, db.Model):
    # FK hacia usuario (1:1)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), nullable=False)
    # 'activo' | 'suspendido'
    estado = db.Column(db.String(20), nullable=False, default="activo")
    # 'kinesiologo' | 'entrenador'
    tipo = db.Column(db.String(20), nullable=False, default="kinesiologo", server_default="kinesiologo")
    # texto corto opcional que se muestra en la home pública
    descripcion = db.Column(db.String(300), nullable=True)

    # 1:1 con Usuario
    usuario = db.relationship("Usuario", back_populates="profesional", uselist=False, single_parent=True)

    # 1:N con Especialidad y Ficha
    especialidades = db.relationship(
        "Especialidad", back_populates="profesional", cascade="all, delete-orphan", order_by="Especialidad.id"
    )
    fichas = db.relationship("Ficha", back_populates="profesional", cascade="all, delete-orphan")

    def __repr__(self):
        return "<Profesional: %r>" % (self.id)

    @property
    def especialidad_principal(self):
        return self.especialidades[0].nombre if self.especialidades else None

    def to_json(self):
        return {
            "id": self.id,
            "usuario": self.usuario.to_json_contact(),
            "nombre": str(self.usuario.nombre),
            "email": str(self.usuario.email),
            "tipo": str(self.tipo),
            "estado": str(self.estado),
            "descripcion": self.descripcion,
            "especialidades": [e.to_json_short() for e in self.especialidades],
            **self.timestamps_json(),
        }

    def to_json_session(self):
        return {
            "id": self.id,
            "tipo": str(self.tipo),
            "estado": str(self.estado),
            "descripcion": self.descripcion,
            "especialidades": [e.to_json_short() for e in self.especialidades],
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "usuario_id": self.usuario_id,
            "nombre": str(self.usuario.nombre) if self.usuario else None,
            "tipo": str(self.tipo),
            "estado": str(self.estado),
        }

    @staticmethod
    def from_json(profesional_json):
        usuario_id = profesional_json.get("usuario_id")
        estado = profesional_json.get("estado", "activo")
        tipo = profesional_json.get("tipo", "kinesiologo")
        return Profesional(
            usuario_id=usuario_id,
            estado=estado,
            tipo=tipo,
            descripcion=profesional_json.get("descripcion"),
        )
