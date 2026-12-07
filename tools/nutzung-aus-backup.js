// Zieht aus einem Notfall-Backup (Admin → «Notfall-Backup herunterladen») NUR die anonyme Nutzungsstatistik heraus
// (deptMeta._usage: Klick-Zähler und Arbeitsschritte pro Gerät, ohne Namen). Alle anderen Daten bleiben weg.
// Aufruf: node tools/nutzung-aus-backup.js PFAD\anliker_backup_….json   → schreibt nutzung-auswertung.json (nicht ins Git)
const fs=require('fs'),path=require('path');
const src=process.argv[2];
if(!src){console.error('Aufruf: node tools/nutzung-aus-backup.js PFAD_ZUM_BACKUP.json');process.exit(1);}
const b=JSON.parse(fs.readFileSync(src,'utf8'));
const dm=b.deptMeta&&(b.deptMeta.deptMeta||b.deptMeta);
const u=dm&&dm._usage;
if(!u){console.error('Keine Nutzungsstatistik (deptMeta._usage) im Backup gefunden.');process.exit(1);}
const out=path.resolve(__dirname,'..','nutzung-auswertung.json');
fs.writeFileSync(out,JSON.stringify({quelle:path.basename(src),gesichert:b.savedAt||null,usage:u},null,1));
const dev=Object.keys(u.dev||{});
console.log(`OK: ${out}\nGeräte: ${dev.length}, Einträge: ${dev.reduce((a,d)=>a+Object.keys(u.dev[d]||{}).length,0)}`);
