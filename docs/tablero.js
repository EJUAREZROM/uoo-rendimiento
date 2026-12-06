(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = window.UOO_DATA?.studios;
  const fmt = new Intl.NumberFormat('es-MX');
  const dec = new Intl.NumberFormat('es-MX',{minimumFractionDigits:1,maximumFractionDigits:1});
  const percent = new Intl.NumberFormat('es-MX',{style:'percent',maximumFractionDigits:1});
  const short = new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',timeZone:'UTC'});
  const long = new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const dayNames = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const studios = {satelite:'UOO Satélite',balance:'UOO Balance'};
  const titleDate = iso => long.format(asDate(iso));
  const asDate = iso => new Date(iso+'T12:00:00Z');
  const toISO = date => date.toISOString().slice(0,10);
  const addDays = (iso, days) => {
    const date = asDate(iso);
    date.setUTCDate(date.getUTCDate()+days);
    return toISO(date);
  };
  const dayIndex = iso => (asDate(iso).getUTCDay()+6)%7;
  const week = iso => addDays(iso,-dayIndex(iso));
  const month = iso => iso.slice(0,7)+'-01';
  const monthLabel = iso => asDate(iso).toLocaleDateString('es-MX',{month:'short',year:'2-digit',timeZone:'UTC'});
  const monthEnd = iso => {
    const date = asDate(iso);
    date.setUTCMonth(date.getUTCMonth()+1,0);
    return toISO(date);
  };
  const escape = value => String(value).replace(/[&<>"']/g, character => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[character]);
  const group = (rows, key) => {
    const buckets = new Map();
    for (const row of rows) {
      const label = key(row);
      if (!buckets.has(label)) buckets.set(label,[]);
      buckets.get(label).push(row);
    }
    return buckets;
  };
  const stat = rows => {
    const classes = new Set();
    let attended=0, reserved=0, cancelled=0, missed=0;
    for (const [date,hour,lesson,,r,a,f,c] of rows) {
      classes.add(JSON.stringify([date,hour,lesson]));
      reserved+=r; attended+=a; missed+=f; cancelled+=c;
    }
    const n=classes.size;
    return {n,attended,reserved,missed,cancelled,average:n?attended/n:null,rate:reserved?attended/reserved:null};
  };
  const missing = '<p class="empty">Sin registros en este periodo.</p>';
  const state = {studio:'satelite',slot:null};
  if (!data?.satelite?.through || !data?.balance?.through) {
    $('error').hidden = false;
    $('error').textContent = 'El tablero necesita un corte de cada reporte de BoostApp.';
    return;
  }
  const cuts = window.UOO_CORTES || {};
  for (const [key, studio] of Object.entries(data)) {
    while (Object.hasOwn(cuts, addDays(studio.through,1))) {
      studio.through = addDays(studio.through,1);
    }
    const published = Object.entries(cuts)
      .filter(([day,pair])=>day>=studio.since&&day<=studio.through&&Array.isArray(pair[key]));
    const changed = new Set(published.map(([day])=>day));
    studio.rows = studio.rows.filter(row=>!changed.has(row[0]))
      .concat(published.flatMap(([,pair])=>pair[key]))
      .sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
  }

  function setOptions(control, choices, fallback) {
    const previous = control.value;
    control.replaceChildren(...choices.map(([value,label])=>new Option(label,value)));
    control.value = choices.some(([value])=>value===previous) ? previous : fallback;
  }
  function filters() {
    const source = data[state.studio];
    const units = $('period').value;
    $('anchor-label').hidden = units!=='week' && units!=='month';
    if (units==='week' || units==='month') {
      const bucket = units==='week'?week:month;
      const dates = [...new Set([bucket(source.through),...source.rows.map(row=>bucket(row[0]))])].sort().reverse();
      $('anchor-text').textContent = units==='week'?'Semana que inicia':'Mes';
      setOptions($('anchor'),dates.map(date=>[date,units==='week'?titleDate(date):monthLabel(date)]),dates[0]);
    }
    const coaches = [...new Set(source.rows.map(row=>row[3]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es-MX'));
    setOptions($('coach'),[['','Todos los coaches'],...coaches.map(coach=>[coach,coach])],'');
  }
  function getPeriod(source) {
    const unit=$('period').value;
    if (unit==='week' || unit==='month') {
      const start=$('anchor').value, nominalEnd=unit==='week'?addDays(start,6):monthEnd(start);
      return [start,nominalEnd>source.through?source.through:nominalEnd];
    }
    return [addDays(source.through,1-Number(unit)),source.through];
  }
  function cards(current, previous) {
    const change = previous && current.attended-previous.attended;
    const context = previous ? (change===0?'Igual al periodo anterior':`${change>0?'+':'−'}${fmt.format(Math.abs(change))} frente al periodo anterior`) : 'Visitas registradas';
    const fields = [
      ['Asistencias',fmt.format(current.attended),context],
      ['Reservaciones',fmt.format(current.reserved),`${fmt.format(current.cancelled)} cancelaciones registradas aparte`],
      ['Asistencias por clase',current.n?dec.format(current.average):'—',`${fmt.format(current.n)} clases impartidas`],
      ['Tasa de asistencia',current.rate!==null?percent.format(current.rate):'—',`${fmt.format(current.missed)} faltas registradas`],
    ];
    $('cards').innerHTML = fields.map(([label,value,foot]) =>
      `<article class="card"><span>${escape(label)}</span><strong>${escape(value)}</strong><small>${escape(foot)}</small></article>`).join('');
  }
  const cellKey = row => `${row[1].slice(0,2)}-${dayIndex(row[0])}`;
  const byClass = row => JSON.stringify(row.slice(0,3));

  function heatmap(rows) {
    const buckets=group(rows,cellKey);
    const hours=[...new Set(rows.map(row=>row[1].slice(0,2)))].sort();
    const metric=$('metric').value;
    const display=value=>value===null?'—':metric==='average'?dec.format(value):metric==='rate'?percent.format(value):fmt.format(value);
    const ranked=[...buckets].map(([key,items])=>[key,stat(items)]).filter(([,result])=>result[metric]!==null)
      .sort((a,b)=>b[1][metric]-a[1][metric]||b[1].n-a[1].n||a[0].localeCompare(b[0]));
    const max=ranked[0]?.[1][metric] || 1;
    const selected=buckets.has(state.slot)?state.slot:ranked[0]?.[0]??buckets.keys().next().value;
    state.slot=selected;
    const bestDay=[...group(rows,r=>dayIndex(r[0]))].map(([day,items])=>[day,stat(items)]).sort((a,b)=>b[1].average-a[1].average||b[1].n-a[1].n)[0];
    const bestHour=[...group(rows,r=>r[1].slice(0,2))].map(([hour,items])=>[hour,stat(items)]).sort((a,b)=>b[1].average-a[1].average||b[1].n-a[1].n)[0];
    $('insights').innerHTML=bestDay && bestHour
      ? `<span>Mayor promedio por día <b>${dayNames[bestDay[0]]} · ${dec.format(bestDay[1].average)}</b> (${bestDay[1].n} clases)</span><span>Mayor promedio por hora <b>${bestHour[0]}:00 · ${dec.format(bestHour[1].average)}</b> (${bestHour[1].n} clases)</span>` : '';
    $('heat').innerHTML=hours.length
      ? `<table class="heat" aria-label="Rendimiento por día de la semana y hora"><thead><tr><th scope="col">Hora</th>${dayNames.map(name=>`<th scope="col"><abbr title="${name}">${name.slice(0,3)}</abbr></th>`).join('')}</tr></thead><tbody>${hours.map(hour=>
        `<tr><th scope="row">${hour}:00</th>${dayNames.map((name,day)=>{
          const key=`${hour}-${day}`, items=buckets.get(key);
          if (!items) return '<td><span class="no-data" aria-label="Sin clases">–</span></td>';
          const value=stat(items)[metric], intensity=value===null?0:Math.round(Math.min(1,value/max)*87);
          return `<td><button type="button" data-slot="${key}" aria-pressed="${key===selected}" aria-label="${name} ${hour}:00, ${display(value)}" class="heat-cell ${intensity>53?'high':''}" style="--strength:${intensity}%">${display(value)}</button></td>`;
        }).join('')}</tr>`).join('')}</tbody></table>` : missing;
    function showSlot(key) {
      const items=buckets.get(key);
      if (!items) { $('slot').textContent=''; return; }
      const [hour,day]=key.split('-'), s=stat(items);
      const byLesson=[...group(items, row=>row[2])].map(([lesson,subset])=>[lesson,stat(subset)]).sort((a,b)=>b[1].attended-a[1].attended);
      $('slot').innerHTML=`<h3>${dayNames[Number(day)]}, ${hour}:00–${hour}:59</h3><p><strong>${fmt.format(s.n)}</strong> clases · <strong>${dec.format(s.average)}</strong> asistencias por clase</p><p><strong>${fmt.format(s.attended)}</strong> asistencias · <strong>${fmt.format(s.reserved)}</strong> reservas</p><ul>${byLesson.map(([lesson,m])=>`<li>${escape(lesson)} · ${fmt.format(m.n)} clases · ${fmt.format(m.attended)} asist.</li>`).join('')}</ul>`;
    }
    showSlot(selected);
    $('heat').querySelectorAll('button[data-slot]').forEach(button=>button.addEventListener('click',()=>{
      $('heat').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      state.slot=button.dataset.slot;
      showSlot(state.slot);
    }));
  }
  function trend(rows, cutoff) {
    const monthly=$('trend').value==='month';
    const periodStart=monthly?month(cutoff):week(cutoff);
    const keys=Array.from({length:8},(_,index)=>{
      const offset=index-7;
      if (!monthly) return addDays(periodStart,offset*7);
      const date=asDate(periodStart); date.setUTCMonth(date.getUTCMonth()+offset);
      return toISO(date);
    });
    const data=group(rows,row=>monthly?month(row[0]):week(row[0]));
    const results=keys.map(key=>[key,stat(data.get(key)||[])]);
    const max=Math.max(1,...results.map(([,m])=>Math.max(m.reserved,m.attended)));
    $('trend-chart').innerHTML=results.map(([key,m])=>{
      const label=monthly?monthLabel(key):short.format(asDate(key));
      const size=Math.max(m.reserved,m.attended), filled=m.attended/(size||1)*100;
      return `<div class="bar-line"><span>${escape(label)}</span><div title="${fmt.format(m.attended)} asistencias, ${fmt.format(m.reserved)} reservaciones"><div class="bar-track" style="width:${size/max*100}%"><i style="width:${filled}%"></i></div></div><output aria-label="Asistencias y reservaciones">${m.n?`${fmt.format(m.attended)} / ${fmt.format(m.reserved)}`:'—'}</output></div>`;
    }).join('');
  }
  function ranking(rows, coach) {
    const classes=coach?group(rows,byClass):group(rows,row=>row[3]);
    const results=[...classes].map(([key,items])=>[key,items[0],stat(items)])
      .sort(coach?(a,b)=>a[0].localeCompare(b[0]):(a,b)=>b[2].attended-a[2].attended||a[0].localeCompare(b[0],'es-MX'));
    $('ranking').innerHTML=results.length
      ? `<table><thead><tr><th scope="col">${coach?'Fecha y clase':'Coach'}</th><th scope="col">Clases</th><th scope="col">Asist.</th><th scope="col">Por clase</th><th scope="col">Reservas</th></tr></thead><tbody>${results.map(([key,r,s])=>`<tr><td>${coach?`${short.format(asDate(r[0]))} · ${escape(r[1])} · ${escape(r[2])}`:key?`<button data-coach="${escape(key)}">${escape(key)}</button>`:'Sin coach'}</td><td>${fmt.format(s.n)}</td><td>${fmt.format(s.attended)}</td><td>${dec.format(s.average)}</td><td>${fmt.format(s.reserved)}</td></tr>`).join('')}</tbody></table>` : missing;
    $('ranking').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
      $('coach').value=button.dataset.coach;
      render();
      $('coach').focus();
    }));
  }
  function render() {
    const source=data[state.studio];
    const coach=$('coach').value;
    const [start,end]=getPeriod(source);
    const active=source.rows.filter(row=>!coach||row[3]===coach);
    const rows=active.filter(row=>row[0]>=start&&row[0]<=end);
    const duration=Math.round((asDate(end)-asDate(start))/86400000)+1;
    const monthly=$('period').value==='month';
    const previousEnd=addDays(start,-1);
    const previousStart=monthly?month(previousEnd):addDays(start,-duration);
    const previousLimit=monthly&&end<monthEnd(start)
      ? [previousEnd,addDays(previousStart,duration-1)].sort()[0] : previousEnd;
    const coverage=source.rows[0]?.[0];
    const prev=coverage&&previousStart>=coverage
      ?stat(active.filter(row=>row[0]>=previousStart&&row[0]<=previousLimit)):null;
    document.body.dataset.studio=state.studio;
    $('cut').textContent=`Corte al ${titleDate(source.through)}`;
    $('scope').textContent=`${studios[state.studio]} · ${titleDate(start)} al ${titleDate(end)}`;
    cards(stat(rows),prev);
    heatmap(rows);
    trend(active.filter(row=>row[0]<=end),end);
    ranking(rows,coach);
  }
  $('studios').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
    state.studio=button.dataset.studio;
    state.slot=null;
    $('studios').querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    filters();
    render();
  }));
  ['period','anchor','coach','metric','trend'].forEach(id=>$(id).addEventListener('change',()=>{
    if (id==='period') filters();
    state.slot=null;
    render();
  }));
  $('print').addEventListener('click',()=>window.print());
  filters();
  render();
})();
