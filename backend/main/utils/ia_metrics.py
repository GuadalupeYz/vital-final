"""Métricas del panel de IA. Se calculan con SQL; el LLM solo redacta el resumen a partir de ellas."""
import re
from datetime import date, datetime, timedelta
from sqlalchemy import func, distinct
from sqlalchemy.orm import joinedload
from werkzeug.exceptions import BadRequest
from main.models import (
    EspecialidadModel, ProfesionalModel, FichaModel, PlanModel, NotaModel, PacienteModel, UsuarioModel,
)
from main.utils.validation import integer
from .. import db

PROGRESO_VENTANA = 3


def _notas_con_ficha_query(*columns):
    return (
        db.session.query(*columns)
        .select_from(NotaModel)
        .join(PlanModel, PlanModel.id == NotaModel.plan_id)
        .join(FichaModel, FichaModel.id == PlanModel.ficha_id)
    )


def iniciales(nombre):
    partes = [p for p in re.split(r"\s+", (nombre or "").strip()) if p]
    return " ".join(p[0].upper() + "." for p in partes[:3]) or "?"


def especialidad_demandada():
    """Fichas y planes por especialidad (se cuentan a través del profesional que la ejerce)."""
    rows = (
        db.session.query(
            EspecialidadModel.nombre,
            func.count(distinct(ProfesionalModel.id)),
            func.count(distinct(FichaModel.id)),
            func.count(distinct(PlanModel.id)),
        )
        .select_from(EspecialidadModel)
        .join(ProfesionalModel, ProfesionalModel.id == EspecialidadModel.profesional_id)
        .outerjoin(FichaModel, FichaModel.profesional_id == ProfesionalModel.id)
        .outerjoin(PlanModel, PlanModel.ficha_id == FichaModel.id)
        .group_by(EspecialidadModel.nombre)
        .all()
    )
    especialidades = sorted(
        (
            {"especialidad": n, "profesionales": int(p), "fichas": int(f), "planes": int(pl)}
            for n, p, f, pl in rows
        ),
        key=lambda e: (-e["fichas"], -e["planes"], e["especialidad"].lower()),
    )
    total_fichas = db.session.query(func.count(FichaModel.id)).scalar() or 0
    total_planes = db.session.query(func.count(PlanModel.id)).scalar() or 0
    top = especialidades[0] if especialidades and especialidades[0]["fichas"] > 0 else None
    return {
        "mas_demandada": top["especialidad"] if top else None,
        "especialidades": especialidades,
        "total_fichas": int(total_fichas),
        "total_planes": int(total_planes),
    }


def parse_dias(raw):
    return integer(raw, "dias", minimum=1, maximum=365)


def pacientes_estancados(dias=14, hoy=None):
    """Pacientes con plan activo que (a) no tienen notas en los últimos N días o
    (b) tienen sus últimas 3 notas con progreso informado y ninguna 'mejora'."""
    hoy = hoy or date.today()
    corte = hoy - timedelta(days=dias)

    planes = (
        db.session.query(
            PacienteModel.id, UsuarioModel.nombre, PlanModel.id, PlanModel.nombre, PlanModel.fecha_inicio,
            FichaModel.profesional_id,
        )
        .select_from(PlanModel)
        .join(FichaModel, FichaModel.id == PlanModel.ficha_id)
        .join(PacienteModel, PacienteModel.id == FichaModel.paciente_id)
        .join(UsuarioModel, UsuarioModel.id == PacienteModel.usuario_id)
        .filter(PlanModel.activo.is_(True), PacienteModel.estado_validacion == "validado")
        .order_by(PlanModel.fecha_inicio, PlanModel.id)
        .all()
    )
    profesionales = {
        pid: nombre
        for pid, nombre in db.session.query(ProfesionalModel.id, UsuarioModel.nombre)
        .join(UsuarioModel, UsuarioModel.id == ProfesionalModel.usuario_id).all()
    }

    pacientes = {}
    for pac_id, nombre, plan_id, plan_nombre, inicio, prof_id in planes:
        p = pacientes.setdefault(pac_id, {
            "paciente_id": pac_id, "nombre": nombre, "iniciales": iniciales(nombre),
            "inicio": inicio, "plan": plan_nombre, "plan_id": plan_id,
            "profesional": profesionales.get(prof_id),
        })
        if inicio < p["inicio"]:
            p["inicio"] = inicio

    ultimas = dict(
        _notas_con_ficha_query(FichaModel.paciente_id, func.max(NotaModel.fecha))
        .filter(PlanModel.activo.is_(True))
        .group_by(FichaModel.paciente_id)
        .all()
    )
    ventanas = {}
    notas_progreso = (
        _notas_con_ficha_query(FichaModel.paciente_id, NotaModel.progreso)
        .filter(PlanModel.activo.is_(True), NotaModel.progreso.isnot(None))
        .order_by(NotaModel.fecha.desc(), NotaModel.id.desc())
        .all()
    )
    for pac_id, progreso in notas_progreso:
        ventana = ventanas.setdefault(pac_id, [])
        if len(ventana) < PROGRESO_VENTANA:
            ventana.append(progreso)

    estancados = []
    for pac_id, p in pacientes.items():
        ultima = ultimas.get(pac_id)
        motivos = []
        if p["inicio"] <= corte and (ultima is None or ultima < corte):
            motivos.append("sin_notas_recientes")
        ventana = ventanas.get(pac_id, [])
        if len(ventana) == PROGRESO_VENTANA and "mejora" not in ventana:
            motivos.append("sin_mejora_ultimas_3_notas")
        if motivos:
            referencia = ultima or p["inicio"]
            estancados.append({
                "paciente_id": pac_id,
                "nombre": p["nombre"],
                "iniciales": p["iniciales"],
                "plan": p["plan"],
                "profesional": p["profesional"],
                "ultima_nota": ultima.isoformat() if ultima else None,
                "dias_sin_notas": (hoy - referencia).days,
                "motivos": motivos,
            })
    estancados.sort(key=lambda e: (-e["dias_sin_notas"], e["nombre"].lower()))
    return {
        "dias": dias,
        "fecha_corte": corte.isoformat(),
        "total_con_plan_activo": len(pacientes),
        "cantidad_estancados": len(estancados),
        "pacientes": estancados,
    }


