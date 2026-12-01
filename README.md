# PROGRAMACIÓN I – GRUPO P – 2026

Trabajo: **"Centro de kinesiología y entrenamiento funcional"** (VITAL)
Integrantes: Basile, Ardevol, Yañez

URL FIGMA: https://www.figma.com/design/Y2Ghpn3Fp8KuoVVLJxYRLi/Cl%C3%ADnica-UM?node-id=0-1&t=axysR5IMDtT826LB-1

Plataforma web para un centro de kinesiología: el administrador gestiona profesionales y empleados, recepción
valida y controla el acceso de los pacientes, los profesionales cargan fichas, planes de ejercicios y notas de
evolución, y los pacientes consultan sus planes desde el celular. Incluye resúmenes con IA para el administrador.

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| Backend (API REST) | Python, Flask, Flask-RESTful, Flask-SQLAlchemy (SQLite), Flask-JWT-Extended, Flask-Mail | `backend/` |
| Frontend | Angular 21 + Bootstrap 5 | `frontend/` |
| Maqueta (TP9) | HTML + Bootstrap | `maqueta/bootstrap/` |
| Documentación | Diagrama ER, endpoints, vistas de Figma | `documentacion/` |

## Requisitos

- Python 3.11 o superior
- Node.js 20 o superior y npm

## Instalación (una sola vez)

```sh
sh backend/install.sh      # crea backend/.venv e instala las dependencias
cd frontend
npm ci                     # instala las dependencias de Angular
```

Crear `backend/.env` a partir de `backend/.env-example`. Solo `JWT_SECRET_KEY` es obligatoria; mail e IA son
opcionales (sin IA se usa un resumen local).

## Levantar la aplicación (dos terminales)

Terminal 1 – backend en modo demo (SQLite temporal con datos de prueba, mails suprimidos):

```sh
sh backend/boot.sh --test-data
```

Terminal 2 – frontend:

```sh
cd frontend
npm start
```

Abrir http://localhost:4200.

- Flask escucha en `127.0.0.1:5001` (el 5000 lo usa macOS). Angular escucha en `localhost:4200` y llama a `/api`;
  `frontend/proxy.conf.json` reenvía `/api/**` a Flask.
- Para usar la base real: `sh backend/boot.sh` (usa `backend/DB/app_database`) o
  `sh backend/boot.sh --database /ruta/absoluta/base.sqlite`. Al iniciar, `main/migrations.py` agrega a una base
  existente las columnas y tablas nuevas que falten, sin borrar datos.
- `python app.py` es el arranque original del TP1; para la demo usar `boot.sh`.

### Cuentas demo (contraseña `solo-demo`)

| Email | Rol |
| --- | --- |
| admin@example.test | Administrador |
| empleado@example.test | Empleado (recepción) |
| profesional@example.test | Profesional (kinesióloga, Traumatología) |
| paciente@example.test | Paciente validado y activo, con 3 planes |
| pendiente@example.test | Paciente en espera de validación |
| suspendido.paciente@example.test | Paciente suspendido (sesiones impagas) |
| alta.pendiente@example.test | Paciente suspendido (alta pendiente) |
| suspendido@example.test | Profesional suspendido (no puede iniciar sesión) |
| valeria.sinficha@example.test | Paciente validado sin ficha |

## Pruebas

```sh
cd backend
.venv/bin/python -m unittest discover -s tests      # 81 tests

cd ../frontend
npm test -- --watch=false                           # 113 tests
npm run build
```

Los tests del backend usan una SQLite temporal propia; nunca tocan `DB/app_database` ni el `.env`.
Para probar la API a mano: importar `backend/collection/App.postman_collection.json` en Postman, ejecutar
**Usuario → Login** (guarda el token en la variable `token`) y después el resto de los pedidos.

## Documentación

- `documentacion/api-endpoints.md`: endpoints, permisos por rol y formatos.
- `documentacion/diagrama_er.md`: modelo de datos.
- `documentacion/vistas-figma-grupo-p.pdf` y `documentacion/vistas/`: diseño (TP8).
