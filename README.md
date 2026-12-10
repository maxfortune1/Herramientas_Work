# Checklist Ulog – Verificación de condiciones en terreno

Formulario móvil (CHECK-CAI-001) para verificar condiciones en terreno en el Centro de Acopio Integral.
El inspector marca cada control como Sí / No / N/A, la página calcula el % de cumplimiento y el
resultado, y arma el informe para enviarlo por correo o WhatsApp.

- Página: `public/index.html`, con las librerías de PDF en `public/vendor/` (jsPDF 2.5.2 y jsPDF-AutoTable 3.8.4, licencia MIT). Sin base de datos.
- "Compartir informe con PDF" usa el menú Compartir del teléfono (requiere HTTPS, que Firebase Hosting entrega por defecto).
- Hosting: Firebase Hosting (`firebase.json`, `.firebaserc`).

## Publicar en Firebase (primera vez)

1. Instalar Node.js (versión LTS) y luego la CLI de Firebase:
   `npm install -g firebase-tools`
2. Iniciar sesión: `firebase login`
3. Crear el proyecto en https://console.firebase.google.com (o con
   `firebase projects:create checklist-ulog`) y copiar su **ID de proyecto**.
4. En `.firebaserc`, reemplazar `REEMPLAZAR-CON-ID-DEL-PROYECTO` por ese ID.
5. Desde esta carpeta: `firebase deploy --only hosting`
6. La página queda en `https://<ID-del-proyecto>.web.app`.

## Despliegue automático desde GitHub

El workflow `.github/workflows/firebase-hosting.yml` publica la página en Firebase
cada vez que hay un push a `main` (también se puede lanzar a mano desde la pestaña Actions).
Necesita dos datos en GitHub (Settings → Secrets and variables → Actions):

1. **Variable** `FIREBASE_PROJECT_ID` (pestaña *Variables*): el ID del proyecto de Firebase.
2. **Secreto** `FIREBASE_SERVICE_ACCOUNT` (pestaña *Secrets*): el JSON completo de una cuenta de servicio.
   Para obtenerlo: Firebase Console → ⚙️ Configuración del proyecto → Cuentas de servicio →
   "Generar nueva clave privada". Pegar el contenido del archivo descargado.

Mientras falten, el workflow termina con un aviso y no publica nada.
Después de agregarlos: pestaña Actions → "Publicar en Firebase Hosting" → Run workflow.

## Actualizar el formulario

Reemplazar `public/index.html` (y `public/vendor/` si cambia) por la nueva versión y hacer commit/push
(se publica solo; o `firebase deploy --only hosting` desde un computador).
