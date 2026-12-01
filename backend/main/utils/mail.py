import logging
from .. import mail
from flask import render_template, current_app
from flask_mail import Message

log = logging.getLogger(__name__)


def send_mail(to, subject, template, **kwargs):
    """Envía un mail con las plantillas <template>.txt y <template>.html.

    Devuelve True si se envió (o si el envío está suprimido por MAIL_SUPPRESS_SEND, modo demo/tests)
    y False si el servicio de correo falló. Nunca propaga errores de red.
    """
    msg = Message(subject, recipients=[to])
    try:
        msg.body = render_template(template + ".txt", **kwargs)
        msg.html = render_template(template + ".html", **kwargs)
        if current_app.config.get("MAIL_SUPPRESS_SEND"):
            log.warning("Mail suprimido (modo demo): to=%s subject=%r template=%s", to, subject, template)
            return True
        mail.send(msg)
        return True
    # OSError covers SMTPException and connection failures, so a mail error never breaks the request
    except OSError as e:
        log.error("Mail service error: %s", e)
        return False
