(() => {
  'use strict';

  const balanceNames = new Set(['barre', 'barrepromo', 'fitbarre', 'yoga', 'yogapromo', 'mat', 'sculpt', 'flexmove', 'bestrong']);
  const cycleNames = new Set(['cycling', 'liftride', 'funcional', 'funcionalprincipiantes', 'riseride', 'prideride',
    'doubleride', 'mindfulnutrition', 'power90', 'hybridtrain']);
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'');
  const words = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
  const disciplineAliases = ['funcional principiantes', 'mindful nutrition', 'hybrid train', 'double ride',
    'barre promo', 'yoga promo', 'fit barre', 'flex move', 'be strong', 'lift ride', 'rise ride', 'pride ride',
    'power 90', 'cycling', 'funcional', 'barre', 'yoga', 'mat', 'sculpt'];
  function discipline(name) {
    const exact = normalize(name);
    if (balanceNames.has(exact) || cycleNames.has(exact)) return exact;
    const label = ' '+words(name)+' ';
    const match = disciplineAliases.find(alias => label.startsWith(' '+alias+' ')) ||
      disciplineAliases.find(alias => label.includes(' '+alias+' '));
    return match ? normalize(match) : exact;
  }
  const formatDate = date => date.toISOString().slice(0,10);
  function move(day, offset) {
    const date = new Date(day+'T12:00:00Z');
    date.setUTCDate(date.getUTCDate()+offset);
    return formatDate(date);
  }
  const monday = date => move(date,-(new Date(date+'T12:00:00Z').getUTCDay()+6)%7);
  const history = window.UOO_HISTORICO || [];
  const copy = window.UOO_DATA.studios;
  const cuts = window.UOO_CORTES || {};
  const cutoff = history.at(-1)[0];
  let through = copy.satelite.through < copy.balance.through ? copy.satelite.through : copy.balance.through;
  const available = day => Array.isArray(cuts[day]?.satelite) && Array.isArray(cuts[day]?.balance);
  while (available(move(through,1))) through = move(through,1);

  const sessions = new Map();
  for (const branch of ['satelite','balance']) {
    const updates = Object.entries(cuts).filter(([day])=>day>cutoff&&day<=through&&available(day));
    const replaced = new Set(updates.map(([day])=>day));
    const rows = copy[branch].rows.filter(row=>row[0]>cutoff&&row[0]<=through&&!replaced.has(row[0]))
      .concat(updates.flatMap(([,pair])=>pair[branch]));
    for (const row of rows) {
      const [date,hour,name,coach,reserved,attended,missed,cancelled] = row;
      const kind = discipline(name);
      const key = JSON.stringify([date,hour,normalize(name)]);
      if (!sessions.has(key)) sessions.set(key,{date,hour,name,kind,satelite:new Map(),balance:new Map()});
      const report = sessions.get(key)[branch];
      const counts = JSON.stringify([reserved,attended,missed,cancelled]);
      if (!report.has(counts)) report.set(counts,{coach,reserved,attended});
    }
  }

  const rows = history.map(([date,hour,studio,name,coach,reserved,attended]) =>
    ({date,hour,week:monday(date),studio:studio==='B'?'Balance':'Cycling',name,coach,reserved,attended}));
  for (const {date,hour,name,kind,satelite,balance} of sessions.values()) {
    const satRows = [...satelite.values()], balRows = [...balance.values()];
    const hybridBalance = kind==='hybridtrain' && (balRows.length||satRows.some(row=>/ - Balance$/i.test(row.coach)));
    const studio = balanceNames.has(kind)||hybridBalance?'Balance':cycleNames.has(kind)?'Cycling':null;
    if (!studio) continue;
    const reports = studio==='Balance'?[...satRows,...balRows]:satRows;
    if (!reports.length) continue;
    const coach = (studio==='Balance'?balRows[0]?.coach:null)||reports[0].coach;
    const reserved = reports.reduce((total,row)=>total+row.reserved,0);
    const attended = reports.reduce((total,row)=>total+row.attended,0);
    rows.push({date,hour,week:monday(date),studio,name,coach,reserved,attended});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.hour.localeCompare(b.hour));
  window.UOO_REPORT={rows,through};
})();
