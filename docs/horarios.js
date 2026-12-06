(() => {
  'use strict';

  const dayNames=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const dayIndex = iso => (new Date(iso+'T12:00:00Z').getUTCDay()+6)%7;
  const fmt = new Intl.NumberFormat('es-MX');
  const avg = new Intl.NumberFormat('es-MX',{minimumFractionDigits:1,maximumFractionDigits:1});
  const options = [['avg','Asistencias por clase'],['a','Asistencias totales'],['r','Reservaciones totales'],['rate','Tasa de asistencia']];
  const escape = value => String(value).replace(/[&<>"']/g,character=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[character]);
  function stat(rows) {
    const n=new Set(rows.map(row=>[row.date,row.hour,row.name].join('|'))).size;
    const a=rows.reduce((total,row)=>total+row.attended,0);
    const r=rows.reduce((total,row)=>total+row.reserved,0);
    return {n,a,r,avg:n?a/n:null,rate:r?a/r:null};
  }

  function render(container, rows) {
    const metric=container.querySelector('select');
    const grid=container.querySelector('.hour-grid');
    const details=container.querySelector('.hour-details');
    const buckets=new Map();
    const hours=[...new Set(rows.map(row=>row.hour.slice(0,2)))].sort();
    for (const row of rows) {
      const key=row.hour.slice(0,2)+'-'+dayIndex(row.date);
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(row);
    }
    const counts=new Map([...buckets].map(([key,group])=>[key,stat(group)]));
    let selected;
    function select(key) {
      selected=key;
      const data=counts.get(key), [hour,day]=key.split('-');
      const names=[...new Set(buckets.get(key).map(row=>row.name))].sort((a,b)=>a.localeCompare(b,'es-MX'));
      details.innerHTML=`<strong>${dayNames[Number(day)]}, ${hour}:00–${hour}:59</strong><p>${fmt.format(data.n)} ${data.n===1?'clase':'clases'} · ${fmt.format(data.a)} asistencias · ${fmt.format(data.r)} reservas</p><p>${names.map(escape).join(', ')}</p>`;
      grid.querySelectorAll('[data-hour]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.hour===key)));
    }
    function draw() {
      const type=metric.value;
      const value = result => result[type]===null?'—':type==='avg'?avg.format(result.avg):type==='rate'?Math.round(result.rate*100)+'%':fmt.format(result[type]);
      const ranked=[...counts].sort((a,b)=>(b[1][type]??-1)-(a[1][type]??-1)||b[1].n-a[1].n);
      const max=ranked[0]?.[1][type]||1;
      grid.innerHTML=`<table class="hour-table" aria-label="Rendimiento por día de la semana y hora"><thead><tr><th scope="col">Hora</th>${dayNames.map(day=>`<th scope="col"><abbr title="${day}">${day.slice(0,3)}</abbr></th>`).join('')}</tr></thead><tbody>${hours.map(hour=>
        `<tr><th scope="row">${hour}:00</th>${dayNames.map((day,i)=>{
          const key=hour+'-'+i, result=counts.get(key);
          if (!result) return '<td><span aria-label="Sin clases">–</span></td>';
          const strength=Math.round(52*((result[type]??0)/max));
          return `<td><button type="button" data-hour="${key}" style="--level:${strength}%" aria-label="${day} ${hour}:00, ${value(result)}">${value(result)}</button></td>`;
        }).join('')}</tr>`).join('')}</tbody></table>`;
      if (ranked.length) select(selected||ranked[0][0]);
    }
    metric.addEventListener('change',draw);
    grid.addEventListener('click',event=>{
      const button=event.target.closest('button[data-hour]');
      if (button) select(button.dataset.hour);
    });
    draw();
  }

  window.uooHourMap = (container, rows) => {
    container.innerHTML=`<header class="hour-head"><div><h3>Rendimiento por día y hora</h3><p>Selecciona una celda para ver las clases de ese horario.</p></div><label>Medida<select>${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label></header><div class="hour-body"><div class="hour-grid"></div><div class="hour-details" aria-live="polite"></div></div>`;
    render(container,rows);
  };
})();
