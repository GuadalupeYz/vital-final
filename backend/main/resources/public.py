from flask_restful import Resource
from main.models import ProfesionalModel
from .. import db


class PublicStaff(Resource):
    """Home pública (sin autenticación): profesionales activos agrupados por especialidad.

    No expone email, dni ni teléfono.
    """

    def get(self):
        profesionales = (
            db.session.query(ProfesionalModel)
            .filter(ProfesionalModel.estado == "activo")
            .all()
        )
        grupos = {}
        for p in profesionales:
            especialidades = p.especialidades or [None]
            for esp in especialidades:
                nombre = esp.nombre if esp else "General"
                descripcion = p.descripcion or (esp.descripcion if esp else None)
                grupos.setdefault(nombre, []).append({
                    "id": p.id,
                    "nombre": p.usuario.nombre,
                    "tipo": p.tipo,
                    "descripcion": descripcion,
                })
        return [
            {"especialidad": nombre, "profesionales": sorted(items, key=lambda x: x["nombre"].lower())}
            for nombre, items in sorted(grupos.items(), key=lambda kv: kv[0].lower())
        ], 200
