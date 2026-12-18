# Cómo se mantiene la web de la parroquia

## Lo que cambia con frecuencia (sin tocar código)
Todo el contenido vive en la carpeta `datos/` (archivos JSON). Las páginas lo leen solas:

| Archivo | Qué contiene | Dónde se ve |
|---|---|---|
| `horarios.json` | Misas, despacho, Cáritas, **cambios de horario** (Navidad, Semana Santa…) | Portada ("próximas celebraciones"), Horarios, Calendario |
| `avisos.json` | Avisos y noticias (se pueden destacar y caducan solos) | Portada y Avisos |
| `navidad.json` | Horario especial de Navidad (se oculta solo al terminar) | Horarios |
| `calendario.json` | Eventos puntuales (con botón "Añadir a mi calendario") | Calendario |
| `pastoral.json` | Grupos, catequesis, horarios | Pastoral y agenda semanal |
| `cofradias.json` | Cofradías | Cofradías |
| `galeria.json` | Fotos | Galería |
| `parroquia.json` | Correo, redes, despacho, sacerdotes, IBAN, Obispado | Contacto, Donativos y pie |
| `textos.json` | Textos fijos de la web en español, valenciano e inglés | Toda la web |

### Panel de edición (para otras personas)
El archivo `.pages.yml` configura un panel con formularios en https://pagescms.org:
1. Entrar con la cuenta de GitHub que tenga acceso al repositorio de la web.
2. Elegir el repositorio y editar "Avisos", "Horarios", etc. como si fueran formularios.
3. Al guardar, el cambio se publica solo (en uno o dos minutos).

Los textos tienen tres casillas (Español / Valencià / English). Si se deja una vacía, se muestra el español.

## Cuando cambian el menú, el pie o la estructura de una página
Las páginas `.html` se generan desde `herramientas/construir/fuentes/`. Después de editar esos archivos:

    doble clic en herramientas/3-REGENERAR-PAGINAS.bat

## Notas
- Los avisos con "Dejar de mostrar a partir del día" desaparecen solos.
- Para suspender una misa un día concreto: Horarios → "Cambios de horario" → acción "Se suspende".
- `herramientas/prototipo-anterior/` guarda la versión anterior de la web por si hiciera falta volver atrás.
- Las tipografías están dentro de la web (`assets/fonts`); no se carga nada de Google.
