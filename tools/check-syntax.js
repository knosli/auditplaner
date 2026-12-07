// Syntax aller App-Scripts prüfen (nur Node.js): node tools/check-syntax.js
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..');
const files=['js/merge.js',...fs.readdirSync(path.join(root,'js/app')).filter(f=>f.endsWith('.js')).sort().map(f=>'js/app/'+f)];
let bad=0;
for(const f of files){try{execFileSync(process.execPath,['--check',path.join(root,f)],{stdio:'pipe'});}catch(e){bad++;console.error('✗ '+f+'\n'+e.stderr);}}
console.log(bad?`✗ ${bad} Datei(en) mit Syntaxfehler`:`Syntax OK (${files.length} Dateien)`);process.exit(bad?1:0);
