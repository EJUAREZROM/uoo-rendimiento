# UOO Rendimiento

Vistas de Estudio y Por coach, resumen mensual de Balance y Cyclewod, histórico de asistencias, comparación semanal y mapa de rendimiento por día y hora.

El tablero conserva las cifras anteriores hasta el 21 de noviembre de 2026. Para los cortes posteriores, Cyclewod usa las clases de su disciplina del reporte de Satélite. Balance reúne los registros de sus clases de ambos reportes cuando coinciden por fecha, hora y tipo de clase.

## Actualización diaria

En BoostApp → Reportes → Coaches → Horarios Impartidos – Resumen, consulta ambas sucursales. Cada JSON debe contener branch, range y rows con fecha y hora, clase, coach, reservaciones, asistencias, faltas y cancelaciones. Usa emptyConfirmed: true solo si el panel confirma que el reporte está vacío.

Ejecuta `node scripts/importar.mjs --diario corte-satelite.json corte-balance.json` para actualizar `docs/cortes.js`. GitHub Pages publica la carpeta `docs` desde `main`.
