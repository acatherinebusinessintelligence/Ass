# Sistema de Asistencia por Geolocalización

Proyecto frontend listo para publicar en **GitHub Pages**.

## Qué hace

- Permite a estudiantes registrar asistencia.
- Valida la ubicación usando el GPS del navegador.
- Verifica radio permitido, horario de asistencia y código de acceso.
- Guarda registros localmente en el navegador.
- Puede enviar los datos a un **webhook de n8n** o **Google Apps Script**.
- Permite exportar asistencia en **CSV** o **JSON**.

## Estructura

- `index.html` → interfaz
- `style.css` → estilos
- `app.js` → lógica del sistema

## Cómo usarlo localmente

1. Descarga o clona el repositorio.
2. Abre `index.html` en el navegador.
3. En algunos navegadores, la geolocalización funciona mejor si lo ejecutas en servidor local.

## Publicarlo en GitHub Pages

1. Crea un repositorio nuevo en GitHub.
2. Sube estos archivos al repositorio.
3. Ve a **Settings > Pages**.
4. En **Build and deployment**, selecciona:
   - Source: `Deploy from a branch`
   - Branch: `main` / root
5. Guarda los cambios.
6. GitHub te dará una URL pública.

## Configuración docente

En el panel de configuración puedes definir:

- nombre del curso
- latitud y longitud del aula
- radio permitido en metros
- hora de inicio
- hora de cierre
- código de asistencia
- webhook opcional

## Conexión con n8n

En n8n crea un **Webhook** en método `POST` y copia la URL en el campo `URL webhook opcional`.

Los datos enviados tendrán esta estructura:

```json
{
  "timestamp": "2026-03-12T18:00:00.000Z",
  "name": "Nombre estudiante",
  "email": "correo@universidad.edu.co",
  "studentId": "12345",
  "courseName": "Infraestructura IA",
  "distanceMeters": 12.3,
  "latitude": 4.6,
  "longitude": -74.08,
  "gpsAccuracy": 18,
  "status": "Registrado"
}
```

## Limitación importante

Como este proyecto funciona en frontend puro, **la seguridad no es total**. Para uso institucional real, conviene conectar:

- GitHub Pages + n8n
- GitHub Pages + Google Apps Script
- o un backend propio

## Ideas de mejora

- autenticación con correo institucional
- QR dinámico por clase
- dashboard docente
- alertas automáticas por ausencias
- consolidación en Google Sheets
