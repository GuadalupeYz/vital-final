from .. import db
from .mixins import TimestampMixin


class Especialidad(TimestampMixin, db.Model):
    # FK hacia profesional (N:1)
    profesional_id = db.Column(db.Integer, db.ForeignKey("profesional.id"), nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    descripcion = db.Column(db.String(200), nullable=False)

    # N:1 con Profesional
    profesional = db.relationship("Profesional", back_populates="especialidades", uselist=False, single_parent=True)

    def __repr__(self):
        return "<Especialidad: %r>" % (self.nombre)

    def to_json(self):
        return {
            "id": self.id,
            "profesional": self.profesional.to_json_short(),
            "nombre": str(self.nombre),
            "descripcion": str(self.descripcion),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
        }

    @staticmethod
    def from_json(especialidad_json):
        profesional_id = especialidad_json.get("profesional_id")
        nombre = especialidad_json.get("nombre")
        descripcion = especialidad_json.get("descripcion")
        return Especialidad(
            profesional_id=profesional_id,
            nombre=nombre,
            descripcion=descripcion,
        )
