from .. import db
from .mixins import TimestampMixin

PROGRESOS = ("mejora", "estable", "empeora")


class Nota(TimestampMixin, db.Model):
    # FK hacia plan
    plan_id = db.Column(db.Integer, db.ForeignKey("plan.id"), nullable=False)
    # fecha de la sesión
    fecha = db.Column(db.Date, nullable=False)
    contenido = db.Column(db.Text, nullable=False)
    # Evolución percibida en la sesión (opcional): 'mejora' | 'estable' | 'empeora'.
    # Se usa en /ia/pacientes-estancados para detectar pacientes sin mejoría.
    progreso = db.Column(db.String(10), nullable=True)

    plan = db.relationship(
        "Plan", back_populates="notas", uselist=False, single_parent=True
    )

    def __repr__(self):
        return "<Nota: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "plan": self.plan.to_json_short(),
            "fecha": str(self.fecha.strftime("%d-%m-%Y")),
            "fecha_iso": self.fecha.isoformat(),
            "contenido": str(self.contenido),
            "progreso": self.progreso,
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "fecha": str(self.fecha.strftime("%d-%m-%Y")),
            "fecha_iso": self.fecha.isoformat(),
            "contenido": str(self.contenido),
            "progreso": self.progreso,
        }
