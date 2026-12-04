// Kleiner lokaler Webserver für die App (nur Node.js, keine Pakete): node tools/dev-server.js [Port]
// Öffnet die App wie auf GitHub Pages: http://localhost:8080/ und zusätzlich unter /auditplaner/ (passt zu manifest.json).
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),port=+process.argv[2]||+process.env.PORT||8080;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.woff2':'font/woff2','.map':'application/json','.md':'text/plain; charset=utf-8','.sql':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
  let p=decodeURIComponent((req.url||'/').split('?')[0]);
  if(p==='/auditplaner')p='/auditplaner/';
  if(p.startsWith('/auditplaner/'))p=p.slice('/auditplaner'.length);
  if(p.endsWith('/'))p+='index.html';
  const file=path.join(root,path.normalize(p));
  if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end('Verboten');}
  fs.readFile(file,(err,buf)=>{
    if(err){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Nicht gefunden: '+p);}
    res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(buf);
  });
}).listen(port,'127.0.0.1',()=>{console.log('Audit Planer lokal: http://localhost:'+port+'/  (beenden mit Ctrl+C)');});
