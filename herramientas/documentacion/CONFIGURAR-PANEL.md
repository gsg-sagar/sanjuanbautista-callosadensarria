# Montar el panel de edición (una sola vez)

Objetivo: que el párroco, o quien tú decidas, cambie avisos, horarios, calendario, etc. desde un formulario, sin tocar código, y que cada cambio quede guardado y se pueda deshacer.

Cómo funciona: la web vive en un repositorio de GitHub. El panel (Pages CMS, https://pagescms.org) edita los archivos de `datos/` leyendo el archivo `.pages.yml`. Al guardar, GitHub Pages publica solo.

## Pasos (los hace el administrador)

1. **Publica la web con el panel incluido.** Doble clic en `herramientas/2-PUBLICAR-EN-GITHUB.bat`. Debe subir `.pages.yml` y la carpeta `.github/` (optimiza las fotos que se suban).
2. **Da permisos a quien edite.** En GitHub: repositorio → Settings → Collaborators → *Add people* → usuario de GitHub del párroco (con permiso de escritura). Si no tiene cuenta, que se cree una gratis en github.com.
3. **Entra al panel.** https://app.pagescms.org → *Iniciar sesión con GitHub* → elige el repositorio de la web.
4. **Comprueba la configuración.** Abre "Avisos y noticias" y mira que se vea el aviso existente con sus campos. Abre "Horarios de misa" y "Horario especial de Navidad" y comprueba lo mismo. Si un apartado da error, anota cuál y el mensaje.
5. **Prueba de extremo a extremo.** Crea un aviso de prueba, pulsa Guardar, espera 1–2 minutos y recarga la web con Ctrl+F5. Después bórralo.
6. **Entrega la guía** `GUIA-PARROCO.pdf` al párroco.

## Cómo se guardan y se deshacen los cambios

- Cada guardado del panel es un *commit* en GitHub, con fecha y autor. Nada se pierde.
- Para deshacer: GitHub → repositorio → *Commits* → el cambio erróneo → **Revert**.
- Antes de trabajar en tu ordenador, `2-PUBLICAR-EN-GITHUB.bat` trae lo editado desde el panel para no pisarlo.

## Qué no se edita desde el panel

`datos/textos.json` (textos fijos y traducciones), `datos/historia.json` y el diseño. Se cambian desde tu ordenador y se publican con el .bat.

## Fotos

Las fotos subidas desde el panel van a `imagenes/`. Una acción de GitHub (`.github/workflows/optimizar-imagenes.yml`) las reduce a un máximo de 1600 px y las recomprime si pesan más de 400 KB.
