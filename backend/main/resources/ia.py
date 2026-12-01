"""Panel de IA (solo admin). Las métricas se calculan con SQL; el LLM (si está configurado) solo
redacta un resumen a partir de ellas, en modo JSON (response_format json_object) con la forma
{"resumen": "<texto>"}. Si no hay configuración, el LLM falla o la respuesta no respeta esa forma,
se genera un resumen local determinístico. Siempre se responde {datos, resumen, fuente: 'llm' | 'local'}."""
import json
import logging
import os
from flask import request
from flask_restful import Resource
from openai import OpenAI
from main.auth.decorators import role_required
from main.utils import ia_metrics

log = logging.getLogger(__name__)
LLM_TIMEOUT_SECONDS = 20


def llm_configured():
    return all(os.getenv(k) for k in ("GEMINI_API_KEY", "LLM_BASE_URL", "LLM_MODEL"))


def get_llm_client():
    return OpenAI(
        api_key=os.getenv("GEMINI_API_KEY"),
        base_url=os.getenv("LLM_BASE_URL"),
        timeout=LLM_TIMEOUT_SECONDS,
        max_retries=0,
    )


SYSTEM_PROMPT = (
    "Sos un asistente de analítica de un centro de kinesiología y entrenamiento funcional. "
    "Redactá, en español rioplatense, un resumen ejecutivo de a lo sumo 5 oraciones a partir de las "
    "métricas JSON que recibís. No inventes datos que no estén en las métricas, no hagas diagnósticos "
    "clínicos y no agregues datos personales. Escribí las fechas como dd-mm-aaaa (los meses como mm-aaaa), "
    "respetá singular y plural (\"1 ficha\", \"2 fichas\") y dejá un espacio después de los dos puntos. "
    "Respondé exclusivamente con un objeto JSON con esta forma exacta: "
    '{"resumen": "<texto del resumen>"}'
)


def parse_llm_json(content):
    """Extrae el resumen del JSON devuelto por el modelo. None si no es JSON válido o no tiene la forma pedida."""
    try:
        data = json.loads(content)
    except (TypeError, ValueError):
        return None
    resumen = data.get("resumen") if isinstance(data, dict) else None
    if isinstance(resumen, str) and resumen.strip():
        return resumen.strip()[:2000]
    return None


def llm_summary(titulo, metricas):
    """Devuelve el resumen del LLM o None si no está configurado / falla / tarda más de 20 s /
    no responde el JSON pedido."""
    if not llm_configured():
        return None

    try:
        response = get_llm_client().chat.completions.create(
            model=os.getenv("LLM_MODEL"),
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"{titulo}\n\nMétricas:\n{json.dumps(metricas, ensure_ascii=False)}"},
            ],
            # Modo JSON del gateway (SDK de OpenAI): obliga al modelo a devolver JSON válido.
            response_format={"type": "json_object"},
            temperature=0.2,
            max_tokens=700,
            timeout=LLM_TIMEOUT_SECONDS,
        )
        resumen = parse_llm_json(response.choices[0].message.content)
        if resumen is None:
            log.warning("El LLM no devolvió el JSON esperado; se usa el resumen local")
        return resumen
    except Exception as e:  # nunca se devuelve el detalle al cliente
        log.warning("LLM no disponible (%s); se usa el resumen local", type(e).__name__)
    return None


def responder(titulo, datos, metricas_llm, resumen_local):
    resumen = llm_summary(titulo, metricas_llm)
    if resumen:
        return {"datos": datos, "resumen": resumen, "fuente": "llm"}, 200
    return {"datos": datos, "resumen": resumen_local, "fuente": "local"}, 200


# ---------- resúmenes locales (determinísticos) ----------

def _plural(n, singular, plural):
    return f"{n} {singular if n == 1 else plural}"


def _mes(mes):
    """YYYY-MM -> MM-YYYY (mismo orden dd-mm-aaaa que el resto de la app)."""
    anio, _, numero = mes.partition("-")
    return f"{numero}-{anio}"


def _ultimos_dias(dias):
    return "el último día" if dias == 1 else f"los últimos {dias} días"


