# UOO Rendimiento

Tablero de reservaciones y asistencia de UOO Satélite y UOO Balance. Los reportes se muestran por separado porque BoostApp incluye sesiones en común. El histórico inicial termina el 4 de diciembre de 2026.

Fuente: BoostApp → Reportes → Coaches → Horarios Impartidos – Resumen. Selecciona la fecha de la clase en hora de Ciudad de México y extrae ambas sucursales. Cada reporte JSON contiene `branch`, `range` y `rows`, con fecha y hora, clase, coach, reservaciones, asistencias, faltas y cancelaciones. Un reporte vacío requiere `emptyConfirmed: true` después de confirmarlo en el panel.

Ejecuta `node scripts/importar.mjs --diario corte-satelite.json corte-balance.json` para actualizar `docs/cortes.js`. Cada fecha contiene ambos reportes y se puede volver a importar sin duplicados. GitHub Pages publica `main` desde `/docs`.
