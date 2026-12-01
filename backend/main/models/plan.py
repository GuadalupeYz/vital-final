from .. import db
from .mixins import TimestampMixin


class Plan(TimestampMixin, db.Model):
    # FK hacia ficha
    ficha_id = db.Column(db.Integer, db.ForeignKey("ficha.id"), nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    descripcion = db.Column(db.String(200), nullable=False)
    duracion_semanas = db.Column(db.Integer, nullable=False)
    fecha_inicio = db.Column(db.Date, nullable=False)
    fecha_fin = db.Column(db.Date, nullable=False)
    activo = db.Column(db.Boolean, nullable=False, default=True)

    # N:1 con Ficha
    ficha = db.relationship(
        "Ficha", back_populates="planes", uselist=False, single_parent=True
    )

    # 1:N con PlanEjercicio y Nota
    plan_ejercicios = db.relationship(
        "PlanEjercicio", back_populates="plan", cascade="all, delete-orphan"
    )
    notas = db.relationship("Nota", back_populates="plan", cascade="all, delete-orphan")

    def __repr__(self):
        return "<Plan: %r>" % (self.nombre)

    def ejercicios_json(self):
        return [
            {
                "id": pe.id,
                "ejercicio_id": pe.ejercicio_id,
                "nombre": str(pe.ejercicio.nombre),
                "series": pe.series,
                "repeticiones": pe.repeticiones,
                "instrucciones": str(pe.ejercicio.instrucciones),
                "imagen_url": pe.ejercicio.imagen_url,
            }
            for pe in sorted(self.plan_ejercicios, key=lambda x: x.id)
        ]

    def to_json(self):
        profesional = self.ficha.profesional
        paciente = self.ficha.paciente
        return {
            "id": self.id,
            "ficha": self.ficha.to_json_short(),
            "ficha_id": self.ficha_id,
            "paciente_id": paciente.id,
            "paciente_nombre": paciente.usuario.nombre,
            "profesional": {
                "id": profesional.id,
                "nombre": profesional.usuario.nombre,
                "tipo": profesional.tipo,
            },
            "profesional_nombre": profesional.usuario.nombre,
            "especialidad": profesional.especialidad_principal,
            "nombre": str(self.nombre),
            "descripcion": str(self.descripcion),
            "duracion_semanas": self.duracion_semanas,
            "fecha_inicio": str(self.fecha_inicio.strftime("%d-%m-%Y")),
            "fecha_fin": str(self.fecha_fin.strftime("%d-%m-%Y")),
            "fecha_inicio_iso": self.fecha_inicio.isoformat(),
            "fecha_fin_iso": self.fecha_fin.isoformat(),
            "activo": self.activo,
            "ejercicios": self.ejercicios_json(),
            **self.timestamps_json(),
        }

    def to_json_short(self):
        return {
            "id": self.id,
            "nombre": str(self.nombre),
            "activo": self.activo,
            "fecha_inicio": str(self.fecha_inicio.strftime("%d-%m-%Y")),
        }
