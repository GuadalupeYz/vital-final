# Pruebas de autorización y paginación del TP10.3

Desde backend, con requirements.txt instalado:

```sh
python -m unittest discover -s tests -v
```

Cada prueba crea su propia SQLite en TemporaryDirectory. No se importa app.py ni se abre DB/app_database. DATABASE_PATH y DATABASE_NAME solo se sustituyen dentro del proceso de prueba y luego se restauran. La clave JWT de prueba se genera en memoria para esa aplicación aislada; no se escribe ni reemplaza .env. El envío de correo se simula; JWT, ORM, recursos y enrutamiento Flask son reales. TESTING y PROPAGATE_EXCEPTIONS permanecen falsos para detectar los errores HTTP 500.

## Permisos de las operaciones revisadas

| Operación | Admin | Profesional | Paciente |
| --- | --- | --- | --- |
| GET /pacientes | Sí | Sí (sus pacientes y los validados) | 403 |
| GET /profesionales | Sí | 403 | 403 |
| POST colecciones; PUT y DELETE paciente/profesional | Sí | 403 | 403 |
| GET /paciente/id | Todos | Pacientes vinculados por ficha | Propio |
| GET /profesional/id | Todos | Propio | Profesionales vinculados por ficha |
| /admins y /admin/id | Sí | 403 | 403 |
| GET y POST /usuarios; DELETE /usuario/id | Sí | 403 | 403 |
| GET y PUT /usuario/id | Todos | Propio | Propio |
| POST /auth/register con rol paciente | Público | Público | Público |
| POST /auth/register con rol admin/profesional | Sí | 403 | 403 |

La política de los listados administrativos sigue app.routes.ts; las lecturas individuales preservan el perfil propio y la relación clínica representada por Ficha. Los permisos administrativos utilizan el rol actual de Usuario en la base, no solo un claim anterior del JWT.

Se protegieron /admins y las cuentas ajenas para impedir que el bloqueo de los listados pudiera eludirse creando un admin o cambiando su contraseña. PUT de usuario solo acepta nombre, email, telefono, dni y contrasena; no permite asignar relaciones ni roles.

## Errores y compatibilidad

JWTApi deriva únicamente las excepciones de JWT a los manejadores de JWTManager: ausencia/vencimiento produce 401; token malformado o firma inválida produce 422. El resto de los errores conserva el manejo RESTful.

Los doce listados validan page y per_page: cadenas no enteras, vacías o números menores que 1 producen 400. Se mantienen los valores por defecto (10 o 2), el límite de 20 donde ya existía y el JSON de paginación. Una página positiva fuera del rango sigue devolviendo una lista vacía con 200.

No se realizó una revisión completa de autorización de los demás recursos clínicos (fichas, planes, turnos, etc.). Conservan sus permisos anteriores y necesitan una política de acceso por entidad en otra etapa. No considerar estos cambios una garantía de seguridad completa de la API.

## Catálogo de ejercicios

GET conserva JWT; POST/PUT requieren admin o profesional; DELETE requiere admin. Los ejercicios asignados a planes no se pueden editar ni eliminar (409), para evitar modificar prescripciones o disparar la cascada de PlanEjercicio. Las pruebas del catálogo solo utilizan la base temporal y verifican que los registros clínicos relacionados permanecen intactos. POST y PUT exigen los cuatro campos del formulario.

Inventario y medida del 80%: [TP10.3 servicios](../../documentacion/tp10.3-servicios.md).
