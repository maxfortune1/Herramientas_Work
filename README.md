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

## Despliegue automático desde GitHub (opcional)

Con el repositorio ya subido a GitHub, desde esta carpeta:

`firebase init hosting:github`

Responder: repositorio `usuario/checklist-ulog`, sin script de build (No),
desplegar en el canal live al hacer merge/push a `main` (Sí, rama `main`).
El comando crea la cuenta de servicio, guarda el secreto en GitHub y agrega los
archivos de workflow en `.github/workflows/`. Hacer commit y push de esos archivos.
Desde ahí, cada cambio a `public/index.html` en `main` se publica solo.

## Actualizar el formulario

Reemplazar `public/index.html` (y `public/vendor/` si cambia) por la nueva versión y hacer commit/push
(o `firebase deploy --only hosting` si no se usa la integración con GitHub).
