"""Arranque local explícito, sin inicializar la base existente."""
import argparse
import os
import tempfile
from pathlib import Path
from dotenv import load_dotenv


def main():
    root = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser()
    parser.add_argument("--test-data", action="store_true", help="SQLite temporal con fixtures descartables")
    parser.add_argument("--database", type=Path, default=root / "DB" / "app_database")
    args = parser.parse_args()
    load_dotenv(root / ".env")
    if not os.getenv("JWT_SECRET_KEY"):
        parser.error("Falta JWT_SECRET_KEY; configurar una clave propia antes de iniciar")
    temporary = tempfile.TemporaryDirectory(prefix="grupo-p-demo-") if args.test_data else None
    database = Path(temporary.name) / "demo.sqlite" if temporary else args.database.resolve()
    if not temporary and not database.is_file():
        parser.error("La base indicada no existe; no se creará ni reinicializará")
    os.environ["DATABASE_PATH"] = str(database.parent)
    os.environ["DATABASE_NAME"] = database.name
    from main import create_app, db
    app = create_app()
    if temporary:
        from demo_data import load_demo_data
        # Modo demo: los mails se suprimen (se registran en el log y el envío se considera exitoso).
        app.config["MAIL_SUPPRESS_SEND"] = True
        with app.app_context():
            db.create_all()  # Solo esta SQLite nueva en TemporaryDirectory.
            load_demo_data()
        print("DEMO (contraseña solo-demo): admin@example.test | empleado@example.test (recepción) | profesional@example.test | paciente@example.test | "
              "pendiente@example.test (espera validación) | suspendido.paciente@example.test (paciente suspendido) | "
              "suspendido@example.test (profesional suspendido)", flush=True)
    try:
        app.run(host="127.0.0.1", port=5001, debug=False, use_reloader=False)
    finally:
        if temporary:
            with app.app_context():
                db.session.remove(); db.engine.dispose()
            temporary.cleanup()


if __name__ == "__main__":
    main()
