// Offline build tool. The website ships just the H.264 loop and a still frame.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
const dir=new URL('.',import.meta.url);
const routes={
  '/three.module.js':import.meta.resolve('three'),
  '/three.core.js':new URL('three.core.js',import.meta.resolve('three')),
  '/garden.js':new URL('garden.mjs',dir),
  '/scene.js':new URL('scene.mjs',dir),
};
const server=createServer(async(req,res)=>{
  if(req.url==='/') {
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><script type="module" src="/scene.js"></script>');
  } else if (Object.hasOwn(routes,req.url)) {
    res.setHeader('Content-Type','text/javascript');
    res.end(await readFile(new URL(routes[req.url])));
  } else {res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  page.on('console',m=>console.log(m.text().slice(0,500)));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>window.frame);
  async function capture(time,format='jpeg') {
    const data=await page.evaluate(([seconds,ext])=>window.frame(seconds).toDataURL('image/'+ext,ext==='webp'?.83:.965).split(',')[1],[time,format]);
    return Buffer.from(data,'base64');
  }
  const samples=process.argv.slice(2);
  if (samples.length) {
    for (const time of samples) await writeFile('/tmp/sukhan-'+Number(time)+'.jpg',await capture(Number(time)));
  } else {
    const out=name=>fileURLToPath(new URL('../../public/assets/'+name,dir));
    await writeFile(out('love-letter.webp'),await capture(0,'webp'));
    const fps=24;
    const proc=spawn(ffmpeg.path,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','-',
      '-an','-vf','scale=1600:750:flags=lanczos','-pix_fmt','yuv420p','-vcodec','libx264',
      '-threads','4','-preset','slow','-crf','23','-g','144','-movflags','+faststart',out('love-letter.mp4')],{stdio:['pipe','inherit','inherit']});
    const finished=once(proc,'exit');
    for(let i=0;i<36*fps;i++) {
      if(!proc.stdin.write(await capture(i/fps))) await once(proc.stdin,'drain');
      if(!(i%fps)) console.log('Rendered second '+i/fps);
    }
    proc.stdin.end();
    if((await finished)[0]!==0) throw Error('Failed to encode the film.');
  }
} finally {
  await browser.close();
  server.close();
}
