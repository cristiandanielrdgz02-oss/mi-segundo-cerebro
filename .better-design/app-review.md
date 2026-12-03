# MSB — revisión Better Design (parcial)

Fecha: 2026-12-03
Rama: `chore/ponytail-simplify-2026-12-03`
Fuente: `index.html` en la rama indicada.

## Alcance y resultado

Se identificaron 8 paneles de la aplicación: Inicio, Pendientes, Agenda, Estudio, Memoria de voz, Captura, Cuenta y Administración. Se ejecutó la revisión de comprensión/copy de los 8 paneles.

**Resultado de copy:** 0 críticos, 14 serios y 1 menor. Los hallazgos son **Derived** (extraídos por Better Design del código/copy), no mediciones de usuarios.

## Hallazgos serios

1. **Pendientes — 3**
   - `mom`: JPG/PNG aparecen como siglas sin explicación inicial. Es un hallazgo de copy menor en contexto, pero Better Design lo clasifica serio.
   - `focus`: 9 campos visibles al mismo tiempo en un espacio de trabajo.
   - `focus`: 128 palabras de explicación permanente antes/de forma próxima al trabajo.

2. **Agenda — 2**
   - `focus`: 7 campos visibles al mismo tiempo.
   - `focus`: 142 palabras de explicación permanente.

3. **Estudio — 2**
   - `focus`: 5 campos visibles al mismo tiempo.
   - `focus`: 78 palabras de explicación permanente.

4. **Memoria de voz — 1**
   - `focus`: 71 palabras de explicación permanente.

5. **Captura inteligente — 3**
   - `mom`: aparece JSON sin explicar.
   - `focus`: 6 campos visibles al mismo tiempo.
   - `focus`: 138 palabras de explicación permanente.

6. **Cuenta — 2**
   - `mom`: aparece la sigla MS sin explicación.
   - `focus`: 74 palabras de explicación permanente.

7. **Administración — 1 serio y 1 menor**
   - `focus`: 53 palabras de explicación permanente.
   - `mom` (menor): el término técnico “token” aparece sin explicar.

## Lo que sí pasó

- Se creó el mapa de áreas y flujos en `.better-design/feature-map.json`.
- Se comprobó el texto de cada uno de los 8 paneles con Better Design.
- Inicio pasó la comprobación de comprensión sin hallazgos.
- Los demás paneles pasaron las pruebas de explicación breve y captura de pantalla, pero fallaron el test de foco por campos o texto de ayuda persistente.

## Lo que no se ha comprobado

- **Revisión visual por captura:** no ejecutada. No se dispone aquí de una captura autenticada de cada panel.
- **Espaciado medido:** no ejecutado; la herramienta requiere capturar geometría real del navegador en 390, 1440 y 1728 px.
- **Accesibilidad dinámica y teclado:** no ejecutada.
- **Comportamiento de diálogos, estados, sincronización y controles:** no ejecutado por Better Design en esta pasada.
- **Revisión de código UI dedicada:** no disponible en las herramientas conectadas de esta sesión.
- **Pantallas autenticadas/estados vacíos:** requieren acceso a la aplicación ejecutándose y sesión de prueba.

No se declara la interfaz aprobada ni lista para producción. Los hallazgos de copy son candidatos a corregir con cambios pequeños, preservando toda la información necesaria para seguridad, instrucciones y recuperación de datos. No se editó el código de la interfaz durante esta revisión.


## Iteración UX 1 — cambios aplicados

Commit de interfaz: `6ccfaf54dfde50422c9982d1f2b9c03672520d91`

- **Pendientes:** el registro rápido mantiene visible la tarea y la fecha; materia, tipo y evidencia pasan a un bloque opcional desplegable. Los identificadores de controles se conservaron para no romper el JavaScript existente.
- **Agenda:** el calendario permanece como foco. La importación de horario por imagen y el formulario manual de clase quedan plegados hasta que el usuario los necesita; se conservan todos los campos y pasos de revisión de IA.
- **Memoria de voz:** la instrucción inicial se acortó; privacidad, procesamiento en la nube y permiso docente quedan disponibles en un desplegable junto al flujo.
- **Captura:** los formatos compatibles quedan en ayuda desplegable. Se cambió “JSON” por “archivo de respaldo” en la explicación visible, sin quitar la advertencia de que los archivos originales aún no sincronizados permanecen solo en el dispositivo.
- No se alteró la paleta, el tema oscuro, la navegación ni el diseño de marca existente.

## Validación de la iteración

- GitHub Actions, ejecución `47149403951`, terminó **success**.
- Pasaron sintaxis del Service Worker y del Worker de IA, contrato de seguridad del Worker, sintaxis JavaScript inline, salvaguardas de estabilidad, respaldo/restauración, iconos PWA, aislamiento y merge de sincronización, y cola de borrado.
- Better Design volvió a leer los paneles modificados. Su comprobador de comprensión es de texto y no interpreta de forma fiable el estado colapsado de elementos HTML `details`; por eso todavía cuenta campos y párrafos que ahora están ocultos hasta que la persona los despliega. No se debe interpretar esa cifra como un recuento visual de campos abiertos.
- La auditoría visual y de espaciado real sigue pendiente: requiere capturas del navegador en tamaños móvil y escritorio. No se afirma que esta parte esté aprobada.
- No se desplegó ni se fusionó a producción.
