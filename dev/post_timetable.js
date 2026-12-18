const fs = require('fs');
const body = fs.readFileSync('dev/timetable_test.json','utf8');
(async ()=>{
  try {
    const res = await fetch('http://localhost:8082/api/timetable', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    console.log('status', res.status);
    const txt = await res.text();
    console.log('body:', txt);
  } catch (e) { console.error('error', e); }
})();