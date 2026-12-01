"""Fixtures de demostración (solo para la SQLite temporal de local.py --test-data y para tests).

Todas las fechas son relativas a date.today() para que las métricas del mes actual y los
pacientes estancados tengan datos interesantes siempre. Contraseña de todas las cuentas: solo-demo.
"""
from datetime import date, datetime, time, timedelta

from main import db
from main.models import (
    UsuarioModel, AdminModel, EmpleadoModel, PacienteModel, ProfesionalModel, EspecialidadModel, TurnoModel,
    FichaModel, PlanModel, NotaModel, EjercicioModel, PlanEjercicioModel, NotificacionModel,
)
from main.models.usuario import hash_password

PASSWORD = "solo-demo"

ESPECIALIDADES = {
    "Traumatología": "Rehabilitación de lesiones óseas, articulares y musculares.",
    "Deportología": "Readaptación física y retorno seguro al deporte.",
    "Postural": "Corrección postural y tratamiento de dolores de espalda y cuello.",
    "Neurológica": "Rehabilitación de secuelas neurológicas y trastornos del movimiento.",
}

EJERCICIOS = [
    ("Sentadilla asistida", "Fortalecimiento de cuádriceps y glúteos con apoyo.",
     "De pie, pies al ancho de hombros y manos apoyadas en una silla. Bajá lento hasta 60 grados de flexión de rodilla y subí empujando con los talones. Mantené la espalda recta."),
    ("Puente de glúteos", "Activación de glúteos y estabilidad lumbopélvica.",
     "Boca arriba con rodillas flexionadas. Elevá la pelvis hasta alinear hombros, caderas y rodillas, sostené 2 segundos y bajá controlando."),
    ("Elevación de pierna recta", "Fortalecimiento de cuádriceps sin carga articular.",
     "Boca arriba, una pierna flexionada. Con la otra estirada, elevala hasta la altura de la rodilla contraria y bajá lento."),
    ("Plancha lateral", "Estabilidad del core y de la cintura escapular.",
     "Apoyado sobre el antebrazo y el borde del pie, elevá la cadera formando una línea recta. Sostené 20 a 30 segundos por lado."),
    ("Estiramiento de isquiotibiales", "Mejora de la flexibilidad posterior del muslo.",
     "Sentado con una pierna estirada, inclinate hacia adelante con la espalda recta hasta sentir tensión suave. Sostené 30 segundos sin rebotar."),
    ("Equilibrio unipodal", "Propiocepción de tobillo y rodilla.",
     "Parado sobre una pierna, rodilla ligeramente flexionada. Sostené 30 segundos. Progresá con los ojos cerrados o sobre una superficie blanda."),
    ("Rotación externa de hombro con banda", "Fortalecimiento del manguito rotador.",
     "Codo pegado al cuerpo a 90 grados, banda elástica en la mano. Rotá el antebrazo hacia afuera lento y volvé controlando."),
    ("Bird-dog", "Control motor lumbar y coordinación.",
     "En cuatro apoyos, extendé el brazo derecho y la pierna izquierda a la vez sin rotar la pelvis. Sostené 3 segundos y alterná."),
    ("Movilidad de cadera en cuadrupedia", "Movilidad articular de cadera.",
     "En cuatro apoyos, llevá la cadera hacia atrás hasta los talones y volvé. Movimiento fluido, sin dolor."),
    ("Caminata con obstáculos", "Reeducación de la marcha y coordinación.",
     "Caminá sobre una línea esquivando conos o pequeñas vallas, elevando bien la rodilla. Realizá 4 pasadas de 5 metros."),
]


