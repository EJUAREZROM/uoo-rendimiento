import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const destination = fileURLToPath(new URL('../docs/datos.js', import.meta.url));
const prefix = 'window.UOO_DATA = ';
const months = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const labels = { satelite: 'UOO Satélite', balance: 'UOO Balance' };
const fold = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const iso = (date) => {
  const parts = /^(\d{1,2}) (\S+) (\d{4})$/.exec(date.trim());
  if (!parts) throw Error(`Fecha inesperada: ${date}`);
  const [,day,month,year] = parts;
  const m = months.indexOf(month);
  const value = new Date(Date.UTC(Number(year), m, Number(day)));
  if (m < 0 || value.getUTCDate() !== Number(day)) throw Error(`Fecha inválida: ${date}`);
  return value.toISOString().slice(0,10);
};

function decode(block) {
  const branch = Object.keys(labels).find(key => fold(block.branch).endsWith(fold(labels[key])));
  if (!branch) throw Error('Sucursal desconocida');
  const [start,end] = block.range.split(/\s+—\s+/).map(iso);
  if (!end || start > end) throw Error('El rango del reporte es inválido');
  if (!Array.isArray(block.rows) || block.rows.length >= 2000 ||
      (!block.rows.length && block.emptyConfirmed !== true)) {
    throw Error('El reporte está incompleto, alcanzó 2,000 filas o falta confirmar que está vacío');
  }
  const seen = new Set();
  const rows = block.rows.map(([stamp, lesson, coach, ...metrics]) => {
    const [,day,clock] = /^(.*) (\d{2}:\d{2})$/.exec(stamp) ?? [];
    if (!day || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw Error('Hora inválida');
    const date = iso(day);
    if (date < start || date > end || typeof lesson !== 'string' || !lesson.trim() ||
        typeof coach !== 'string' || metrics.length !== 4 ||
        metrics.some(value => !/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)))) {
      throw Error(`No se pudo validar la fila del ${date} a las ${clock}`);
    }
    const row = [date,clock,lesson.trim(),coach.trim(),...metrics.map(Number)];
    const serialized = JSON.stringify(row);
    if (seen.has(serialized)) throw Error(`Fila idéntica repetida en ${labels[branch]}: ${stamp}`);
    seen.add(serialized);
    return row;
  });
  return {branch,start,end,rows};
}

const paths = process.argv.slice(2);
const daily = paths[0] === '--diario';
if (daily) paths.shift();
if (!paths.length) throw Error('Indica al menos un archivo JSON de BoostApp');
const blocks = (await Promise.all(paths.map(async path => JSON.parse(await readFile(path,'utf8'))))).flat().map(decode);
async function save(path, marker, value) {
  const serialized = marker + JSON.stringify(value).replace(/</g,'\\u003c') + ';\n';
  const temp = path + '.' + randomUUID() + '.tmp';
  await writeFile(temp, serialized, {flag:'wx'});
  await rename(temp, path);
}

if (daily) {
  const path = fileURLToPath(new URL('../docs/cortes.js', import.meta.url));
  const marker = 'window.UOO_CORTES = ';
  const cuts = JSON.parse((await readFile(path,'utf8')).split(marker)[1].trim().replace(/;$/,''));
  const dates = new Set(blocks.map(block => block.start));
  for (const date of dates) {
    const pair = blocks.filter(block => block.start === date);
    if (pair.length !== 2 || new Set(pair.map(block => block.branch)).size !== 2 ||
        pair.some(block=>block.start !== block.end)) {
      throw Error('Cada fecha necesita un corte diario válido de ambas sucursales');
    }
    cuts[date] = Object.fromEntries(pair.map(block => [block.branch,block.rows]));
  }
  await save(path, marker, Object.fromEntries(Object.entries(cuts).sort()));
  console.log([...dates].sort());
  process.exit(0);
}
const stores = {satelite:{rows:[],through:null,since:null},balance:{rows:[],through:null,since:null}};
try {
  const snapshot = await readFile(destination,'utf8');
  if (!snapshot.startsWith(prefix)) throw Error('El historial existente tiene un formato inesperado');
  Object.assign(stores, JSON.parse(snapshot.slice(prefix.length).trim().replace(/;$/, '')).studios);
} catch(error) {
  if (error.code !== 'ENOENT') throw error;
}
for (const {branch,start,end,rows} of blocks) {
  const data = stores[branch];
  data.rows = [...data.rows.filter(row => row[0] < start || row[0] > end), ...rows]
    .sort((a,b) => a.join('\u0000').localeCompare(b.join('\u0000'),'es-MX'));
  if (!data.since || start < data.since) data.since = start;
  if (!data.through || end > data.through) data.through = end;
}
await save(destination, prefix, {studios:stores});
console.log(Object.fromEntries(Object.entries(stores).map(([studio,{rows,through}])=>[studio,{filas:rows.length,corte:through}])));
