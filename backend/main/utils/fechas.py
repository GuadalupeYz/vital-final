from datetime import timezone


def iso_utc(valor):
    """Serializa un datetime (guardado en UTC, sin zona) como ISO 8601 con sufijo Z; None se mantiene."""
    if valor is None:
        return None
    if valor.tzinfo is None:
        valor = valor.replace(tzinfo=timezone.utc)
    return valor.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
