"""Migración mínima e idempotente: agrega las columnas nuevas a tablas existentes (SQLite).

Se ejecuta al iniciar la app. No borra nada: crea solo las tablas nuevas que falten (NEW_TABLES) y,
si una tabla vieja no existe, la omite (en bases nuevas, db.create_all() ya crea el esquema completo).
"""
import logging
from sqlalchemy import inspect, text
from sqlalchemy.exc import OperationalError

log = logging.getLogger(__name__)

NEW_COLUMNS = {
    "paciente": [
        ("estado_acceso", "VARCHAR(20) NOT NULL DEFAULT 'activo'"),
        ("motivo_suspension", "VARCHAR(100)"),
    ],
    "profesional": [
        ("tipo", "VARCHAR(20) NOT NULL DEFAULT 'kinesiologo'"),
        ("descripcion", "VARCHAR(300)"),
    ],
    "nota": [
        ("progreso", "VARCHAR(10)"),
    ],
}


# Tablas nuevas que una base existente puede no tener (se crean vacías, sin tocar las demás).
NEW_TABLES = ("empleado",)


def run_migrations(db):
    tables = set(inspect(db.engine).get_table_names())
    if tables:  # base existente: en una base vacía db.create_all() crea todo
        for name in NEW_TABLES:
            if name not in tables:
                db.metadata.tables[name].create(db.engine, checkfirst=True)
                log.info("Migración: tabla %s creada", name)
    with db.engine.begin() as conn:
        for table, columns in NEW_COLUMNS.items():
            if table not in tables:
                continue
            existing = {c["name"] for c in inspect(conn).get_columns(table)}
            for name, ddl in columns:
                if name in existing:
                    continue
                try:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))
                    log.info("Migración: %s.%s agregada", table, name)
                except OperationalError as e:  # otro proceso la agregó al mismo tiempo
                    if "duplicate column" not in str(e).lower():
                        raise
