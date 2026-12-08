// Legt elke nacht de Cardmarket-trendprijs vast van de kaarten op de volglijst.
// De nieuwste file in volg/ is de geldende lijst; oudere files worden opgeruimd.
import fs from 'node:fs';
const files = fs.readdirSync('volg').filter(f => f.endsWith('.json')).sort();
let ids = [];
try { ids = JSON.parse(fs.readFileSync('volg/' + files.at(-1), 'utf8')); } catch (e) { console.log('volglijst onleesbaar', e.message); }
ids = [...new Set((Array.isArray(ids) ? ids : []).filter(x => typeof x === 'string' && /^((ja|zh-tw|ko):)?[\w.-]+$/.test(x)))].slice(0, 500);
for (const f of files.slice(0, -1)) fs.unlinkSync('volg/' + f);

const data = JSON.parse(fs.readFileSync('data/prijzen.json', 'utf8') || '{}');
let FX = null;
async function rate() { if (FX) return FX; try { FX = (await (await fetch('https://api.frankfurter.dev/v1/latest?from=USD&to=EUR')).json()).rates.EUR } catch (e) {} return FX ||= 0.92; }
const now = Date.now(), today = new Date().toISOString().slice(0, 10);
for (const id of ids) {
  try {
    const [lang, cid] = id.includes(':') ? id.split(':') : ['en', id];
    const r = await fetch(`https://api.tcgdex.net/v2/${lang}/cards/` + encodeURIComponent(cid));
    if (!r.ok) { console.log(id, 'HTTP', r.status); continue; }
    const pr = (await r.json()).pricing || {}, cm = pr.cardmarket || {};
    let p = cm.trend ?? cm.avg1 ?? cm.avg7 ?? cm.avg30 ?? cm.avg;
    if (p == null) { // geen Cardmarket: Amerikaanse marktprijs omrekenen
      const us = Object.values(pr.tcgplayer || {}).filter(v => v && typeof v === 'object').map(v => v.marketPrice ?? v.midPrice).filter(v => v != null);
      if (us.length) p = Math.min(...us) * await rate();
    }
    if (p == null) { console.log(id, 'geen prijs'); continue; }
    const h = data[id] ||= [];
    if (h.length && new Date(h.at(-1)[0]).toISOString().slice(0, 10) === today) h.pop();
    h.push([now, Math.round(p * 100) / 100]);
    console.log(id, p);
  } catch (e) { console.log(id, 'fout', e.message); }
  await new Promise(r => setTimeout(r, 300));
}
fs.writeFileSync('data/prijzen.json', JSON.stringify(data));
