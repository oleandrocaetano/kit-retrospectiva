// Renderiza o vídeo em partes (gasta menos memória), junta as partes, põe a trilha e tira a capa.
// Entrega em saida/: retrospectiva-ANO.mp4 e capa-ANO.jpg (nunca sobrescreve: acrescenta -2, -3...).
// Uso: npm run renderizar
//      npm run renderizar -- --rascunho     (qualidade de rascunho, mais rápido, para conferir)
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RAIZ, SAIDA, TRABALHO, VIDEO, QPS, aviso, falha, lerConfig, pasta, relativo, rodar } from './comum.mjs';

const cfg = lerConfig();
const R = cfg.render || {};
const idx = path.join(VIDEO, 'index.html');
const trilha = path.join(TRABALHO, 'trilha.wav');
const resumoArq = path.join(TRABALHO, 'resumo.json');
if (!fs.existsSync(idx) || !fs.existsSync(trilha) || !fs.existsSync(resumoArq)) falha('Rode antes: npm run montar');
const hf = path.join(RAIZ, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
if (!fs.existsSync(hf)) falha('Não achei o HyperFrames. Rode npm install na pasta do kit.');
const resumo = JSON.parse(fs.readFileSync(resumoArq, 'utf8'));
const html = fs.readFileSync(idx, 'utf8');
const mDur = /data-composition-id="main"[^>]*data-duration="([\d.]+)"/.exec(html);
if (!mDur) falha('A página do vídeo não tem a duração. Rode npm run montar de novo.');
const DUR = Number(mDur[1]);
const QUAL = process.argv.includes('--rascunho') ? 'draft' : (R.qualidade || 'standard');
const POR = Math.max(4, Number(R.segundos_por_parte) || 15);
const PROC = String(R.processos || 1);

// ---------- divide a página em trechos ----------
const num = x => (Math.round(x * 10000) / 10000).toString();
function trecho(A, B) {
  const D = B - A;
  let tirados = 0;
  let h = html.replace(/<[a-zA-Z][^<>]*\bdata-start="[^"]*"[^<>]*>/g, tag => {
    const S = Number(/\bdata-start="([^"]*)"/.exec(tag)[1]);
    const L = Number((/\bdata-duration="([^"]*)"/.exec(tag) || [0, 0])[1]);
    const ini = Math.max(S, A), fim = Math.min(S + L, B);
    let novoS, novoL;
    if (fim <= ini + 1e-6) {
      novoS = D + 5; novoL = 0.5;
      if (/^<(video|audio)\b/.test(tag)) tag = tag.replace(/\bdata-start="/, 'data-fora="1" data-start="');
    } else {
      novoS = ini - A; novoL = fim - ini;
      if (S < A && /^<(video|audio)\b/.test(tag)) {
        const ms = /\bdata-media-start="([^"]*)"/.exec(tag);
        const valor = num((ms ? Number(ms[1]) : 0) + (A - S));
        tag = ms ? tag.replace(ms[0], `data-media-start="${valor}"`) : tag.replace(/\bdata-start="/, `data-media-start="${valor}" data-start="`);
      }
    }
    return tag.replace(/\bdata-start="[^"]*"/, `data-start="${num(novoS)}"`).replace(/\bdata-duration="[^"]*"/, `data-duration="${num(novoL)}"`);
  });
  // vídeo sem nenhum quadro no trecho sai da página (o HyperFrames recusa)
  h = h.replace(/<(video|audio)\b[^<>]*data-fora="1"[^<>]*>[\s\S]*?<\/\1>/g, () => { tirados++; return ''; });
  const velho = "window.__timelines['main']=tl;";
  if (h.split(velho).length !== 2) falha('Não achei o registro da timeline na página.');
  h = h.replace(velho, `const tlParte=gsap.timeline({paused:true});tlParte.add(tl.tweenFromTo(${num(A)},${num(B)},{ease:'none',immediateRender:false}),0);window.__timelines['main']=tlParte;`);
  return h;
}

// cortes em múltiplos de 0,1 s (3 quadros), o último no fim exato do vídeo
const total = Math.round(DUR * QPS);
const nPartes = Math.max(1, Math.ceil(DUR / POR));
const limites = [0];
for (let k = 1; k < nPartes; k++) limites.push(Math.round((DUR * k) / nPartes * 10) / 10);
limites.push(total / QPS);

const PARTES = pasta(path.join(TRABALHO, 'partes'));
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' };
delete env.GEMINI_API_KEY;
// cada parte leva a assinatura do seu trecho: se nada mudou, ela é reaproveitada
const planoPartes = [];
for (let k = 0; k < nPartes; k++) {
  const A = limites[k], B = limites[k + 1];
  const nome = `parte-${String(k + 1).padStart(2, '0')}`;
  const h = trecho(A, B);
  const assinatura = crypto.createHash('sha1').update(h + QUAL).digest('hex').slice(0, 12);
  planoPartes.push({ A, B, nome, h, mp4: path.join(PARTES, `${nome}-${assinatura}.mp4`) });
}
// partes de versões anteriores só ocupam espaço: saem antes de começar
const atuais = new Set(planoPartes.map(p => path.basename(p.mp4)));
for (const velho of fs.readdirSync(PARTES).filter(f => f.endsWith('.mp4') && !atuais.has(f))) fs.rmSync(path.join(PARTES, velho), { force: true });

// o HyperFrames se recusa a renderizar com menos de 1 GB livre, na pasta do kit e na pasta temporária
const gbLivres = d => { try { const s = fs.statfsSync(d); return (s.bavail * s.bsize) / 2 ** 30; } catch { return null; } };
const faltam = planoPartes.filter(p => !fs.existsSync(p.mp4)).reduce((s, p) => s + (p.B - p.A), 0);
// cada parte nova ocupa cerca de 4,5 MB por segundo; a última ainda precisa achar 1 GB livre, e o vídeo final ocupa outro tanto
const precisa = Math.max(1.05 + faltam * 0.0045, (faltam + DUR) * 0.0045 + 0.15);
const livre = gbLivres(RAIZ);
if (faltam > 0 && livre !== null && livre < precisa) falha(`só ${livre.toFixed(2)} GB livres no disco do kit; este render precisa de cerca de ${precisa.toFixed(1)} GB. Libere ${(precisa - livre + 0.1).toFixed(1)} GB e rode de novo (o que já foi feito é reaproveitado).`);
const livreTmp = gbLivres(os.tmpdir());
if (faltam > 0 && livreTmp !== null && livreTmp < 1.1) falha(`só ${livreTmp.toFixed(2)} GB livres no disco da pasta temporária (${os.tmpdir()}). O render precisa de mais de 1 GB livre ali. Libere espaço e rode de novo.`);
if (livre !== null && livre < 2) aviso(`só ${livre.toFixed(1)} GB livres no disco; dá para renderizar, mas fica no limite.`);
console.log(`Renderizando ${DUR.toFixed(2)} s em ${nPartes} parte(s), qualidade ${QUAL}, ${PROC} processo(s). Memória livre: ${(os.freemem() / 2 ** 30).toFixed(1)} GB.`);
const t0 = Date.now();
const lista = [];
for (const { A, B, nome, h, mp4 } of planoPartes) {
  lista.push(mp4);
  if (fs.existsSync(mp4)) { console.log(`  ${nome}: já renderizada (${A.toFixed(1)}-${B.toFixed(1)} s)`); continue; }
  const pagina = path.join(VIDEO, `${nome}.html`);
  fs.writeFileSync(pagina, h);
  const args = [hf, 'render', VIDEO, '-c', `${nome}.html`, '--workers', PROC, '--quality', QUAL, '--output', mp4];
  if (PROC === '1') args.push('--low-memory-mode');
  const tp = Date.now();
  process.stdout.write(`  ${nome}: ${A.toFixed(1)}-${B.toFixed(1)} s... `);
  let r = rodar(process.execPath, args, { env, tolerante: true });
  if (!fs.existsSync(mp4)) { process.stdout.write('falhou, tentando de novo... '); r = rodar(process.execPath, args, { env, tolerante: true }); }
  fs.rmSync(pagina, { force: true });
  if (!fs.existsSync(mp4)) falha(`a parte ${nome} não renderizou.\n${((r.stdout || '') + (r.stderr || '')).split('\n').slice(-20).join('\n')}`);
  console.log(`${((Date.now() - tp) / 1000).toFixed(0)} s`);
}

// junta as partes, põe a trilha e confere os quadros
pasta(SAIDA);
const ano = String(cfg.ano || '');
// o vídeo e a capa recebem o mesmo final (-2, -3...), sem sobrescrever entregas anteriores
let fim = '', n = 2;
while (fs.existsSync(path.join(SAIDA, `retrospectiva-${ano}${fim}.mp4`)) || fs.existsSync(path.join(SAIDA, `capa-${ano}${fim}.jpg`))) fim = `-${n++}`;
const saida = path.join(SAIDA, `retrospectiva-${ano}${fim}.mp4`);
const txt = path.join(PARTES, 'lista.txt');
fs.writeFileSync(txt, lista.map(f => `file '${f.split(path.sep).join('/')}'`).join('\n'));
rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', txt, '-i', trilha, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', saida]);
const qd = Number(rodar('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', saida]).trim());
if (Math.abs(qd - total) > 2) aviso(`o vídeo tem ${qd} quadros e deveria ter ${total}.`);

// capa: o quadro do título (ou o segundo pedido em capa.segundo)
const seg = Math.min(DUR - 0.1, Number(resumo.capa_segundo) || 3);
const capa = path.join(SAIDA, `capa-${ano}${fim}.jpg`);
rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-ss', String(seg), '-i', saida, '-frames:v', '1', '-q:v', '2', capa]);
const mb = fs.statSync(saida).size / 2 ** 20;
console.log(`\nPronto em ${((Date.now() - t0) / 60000).toFixed(1)} min: ${relativo(saida)} (${DUR.toFixed(1)} s, ${qd} quadros, ${mb.toFixed(0)} MB) e ${relativo(capa)} (quadro de ${seg.toFixed(1)} s).`);
