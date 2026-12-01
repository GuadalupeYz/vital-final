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
        from main.utils.validation import parse_date
        # parse_date acepta YYYY-MM-DD (oficial) y DD-MM-YYYY; si no, 400 (antes era un 500)
        return Turno(
            paciente_id=turno_json.get("paciente_id"),
            fecha=parse_date(turno_json.get("fecha"), "fecha"),
        )
