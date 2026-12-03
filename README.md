# Verificación de EPP – Laboratorios de Biotecnología UNEMI

Aplicativo web para el registro y la verificación de equipos de protección personal (EPP) mediante visión artificial. Identifica al estudiante con el código QR de su carné, detecta en vivo la bata, los guantes, la mascarilla y las gafas con un modelo YOLOv8, y registra cada validación para su seguimiento.

**Autores:** Leo Joel Moyota Martínez y Karla Nohelia Santillán Cabrera · Ingeniería en Software · UNEMI

## Funcionalidades

- **Docente/Encargado:** identificación del estudiante por QR o código del carné (con consulta al SGA), verificación de EPP en vivo, registro y corrección de validaciones, historial e incidencias, exportación a CSV, dashboard de indicadores, reincidencia y llamado de atención por correo, resumen de la práctica y asistente de voz.
- **Administrador:** laboratorios y EPP exigidos con su umbral de confianza, catálogo de EPP, usuarios y roles, estudiantes y carnés, periodos académicos, parámetros generales, modelo de visión activo y auditoría.
- **Ambos roles:** inicio de sesión por perfil y recuperación de contraseña por correo.

## Requisitos

- Python 3.12 o superior
- PostgreSQL 16 o superior (con pgAdmin)
- Git
- Google Chrome o Microsoft Edge, y una cámara web

## Instalación

1. Clonar el repositorio (o descomprimir el .zip del código):
   ```
   git clone https://github.com/KarlaSantillan/verificacion-epp.git
   cd verificacion-epp
   ```
2. Crear y activar el entorno virtual:
   ```
   python -m venv venv
   venv\Scripts\activate
   ```
3. Instalar las dependencias (la primera vez tarda varios minutos, porque incluye PyTorch):
   ```
   pip install -r requirements.txt
   ```
4. En pgAdmin (Query Tool), ejecutar por separado:
   ```sql
   CREATE USER epp_user WITH PASSWORD 'su_clave';
   CREATE DATABASE epp_db OWNER epp_user ENCODING 'UTF8';
   ```
5. Copiar `.env.example` como `.env` y completar la contraseña de la base de datos (`DB_PASSWORD`). Los demás valores pueden quedarse como están para probar el sistema.
6. Verificar la conexión:
   ```
   python manage.py check --database default
   ```

## Base de datos

Elija **una** de las dos opciones.

### Opción A · Restaurar la base de demostración (recomendada)

El archivo `epp_demo.sql` (incluido en la carpeta de entrega) trae las tablas, los datos iniciales, las cuentas de prueba y el modelo `epp_v2` registrado como activo. Contiene solo datos de prueba.

```
psql -U epp_user -h localhost -d epp_db -f epp_demo.sql
```

Para que funcione con esta base, el `QR_HASH_KEY` del `.env` debe ser el mismo de `.env.example`.

### Opción B · Crear la base desde cero

```
python manage.py migrate
python manage.py cargar_datos_iniciales
python manage.py createsuperuser
```

`cargar_datos_iniciales` crea los roles, el catálogo de EPP, dos laboratorios piloto, el periodo académico y los parámetros. Después, con la cuenta creada:

1. En **Usuarios y roles**, asígnele el rol Administrador y cree una cuenta con el rol Docente/Encargado (las cuentas usan correo `@unemi.edu.ec`).
2. En **Modelo de visión**, registre el archivo `modelos/epp_v2.pt` y márquelo como activo.

## Ejecución

```
python manage.py runserver
```

Abra **http://127.0.0.1:8000/** en Chrome o Edge, elija el perfil e inicie sesión. Al verificar, permita el acceso a la cámara (el navegador solo lo permite en `localhost` o con HTTPS).

## Credenciales de prueba (base de demostración)

| Perfil | Correo | Contraseña |
| --- | --- | --- |
| Docente/Encargado | docente.demo@unemi.edu.ec | Docente-Demo-2026 |
| Administrador | admin.demo@unemi.edu.ec | Admin-Demo-2026 |

Son cuentas solo para pruebas; no corresponden a personas reales.

## Correo (opcional)

Sin configurar el correo, los mensajes (llamado de atención, resumen de la práctica y recuperación de contraseña) se muestran en la consola donde corre `runserver`. Para enviarlos de verdad, complete en el `.env` las variables `CORREO_*` que aparecen comentadas en `.env.example`, usando una contraseña de aplicación de Gmail.

## Pruebas automáticas

```
python manage.py test
```

## Estructura

| Aplicación | Responsabilidad |
| --- | --- |
| `usuarios` | Usuario personalizado, perfiles, inicio de sesión y recuperación de contraseña |
| `configuracion` | Laboratorios, catálogo de EPP, periodos, parámetros y modelos de visión |
| `estudiantes` | Estudiantes, carnés, identificación por QR o código y consulta al SGA |
| `verificacion` | Detección de EPP, evaluación, registro, corrección y prácticas |
| `historial` | Registros, incidencias y exportación a CSV |
| `seguimiento` | Reincidencia, llamados de atención y notificaciones |
| `auditoria` | Registro automático de cambios |
| `administracion` | Pantallas de gestión del administrador |
| `core` | Inicio con dashboard, menú por rol, ayuda y asistente de voz |

Los modelos entrenados están en `modelos/` (`epp_v2.pt` es el activo). El archivo `.env` nunca se sube al repositorio.
