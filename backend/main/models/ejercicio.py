from .. import db
from .mixins import TimestampMixin


class Ejercicio(TimestampMixin, db.Model):
    nombre = db.Column(db.String(100), nullable=False)
    descripcion = db.Column(db.String(200), nullable=False)
    instrucciones = db.Column(db.Text, nullable=False)
    imagen_url = db.Column(db.String(255), nullable=True)

    # 1:N con PlanEjercicio
    plan_ejercicios = db.relationship("PlanEjercicio", back_populates="ejercicio", cascade="all, delete-orphan")

    def __repr__(self):
        return "<Ejercicio: %r>" % (self.nombre)

    def to_json(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
            "descripcion": str(self.descripcion),
            "instrucciones": str(self.instrucciones),
            "imagen_url": self.imagen_url,
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
            "imagen_url": self.imagen_url,
        }

    @staticmethod
    def from_json(ejercicio_json):
        nombre = ejercicio_json.get("nombre")
        descripcion = ejercicio_json.get("descripcion")
        instrucciones = ejercicio_json.get("instrucciones")
        imagen_url = ejercicio_json.get("imagen_url")
        return Ejercicio(
            nombre=nombre,
            descripcion=descripcion,
            instrucciones=instrucciones,
            imagen_url=imagen_url,
        )