def parse_mes(raw):
    if raw is None or raw == "":
        hoy = date.today()
        return date(hoy.year, hoy.month, 1)
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", raw):
        raise BadRequest("mes debe tener el formato YYYY-MM")
    return date(int(raw[:4]), int(raw[5:7]), 1)


def informe_profesionales(inicio_mes):
    """Actividad de cada profesional en un mes: fichas nuevas, planes creados, notas cargadas
    (por fecha de alta del registro) y pacientes activos (con al menos un plan activo)."""
    siguiente = date(inicio_mes.year + (inicio_mes.month == 12), inicio_mes.month % 12 + 1, 1)
    desde, hasta = datetime.combine(inicio_mes, datetime.min.time()), datetime.combine(siguiente, datetime.min.time())

    fichas = dict(
        db.session.query(FichaModel.profesional_id, func.count(FichaModel.id))
        .filter(FichaModel.create_at >= desde, FichaModel.create_at < hasta)
        .group_by(FichaModel.profesional_id).all()
    )
    planes = dict(
        db.session.query(FichaModel.profesional_id, func.count(PlanModel.id))
        .select_from(PlanModel).join(FichaModel, FichaModel.id == PlanModel.ficha_id)
        .filter(PlanModel.create_at >= desde, PlanModel.create_at < hasta)
        .group_by(FichaModel.profesional_id).all()
    )
    notas = dict(
        _notas_con_ficha_query(FichaModel.profesional_id, func.count(NotaModel.id))
        .filter(NotaModel.create_at >= desde, NotaModel.create_at < hasta)
        .group_by(FichaModel.profesional_id).all()
    )
    activos = dict(
        db.session.query(FichaModel.profesional_id, func.count(distinct(FichaModel.paciente_id)))
        .select_from(PlanModel).join(FichaModel, FichaModel.id == PlanModel.ficha_id)
        .filter(PlanModel.activo.is_(True))
        .group_by(FichaModel.profesional_id).all()
    )
    filas = []
    profesionales_list = (
        db.session.query(ProfesionalModel)
        .options(joinedload(ProfesionalModel.usuario), joinedload(ProfesionalModel.especialidades))
        .all()
    )
    for prof in profesionales_list:
        fila = {
            "profesional_id": prof.id,
            "nombre": prof.usuario.nombre,
            "tipo": prof.tipo,
            "estado": prof.estado,
            "especialidades": [e.nombre for e in prof.especialidades],
            "fichas_nuevas": int(fichas.get(prof.id, 0)),
            "planes_creados": int(planes.get(prof.id, 0)),
            "notas_cargadas": int(notas.get(prof.id, 0)),
            "pacientes_activos": int(activos.get(prof.id, 0)),
        }
        fila["actividad"] = fila["fichas_nuevas"] + fila["planes_creados"] + fila["notas_cargadas"]
        filas.append(fila)
    filas.sort(key=lambda f: (-f["actividad"], f["nombre"].lower()))
    return {
        "mes": inicio_mes.strftime("%Y-%m"),
        "profesionales": filas,
        "totales": {
            "fichas_nuevas": sum(f["fichas_nuevas"] for f in filas),
            "planes_creados": sum(f["planes_creados"] for f in filas),
            "notas_cargadas": sum(f["notas_cargadas"] for f in filas),
            "pacientes_activos": sum(f["pacientes_activos"] for f in filas),
            "profesionales_sin_actividad": sum(1 for f in filas if f["actividad"] == 0),
        },
    }
