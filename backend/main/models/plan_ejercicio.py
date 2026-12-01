from .. import db
from .mixins import TimestampMixin

# Mismos límites que el formulario de planes de Angular (plan-form.ts)
SERIES_RANGE = (1, 99)
REPETICIONES_RANGE = (1, 999)


class PlanEjercicio(TimestampMixin, db.Model):
    # FKs hacia plan y ejercicio
    plan_id = db.Column(db.Integer, db.ForeignKey("plan.id"), nullable=False)
    ejercicio_id = db.Column(db.Integer, db.ForeignKey("ejercicio.id"), nullable=False)
    series = db.Column(db.Integer, nullable=False)
    repeticiones = db.Column(db.Integer, nullable=False)

    # N:1 con Plan y Ejercicio
    plan = db.relationship("Plan", back_populates="plan_ejercicios", uselist=False, single_parent=True)
    ejercicio = db.relationship("Ejercicio", back_populates="plan_ejercicios", uselist=False, single_parent=True)

    def __repr__(self):
        return "<PlanEjercicio: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "plan": self.plan.to_json_short(),
            "ejercicio": self.ejercicio.to_json(),
            "series": self.series,
            "repeticiones": self.repeticiones,
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "ejercicio_id": self.ejercicio_id,
            "ejercicio": self.ejercicio.to_json_short() if self.ejercicio else None,
            "series": self.series,
            "repeticiones": self.repeticiones,
        }
