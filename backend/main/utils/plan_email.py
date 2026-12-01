"""Envío por email del plan al paciente + registro como Notificacion."""
from main.models import NotificacionModel
from main.utils import mail
from .. import db


def send_plan_email(plan):
    """Envía el plan al email del paciente.

    Devuelve (enviado, motivo). No envía si el paciente no está validado o está suspendido.
    En modo demo (MAIL_SUPPRESS_SEND) el envío se registra en el log y se considera enviado.
    """
    ficha = plan.ficha
    paciente = ficha.paciente
    bloqueo = paciente.bloqueo
    if bloqueo is not None:
        return False, bloqueo

    profesional = ficha.profesional
    enviado = mail.send_mail(
        to=paciente.usuario.email,
        subject=f"Tu plan de tratamiento: {plan.nombre}",
        template="mail/plan",
        paciente_nombre=paciente.usuario.nombre,
        profesional_nombre=profesional.usuario.nombre,
        especialidad=profesional.especialidad_principal,
        plan=plan,
        ejercicios=plan.ejercicios_json(),
        fecha_inicio=plan.fecha_inicio.strftime("%d/%m/%Y"),
        fecha_fin=plan.fecha_fin.strftime("%d/%m/%Y"),
    )
    if not enviado:
        return False, "error_envio"

    db.session.add(NotificacionModel(
        usuario_id=paciente.usuario_id,
        tipo="plan",
        asunto=f"Nuevo plan: {plan.nombre}"[:200],
        mensaje=f"{profesional.usuario.nombre} te envió por email el plan '{plan.nombre}' "
                f"({plan.fecha_inicio.strftime('%d/%m/%Y')} - {plan.fecha_fin.strftime('%d/%m/%Y')})."[:500],
        leida=False,
    ))
    db.session.commit()
    return True, None
