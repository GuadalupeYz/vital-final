# Diagrama entidad relacion de la app

```mermaid
erDiagram
    usuario {
        int id_usuario PK
        string email
        string contrasena
        string nombre
        string telefono
        string DNI
        datetime create_at
        datetime update_at
    }
    Paciente {
        int id_paciente PK
        int id_usuario FK
        string estado_validacion
        datetime create_at
        datetime update_at
    }
    Profesional {
        int id_profesional PK
        int id_usuario FK
        int id_especialidad FK
        string estado
        datetime create_at
        datetime update_at
    }
    Admin {
        int id_admin PK
        int id_usuario FK
        datetime create_at
        datetime update_at
    }
    Empleado {
        int id_empleado PK
        int id_usuario FK
        datetime create_at
        datetime update_at
    }
    Turno {
        int id_turno PK
        int id_paciente FK
        date fecha
        datetime create_at
        datetime update_at
    }
    Notificacion {
        int id_notificacion PK
        int id_usuario FK
        string tipo
        string asunto
        string mensaje
        boolean leida
        datetime create_at
        datetime update_at
    }
    Especialidad {
        int id_especialidad PK
        string nombre
        string descripcion
        datetime create_at
        datetime update_at
    }
    Ficha {
        int id_ficha PK
        int id_paciente FK
        int id_profesional FK
        string motivo_consulta
        string diagnostico
        string antecedentes
        string estado
        datetime create_at
        datetime update_at
    }
    Plan {
        int id_plan PK
        int id_ficha FK
        string nombre
        string descripcion
        int duracion_semanas
        date fecha_inicio
        date fecha_fin
        boolean activo
        datetime create_at
        datetime update_at
    }
    Nota {
        int id_nota PK
        int id_plan FK
        date fecha
        text contenido
        datetime create_at
        datetime update_at
    }
    Plan_Ejercicio {
        int id_plan_ejercicio PK
        int id_plan FK
        int id_ejercicio FK
        int series
        int repeticiones
        datetime create_at
        datetime update_at
    }
    Ejercicio {
        int id_ejercicio PK
        string nombre
        string descripcion
        text instrucciones
        string imagen_url
        datetime create_at
        datetime update_at
    }

    usuario ||--o{ Notificacion : "recibe"
    usuario ||--|o Paciente : "es"
    usuario ||--|o Admin : "es"
    usuario ||--|o Profesional : "es"
    usuario ||--|o Empleado : "es"
    Especialidad ||--}| Profesional : "agrupa"
    Turno }o--|| Paciente : "pertenece a"
    Paciente ||--|{ Ficha : "tiene"
    Profesional ||--|{ Ficha : "gestiona"
    Ficha ||--|{ Plan : "contiene"
    Plan ||--|{ Nota : "tiene"
    Plan ||--|{ Plan_Ejercicio : "incluye"
    Ejercicio ||--|{ Plan_Ejercicio : "se asigna en"
```