def resumen_especialidad(d):
    if not d["mas_demandada"]:
        return "Todavía no hay fichas asociadas a especialidades, por lo que no se puede determinar la demanda."
    top = d["especialidades"][0]
    total = d["total_fichas"] or 1
    texto = (
        f"La especialidad más demandada es {top['especialidad']} con {_plural(top['fichas'], 'ficha', 'fichas')} "
        f"({round(100 * top['fichas'] / total)}% del total de {d['total_fichas']}) y "
        f"{_plural(top['planes'], 'plan', 'planes')}."
    )
    resto = [e for e in d["especialidades"][1:4] if e["fichas"] > 0]
    if resto:
        texto += " Le siguen " + ", ".join(f"{e['especialidad']} ({_plural(e['fichas'], 'ficha', 'fichas')})" for e in resto) + "."
    return texto


def resumen_estancados(d):
    if d["cantidad_estancados"] == 0:
        return (
            f"No se detectaron pacientes estancados entre los {d['total_con_plan_activo']} con plan activo "
            f"(criterio: sin notas en {_ultimos_dias(d['dias'])} o sin mejoría en las últimas 3 notas)."
        )
    casos = "; ".join(
        f"{p['iniciales']} ({_plural(p['dias_sin_notas'], 'día', 'días')} sin notas)" if "sin_notas_recientes" in p["motivos"]
        else f"{p['iniciales']} (sin mejoría en las últimas 3 notas)"
        for p in d["pacientes"][:5]
    )
    return (
        f"Se detectaron {_plural(d['cantidad_estancados'], 'paciente posiblemente estancado', 'pacientes posiblemente estancados')} "
        f"de {d['total_con_plan_activo']} con plan activo (criterio: sin notas en {_ultimos_dias(d['dias'])} "
        f"o sin mejoría en las últimas 3 notas). Casos principales: {casos}."
    )


def resumen_informe(d):
    t = d["totales"]
    filas = d["profesionales"]
    texto = (
        f"Informe de {_mes(d['mes'])}: {_plural(t['fichas_nuevas'], 'ficha nueva', 'fichas nuevas')}, "
        f"{_plural(t['planes_creados'], 'plan creado', 'planes creados')} y "
        f"{_plural(t['notas_cargadas'], 'nota cargada', 'notas cargadas')} entre {_plural(len(filas), 'profesional', 'profesionales')}."
    )
    if filas and filas[0]["actividad"] > 0:
        f = filas[0]
        texto += (
            f" El más activo fue {f['nombre']} ({_plural(f['fichas_nuevas'], 'ficha', 'fichas')}, {_plural(f['planes_creados'], 'plan', 'planes')}, "
            f"{_plural(f['notas_cargadas'], 'nota', 'notas')})."
        )
    sin = [f["nombre"] for f in filas if f["actividad"] == 0 and f["estado"] == "activo"]
    if sin:
        texto += " Sin actividad en el mes: " + ", ".join(sin[:5]) + ("..." if len(sin) > 5 else "") + "."
    return texto


class IAEspecialidadResource(Resource):
    @role_required(["admin"])
    def get(self):
        datos = ia_metrics.especialidad_demandada()
        return responder("Demanda por especialidad (cantidad de fichas y planes).", datos, datos, resumen_especialidad(datos))


class IAPacientesEstancadosResource(Resource):
    @role_required(["admin"])
    def get(self):
        dias = ia_metrics.parse_dias(request.args.get("dias", 14))
        datos = ia_metrics.pacientes_estancados(dias)
        # al LLM solo van iniciales y conteos: sin nombres completos, emails, DNI ni diagnósticos
        metricas = {
            **{k: v for k, v in datos.items() if k != "pacientes"},
            "pacientes": [
                {"iniciales": p["iniciales"], "dias_sin_notas": p["dias_sin_notas"], "motivos": p["motivos"]}
                for p in datos["pacientes"]
            ],
        }
        return responder("Pacientes posiblemente estancados en su tratamiento.", datos, metricas, resumen_estancados(datos))


class IAInformeProfesionalesResource(Resource):
    @role_required(["admin"])
    def get(self):
        inicio = ia_metrics.parse_mes(request.args.get("mes"))
        datos = ia_metrics.informe_profesionales(inicio)
        return responder(f"Informe mensual de actividad por profesional ({_mes(datos['mes'])}).", datos, datos, resumen_informe(datos))
