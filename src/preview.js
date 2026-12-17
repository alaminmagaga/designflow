import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {safe} from './workflow.js';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
export function preview(ctx,port=4173) {
  const server=http.createServer((req,res)=>{
    try {
      const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '');
      if(!rel) {
        const options=fs.readdirSync(safe(ctx.root,'.designflow/directions'),{withFileTypes:true}).filter(x=>x.isDirectory()&&/^[\w-]+$/.test(x.name));
        res.setHeader('Content-Type','text/html; charset=utf-8');
        return res.end('<!doctype html><html lang="en"><meta charset="utf-8"><title>DesignFlow previews</title><h1>DesignFlow previews</h1><ul>'+options.map(x=>'<li><a href="/directions/'+x.name+'/index.html">'+x.name+'</a></li>').join('')+'<li><a href="/prototype/index.html">Selected prototype</a></li></ul></html>');
      }
      if(!/^(directions|prototype)\//.test(rel)||rel.split('/').some(x=>x.startsWith('.'))) throw new Error('Invalid path');
      const p=safe(ctx.root,'.designflow/'+rel);
      const type=types[path.extname(p).toLowerCase()];
      if(!type||!fs.statSync(p).isFile()) throw new Error('Invalid asset');
      res.setHeader('Content-Type',type);res.setHeader('X-Content-Type-Options','nosniff');res.end(fs.readFileSync(p));
    }catch{res.statusCode=404;res.end('Not found');}
  });
  return server.listen(port,'127.0.0.1');
}
