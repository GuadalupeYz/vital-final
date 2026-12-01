from .. import db
from .mixins import TimestampMixin


class Ficha(TimestampMixin, db.Model):
    # FKs hacia paciente y profesional
    paciente_id = db.Column(db.Integer, db.ForeignKey("paciente.id"), nullable=False)
    profesional_id = db.Column(db.Integer, db.ForeignKey("profesional.id"), nullable=False)
    diagnostico = db.Column(db.String(200), nullable=False)
    motivo_consulta = db.Column(db.String(200), nullable=False)
    antecedentes = db.Column(db.String(200), nullable=False)
    estado = db.Column(db.String(20), nullable=False, default="activa")

    # N:1 con Paciente y Profesional
    paciente = db.relationship("Paciente", back_populates="fichas", uselist=False, single_parent=True)
    profesional = db.relationship("Profesional", back_populates="fichas", uselist=False, single_parent=True)

    # 1:N con Plan
    planes = db.relationship("Plan", back_populates="ficha", cascade="all, delete-orphan")

    def __repr__(self):
        return "<Ficha: %r>" % (self.diagnostico)

    def to_json(self):
        return {
            "id": self.id,
            "paciente": self.paciente.to_json_short(),
            "profesional": self.profesional.to_json_short(),
            "paciente_nombre": self.paciente.usuario.nombre,
            "profesional_nombre": self.profesional.usuario.nombre,
            "diagnostico": str(self.diagnostico),
            "motivo_consulta": str(self.motivo_consulta),
            "antecedentes": str(self.antecedentes),
            "estado": str(self.estado),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "diagnostico": str(self.diagnostico),
            "estado": str(self.estado),
        }
