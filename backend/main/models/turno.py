from .. import db
from .mixins import TimestampMixin


class Turno(TimestampMixin, db.Model):
    # FK hacia paciente (N:1)
    paciente_id = db.Column(db.Integer, db.ForeignKey("paciente.id"), nullable=False)
    fecha = db.Column(db.Date, nullable=False)

    # N:1 con Paciente
    paciente = db.relationship("Paciente", back_populates="turnos", uselist=False, single_parent=True)

    def __repr__(self):
        return "<Turno: %r>" % (self.id)

    def to_json(self):
        return {
            "id": self.id,
            "paciente": self.paciente.to_json_short(),
            "fecha": str(self.fecha.strftime("%d-%m-%Y")),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "fecha": str(self.fecha.strftime("%d-%m-%Y")),
        }

    @staticmethod
    def from_json(turno_json):
        from datetime import datetime
        paciente_id = turno_json.get("paciente_id")
        fecha_str = turno_json.get("fecha")
        fecha = datetime.strptime(fecha_str, "%d-%m-%Y").date() if fecha_str else None
        return Turno(
            paciente_id=paciente_id,
            fecha=fecha,
        )
