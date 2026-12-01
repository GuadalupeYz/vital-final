# Arranque local TP10.3

Rama: feature/tp10.3-angular. Probado en macOS con Python 3.14, Node 26 y npm 11. El frontend utiliza package-lock.json; el backend dispone de requirements-local.txt con las versiones instaladas y verificadas. No requiere scripts ni entornos instalados en /tmp.

## Instalación (una vez)

```sh
cd '/Users/maca/facultad/3año/programacion1/Grupo-P'
sh backend/install.sh
cd frontend
npm ci
```

Se requiere JWT_SECRET_KEY propia ya configurada en backend/.env o en el entorno. El lanzador no modifica ese archivo ni genera/reemplaza secretos. Las demás variables de correo e IA no son necesarias para consultar los dominios de esta etapa. Si falta la clave, el arranque falla con un mensaje explícito.

## Demostración segura (dos terminales)

Terminal 1:

```sh
cd '/Users/maca/facultad/3año/programacion1/Grupo-P'
sh backend/boot.sh --test-data
```

Terminal 2:

```sh
cd '/Users/maca/facultad/3año/programacion1/Grupo-P/frontend'
npm start -- --host localhost --port 4200
```

Abrir http://localhost:4200/login.

Cuentas **solo de la base temporal demo**:

- admin@example.test
- paciente@example.test
- profesional@example.test

Contraseña de las tres cuentas ficticias: `solo-demo`. No son credenciales de la base original. El modo demo crea datos de perfil, profesionales suficientes para paginación, especialidad, turno, ficha, plan y nota; no utiliza datos originales. Los correos están suprimidos en el modo demo.

Ctrl+C detiene cada servidor. La SQLite de demo está en TemporaryDirectory y se elimina al cerrar el proceso normalmente. Cada nuevo arranque con --test-data comienza una demostración nueva. Un cierre forzado puede dejar archivos temporales descartables en el directorio temporal del sistema.

## Configuración de puertos y API

Flask escucha solamente en 127.0.0.1:5001, evitando el puerto 5000 ocupado por Control Center de macOS. Angular escucha en localhost:4200 y los servicios solicitan /api; proxy.conf.json reenvía /api/** a Flask y elimina el prefijo. No hay que cambiar AuthService ni copiar el frontend. Reiniciar ng serve después de cambios de proxy.

La configuración de proxy es para desarrollo local. Un despliegue del build estático debe configurar el mismo prefijo /api en su servidor; ng build no incorpora un servidor proxy.

## Base existente (no utilizada en la verificación)

```sh
sh backend/boot.sh
```

Utiliza backend/DB/app_database, que debe existir. No ejecuta create_all ni migraciones. Para una base propia ya inicializada: `sh backend/boot.sh --database /ruta/absoluta/base.sqlite`. El lanzador no acepta un archivo inexistente para evitar crear otra base por un error de ruta. Las operaciones de escritura de la aplicación normal sí pueden cambiar la base seleccionada: usar --test-data para la presentación y pruebas destructivas.

El lanzador configura DATABASE_PATH y DATABASE_NAME solo dentro de su proceso. No escribe .env. No usar el antiguo `python app.py` para esta demostración: ese punto de entrada conserva su inicialización histórica.

## Verificación

```sh
cd '/Users/maca/facultad/3año/programacion1/Grupo-P/backend'
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -m unittest discover -s tests -q
cd ../frontend
npm test -- --watch=false
npm run build
```

Resultado de esta etapa: 28 pruebas backend y 93 Angular aprobadas, build aprobado. Se comprobó también login y perfil por el proxy desde el repositorio real, saludo auténtico, perfil sin paginación y etiqueta Sí en planes, sin errores de consola. Base original y .env conservaron sus hashes.

Los endpoints y permisos clínicos no cambiaron. Los enlaces estáticos sin ID de Listado de tratamientos ahora muestran Ficha no disponible. El listado real de Fichas de tratamiento mantiene su enlace con ID real. Las notas y especialidades quedan dentro de los contenedores existentes.

Pendientes: otras pantallas aún simuladas y dominios no integrados de etapas anteriores. Persisten advertencias de Sass, presupuesto del bundle y APIs antiguas de SQLAlchemy. No se realizaron commits ni push.