def load_demo_data():
    today = date.today()
    first_of_month = today.replace(day=1)
    password_hash = hash_password(PASSWORD)
    dni_counter = [90000000]

    def stamp(d, in_month=False):
        """create_at del registro; con in_month se lleva al mes actual para alimentar las métricas mensuales."""
        return datetime.combine(max(d, first_of_month) if in_month else d, time(10, 0))

    def ago(days):
        return today - timedelta(days=days)

    def make_user(nombre, email, created):
        dni_counter[0] += 1
        user = UsuarioModel(nombre=nombre, email=email, dni=str(dni_counter[0]), telefono="2615550" + str(dni_counter[0])[-3:],
                            contrasena=password_hash, create_at=created, update_at=created)
        db.session.add(user)
        db.session.flush()
        return user

    # ---------- admin ----------
    admin_user = make_user("Admin Demo", "admin@example.test", stamp(ago(200)))
    db.session.add(AdminModel(usuario_id=admin_user.id))

    # ---------- empleado (recepción) ----------
    empleado_user = make_user("Recepción Demo", "empleado@example.test", stamp(ago(190)))
    db.session.add(EmpleadoModel(usuario_id=empleado_user.id))

    # ---------- profesionales ----------
    def profesional(nombre, email, tipo, especialidades, descripcion, estado="activo"):
        user = make_user(nombre, email, stamp(ago(180)))
        prof = ProfesionalModel(usuario_id=user.id, tipo=tipo, estado=estado, descripcion=descripcion)
        for esp in especialidades:
            prof.especialidades.append(EspecialidadModel(nombre=esp, descripcion=ESPECIALIDADES[esp]))
        db.session.add(prof)
        db.session.flush()
        return prof

    camila = profesional("Camila Rojas", "profesional@example.test", "kinesiologo", ["Traumatología"],
                         "Kinesióloga con 10 años de experiencia en lesiones de tobillo y rodilla.")
    lucas = profesional("Lucas Méndez", "lucas.mendez@example.test", "kinesiologo", ["Traumatología"],
                        "Rehabilitación postquirúrgica de hombro y rodilla.")
    tomas_a = profesional("Tomás Aguirre", "tomas.aguirre@example.test", "kinesiologo", ["Traumatología"],
                          "Fracturas y rehabilitación de miembro superior.")
    sofia = profesional("Sofía Paz", "sofia.paz@example.test", "entrenador", ["Deportología"],
                        "Entrenadora funcional, retorno al deporte y prevención de lesiones.")
    nicolas = profesional("Nicolás Vega", "nicolas.vega@example.test", "entrenador", ["Deportología"],
                          "Readaptación para corredores y deportes de conjunto.")
    bruno = profesional("Bruno Castro", "bruno.castro@example.test", "kinesiologo", ["Deportología"],
                        "Kinesiología deportiva y vendajes funcionales.")
    martin = profesional("Martín Herrera", "martin.herrera@example.test", "kinesiologo", ["Postural"],
                         "Reeducación postural global y dolor cervical.")
    diego = profesional("Diego Sosa", "diego.sosa@example.test", "entrenador", ["Postural", "Deportología"],
                        "Entrenamiento correctivo y ejercicio terapéutico.")
    florencia = profesional("Florencia Gil", "florencia.gil@example.test", "kinesiologo", ["Postural"],
                            "Pilates terapéutico y escoliosis.")
    valentina = profesional("Valentina Cruz", "valentina.cruz@example.test", "kinesiologo", ["Neurológica"],
                            "Neurorrehabilitación en adultos.")
    julieta = profesional("Julieta Ríos", "julieta.rios@example.test", "kinesiologo", ["Neurológica"],
                          "Rehabilitación vestibular y del equilibrio.")
    suspendido = profesional("Profesional Suspendido", "suspendido@example.test", "kinesiologo", ["Neurológica"],
                             "Cuenta suspendida (demostración).", estado="suspendido")

    # ---------- ejercicios ----------
    ejercicios = []
    for i, (nombre, descripcion, instrucciones) in enumerate(EJERCICIOS):
        ej = EjercicioModel(nombre=nombre, descripcion=descripcion, instrucciones=instrucciones,
                            imagen_url=None)
        db.session.add(ej)
        ejercicios.append(ej)
    db.session.flush()

    # ---------- helpers clínicos ----------
    def paciente(nombre, email, validacion="validado", acceso="activo", motivo=None):
        user = make_user(nombre, email, stamp(ago(150)))
        pac = PacienteModel(usuario_id=user.id, estado_validacion=validacion, estado_acceso=acceso,
                            motivo_suspension=motivo, create_at=stamp(ago(150)))
        db.session.add(pac)
        db.session.flush()
        return pac

    def ficha(pac, prof, diagnostico, motivo, antecedentes, dias, estado="activa", in_month=False):
        f = FichaModel(paciente_id=pac.id, profesional_id=prof.id, diagnostico=diagnostico, motivo_consulta=motivo,
                       antecedentes=antecedentes, estado=estado, create_at=stamp(ago(dias), in_month))
        db.session.add(f)
        db.session.flush()
        return f

    def plan(f, nombre, descripcion, dias, semanas, activo, ejs, in_month=False):
        inicio = ago(dias)
        p = PlanModel(ficha_id=f.id, nombre=nombre, descripcion=descripcion, duracion_semanas=semanas,
                      fecha_inicio=inicio, fecha_fin=inicio + timedelta(weeks=semanas), activo=activo,
                      create_at=stamp(inicio, in_month))
        for idx, series, reps in ejs:
            p.plan_ejercicios.append(PlanEjercicioModel(ejercicio_id=ejercicios[idx].id, series=series, repeticiones=reps))
        db.session.add(p)
        db.session.flush()
        return p

    def nota(p, dias, contenido, progreso=None, in_month=False):
        fecha = ago(dias)
        db.session.add(NotaModel(plan_id=p.id, fecha=fecha, contenido=contenido, progreso=progreso,
                                 create_at=stamp(fecha, in_month)))

    # ---------- paciente validado y activo, con 3 planes ----------
    demo = paciente("Paciente Demo", "paciente@example.test")
    f = ficha(demo, camila, "Esguince de tobillo grado II", "Dolor e inflamación tras torcedura jugando al fútbol",
              "Sin cirugías previas", 60)
    p1 = plan(f, "Fase 1: control del dolor", "Reducción de la inflamación y movilidad suave.", 60, 4, False,
              [(2, 3, 12), (1, 3, 10), (4, 2, 30)])
    nota(p1, 55, "Primera sesión: edema moderado, buena tolerancia a la movilidad.", "estable")
    nota(p1, 48, "Disminuyó el dolor al apoyar. Se agrega puente de glúteos.", "mejora")
    nota(p1, 41, "Edema casi resuelto. Se pasa a la siguiente fase.", "mejora")
    p2 = plan(f, "Fase 2: movilidad y fuerza", "Recuperar rango articular y fuerza de la musculatura estabilizadora.", 30, 3, False,
              [(0, 3, 12), (1, 3, 12), (3, 3, 20), (4, 2, 30)])
    nota(p2, 26, "Buen rango de dorsiflexión. Sin dolor en sentadilla asistida.", "mejora")
    nota(p2, 19, "Fuerza de peroneos al 80% respecto del lado sano.", "mejora")
    nota(p2, 12, "Molestia leve tras un día de mucha caminata.", "estable")
    p3 = plan(f, "Fase 3: propiocepción y retorno", "Equilibrio, coordinación y retorno progresivo a la actividad.", 7, 6, True,
              [(5, 3, 30), (9, 4, 5), (6, 3, 12), (8, 2, 10)], in_month=True)
    nota(p3, 5, "Mantiene equilibrio unipodal 30 segundos sin compensaciones.", "mejora", in_month=True)
    nota(p3, 2, "Sin dolor. Se progresa con ojos cerrados.", "mejora", in_month=True)
    db.session.add(TurnoModel(paciente_id=demo.id, fecha=today + timedelta(days=7)))
    db.session.add(TurnoModel(paciente_id=demo.id, fecha=today + timedelta(days=14)))
    db.session.add(NotificacionModel(
        usuario_id=demo.usuario_id, tipo="plan", asunto=f"Nuevo plan: {p3.nombre}",
        mensaje=f"Camila Rojas te envió por email el plan '{p3.nombre}'.", leida=False, create_at=stamp(ago(7), True)))
    db.session.add(NotificacionModel(
        usuario_id=demo.usuario_id, tipo="plan", asunto=f"Nuevo plan: {p2.nombre}",
        mensaje=f"Camila Rojas te envió por email el plan '{p2.nombre}'.", leida=True, create_at=stamp(ago(30))))

    # ---------- pendiente de validación ----------
    paciente("Martina Pendiente", "pendiente@example.test", validacion="espera_validacion")

    # ---------- suspendidos ----------
    sofi = paciente("Sofía Impaga", "suspendido.paciente@example.test", acceso="suspendido", motivo="sesiones_impagas")
    f = ficha(sofi, lucas, "Tendinopatía rotuliana", "Dolor anterior de rodilla al subir escaleras", "Corredora recreativa", 90)
    plan(f, "Fase inicial: carga isométrica", "Analgesia con isométricos.", 90, 3, False, [(2, 4, 30), (1, 3, 12)])
    p = plan(f, "Fortalecimiento excéntrico", "Carga progresiva del tendón rotuliano.", 40, 8, True,
             [(0, 4, 8), (2, 3, 15), (5, 3, 30)])
    nota(p, 35, "Buena respuesta a la carga. Dolor 3/10.", "mejora")
    nota(p, 20, "Estable, sin progresión de carga por falta de asistencia.", "estable")
    db.session.add(TurnoModel(paciente_id=sofi.id, fecha=today + timedelta(days=3)))

    alta = paciente("Alta Pendiente", "alta.pendiente@example.test", acceso="suspendido", motivo="alta_pendiente")
    f = ficha(alta, martin, "Cervicalgia postural", "Dolor cervical por trabajo de escritorio", "Sedentarismo", 75)
    p = plan(f, "Reeducación postural cervical", "Ejercicios de control cervicoescapular.", 70, 4, False,
             [(7, 3, 8), (8, 2, 10), (6, 3, 12)])
    nota(p, 62, "Mejor control escapular.", "mejora")
    nota(p, 50, "Objetivos cumplidos, se sugiere el alta.", "mejora")

    # ---------- estancados ----------
    ramiro = paciente("Ramiro Costa", "ramiro.costa@example.test")
    f = ficha(ramiro, camila, "Lumbalgia mecánica", "Dolor lumbar recurrente", "Trabajo con carga de peso", 50)
    p = plan(f, "Estabilización lumbar", "Core y movilidad de cadera.", 45, 6, True, [(7, 3, 8), (8, 2, 10), (3, 3, 20)])
    nota(p, 40, "Dolor 5/10, buena técnica en bird-dog.", "estable")
    nota(p, 30, "Sin cambios significativos. No volvió a controles.", "estable")

    julia = paciente("Julia Benítez", "julia.benitez@example.test")
    f = ficha(julia, valentina, "Secuelas de ACV leve", "Torpeza en el miembro superior izquierdo", "Hipertensión", 55, in_month=True)
    p = plan(f, "Control motor de miembro superior", "Tareas de alcance y destreza fina.", 50, 10, True,
             [(6, 3, 10), (9, 3, 5)], in_month=True)
    nota(p, 12, "Sin avances en destreza fina.", "estable", in_month=True)
    nota(p, 6, "Fatiga al final de la sesión; empeora el temblor.", "empeora", in_month=True)
    nota(p, 2, "Se mantiene igual que la semana anterior.", "estable", in_month=True)

    # ---------- pacientes activos con buena evolución (alimentan las métricas del mes) ----------
    tomas = paciente("Tomás Sánchez", "tomas.sanchez@example.test")
    f = ficha(tomas, sofia, "Retorno al deporte post LCA", "Readaptación tras reconstrucción de LCA", "Cirugía hace 6 meses", 25, in_month=True)
    p = plan(f, "Readaptación deportiva fase 2", "Fuerza excéntrica y pliometría inicial.", 20, 12, True,
             [(0, 4, 8), (5, 3, 30), (9, 4, 5)], in_month=True)
    nota(p, 10, "Sentadilla con carga al 60%. Sin derrame.", "mejora", in_month=True)
    nota(p, 3, "Salto bilateral sin dolor, se agrega pliometría baja.", "mejora", in_month=True)

    lucia = paciente("Lucía Fernández", "lucia.fernandez@example.test")
    f = ficha(lucia, nicolas, "Fascitis plantar", "Dolor en el talón al correr", "Corredora, 30 km por semana", 16, in_month=True)
    p = plan(f, "Readaptación para running", "Fortalecimiento de pie y gemelos.", 14, 6, True, [(5, 3, 30), (4, 2, 30), (2, 3, 12)],
             in_month=True)
    nota(p, 4, "Dolor 2/10 en la primera pisada.", "mejora", in_month=True)

    gonzalo = paciente("Gonzalo Ibarra", "gonzalo.ibarra@example.test")
    f = ficha(gonzalo, tomas_a, "Fractura de muñeca (rehabilitación)", "Rigidez tras retirar el yeso", "Caída en bicicleta", 28, in_month=True)
    p = plan(f, "Recuperación de movilidad de muñeca", "Movilidad y fortalecimiento progresivo.", 25, 8, True,
             [(6, 3, 12), (3, 2, 15)], in_month=True)
    nota(p, 6, "Rango de flexión al 70%.", "estable", in_month=True)
    nota(p, 1, "Mejor rango, se aumenta la resistencia de la banda.", "mejora", in_month=True)

    paula = paciente("Paula Domínguez", "paula.dominguez@example.test")
    f = ficha(paula, diego, "Escoliosis leve", "Control y fortalecimiento del tronco", "Sin antecedentes", 40)
    p = plan(f, "Ejercicio correctivo de tronco", "Core y movilidad torácica.", 35, 8, True, [(3, 3, 20), (7, 3, 8), (8, 2, 10)])
    nota(p, 9, "Buena adherencia, mejor control de pelvis.", "mejora", in_month=True)
    nota(p, 2, "Se progresa la plancha lateral.", "mejora", in_month=True)
    # ficha antigua con el profesional suspendido
    f_old = ficha(paula, suspendido, "Mareos posturales (ficha antigua)", "Evaluación de equilibrio", "Sin antecedentes", 130, estado="cerrada")
    p_old = plan(f_old, "Entrenamiento vestibular", "Ejercicios de equilibrio y mirada.", 125, 4, False, [(5, 3, 30)])
    nota(p_old, 110, "Sin mareos. Se cierra el seguimiento.", "mejora")

    andres = paciente("Andrés Molina", "andres.molina@example.test")
    f = ficha(andres, lucas, "Reconstrucción de manguito rotador", "Rehabilitación postquirúrgica de hombro", "Cirugía hace 2 meses", 20, in_month=True)
    p = plan(f, "Hombro postquirúrgico fase 2", "Movilidad activa asistida.", 18, 8, True, [(6, 3, 12), (7, 2, 8)], in_month=True)
    nota(p, 3, "Elevación activa hasta 100 grados sin dolor.", "mejora", in_month=True)

    flor_pac = paciente("Rocío Paz", "rocio.paz@example.test")
    f = ficha(flor_pac, florencia, "Cifosis dorsal postural", "Dolor interescapular", "Estudiante", 12, in_month=True)
    plan(f, "Movilidad torácica", "Extensión torácica y fortalecimiento escapular.", 10, 4, True, [(8, 2, 10), (6, 3, 12)], in_month=True)

    # validado sin ficha: sirve para probar "crear ficha" desde el panel del profesional
    paciente("Valeria Sin Ficha", "valeria.sinficha@example.test")

    db.session.commit()
