// Prepara cada foto e cada vídeo escolhido na configuração no formato do vídeo (1080 x 1920, 30 quadros por segundo):
// - foto ou vídeo em pé: preenche a tela, cortando as sobras (ajuste com "posicao");
// - foto ou vídeo deitado ou quadrado: aparece inteiro, sobre um fundo desfocado dele mesmo;
// - vídeo: só o trecho que entra no plano, sem o som.
// Também faz os quadrinhos do mural da abertura e do fecho. Tudo vai para video/midia/.
// Uso: npm run preparar
import fs from 'node:fs';
import path from 'node:path';
import { TRABALHO, VIDEO, QPS, aviso, falha, filtroOrientacao, grade, lerConfig, lerExif, noKit, pasta, relativo, rodar, sondar, tipoDoArquivo, todosOsPlanos } from './comum.mjs';

const cfg = lerConfig();
const G = grade(cfg);
const P = todosOsPlanos(cfg, G);
const MIDIA = pasta(path.join(VIDEO, 'midia'));
pasta(path.join(MIDIA, 'mural'));
const arqPreparo = path.join(TRABALHO, 'preparo.json');
const antigo = fs.existsSync(arqPreparo) ? JSON.parse(fs.readFileSync(arqPreparo, 'utf8')) : { planos: {} };
const ff = args => rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args]);
const f3 = x => Math.round(x * 1000) / 1000;

// filtros de enquadramento (a entrada já está em pé)
function filtros(w, h, p) {
  const r = h / w;
  const modo = p.enquadrar || (r >= 1.25 ? 'cobrir' : 'inteira');
  const [px, py] = p.posicao || [0.5, 0.4];
  const cobre = `scale=${r > 16 / 9 ? 1080 : -2}:${r > 16 / 9 ? -2 : 1920}:flags=lanczos,crop=1080:1920:(iw-1080)*${px}:(ih-1920)*${py}`;
  if (modo === 'cobrir') return { modo, filtro: `${cobre},setsar=1` };
  const fw = Math.min(1080, Math.round(1500 / r)), fh = Math.round(fw * r);
  const y = Math.max(120, Math.round(780 - fh / 2));
  const fundo = `${cobre},gblur=sigma=40,colorchannelmixer=rr=0.42:gg=0.42:bb=0.42`;
  const frente = `scale=${fw}:${fh}:flags=lanczos,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*clip(min(Y/40,(H-1-Y)/120),0,1)'`;
  return { modo, filtro: `split[a][b];[b]${fundo}[fundo];[a]${frente}[frente];[fundo][frente]overlay=(W-w)/2:${y},setsar=1` };
}

const novo = { planos: {}, mural: [] };
let feitos = 0, reaproveitados = 0;
const meses = P.filter(p => p.arquivo !== undefined || (p.tipo !== 'fecho' && p.tipo !== 'chamada'));
for (const p of meses) {
  if (!p.arquivo) falha(`O plano ${p.id} (mês ${p.bloco + 1} da configuração) não tem "arquivo".`);
  const src = noKit(p.arquivo);
  if (!fs.existsSync(src)) falha(`Não achei ${p.arquivo} (plano ${p.id}).`);
  const tipo = tipoDoArquivo(src);
  if (tipo !== 'foto' && tipo !== 'video') falha(`${p.arquivo} não é foto nem vídeo.`);
  const janela = f3(p.w1 - p.w0);
  const carimbo = JSON.stringify({ a: p.arquivo, t: fs.statSync(src).mtimeMs, e: p.enquadrar || null, po: p.posicao || null, i: p.inicio ?? null, j: tipo === 'video' ? janela : 0, c: f3(p.t0 - p.w0), d: f3(p.t1 - p.w0) });
  const base = path.join(MIDIA, p.id);
  const reg = { id: p.id, tipo, arquivo: p.arquivo, carimbo };
  if (tipo === 'foto') {
    reg.src = `midia/${p.id}.jpg`; reg.ini = reg.src; reg.fim = reg.src;
  } else {
    reg.src = `midia/${p.id}.mp4`; reg.ini = `midia/${p.id}-ini.jpg`; reg.fim = `midia/${p.id}-fim.jpg`;
  }
  const velho = antigo.planos[p.id];
  if (velho && velho.carimbo === carimbo && fs.existsSync(path.join(VIDEO, reg.src)) && fs.existsSync(path.join(VIDEO, reg.fim))) {
    novo.planos[p.id] = { ...velho, ...reg, modo: velho.modo, inicio: velho.inicio };
    reaproveitados++;
    continue;
  }
  const s = sondar(src);
  if (tipo === 'foto') {
    const ex = /\.jpe?g$/i.test(src) ? lerExif(src) : { orientacao: 1 };
    const giro = filtroOrientacao(ex.orientacao);
    const [w, h] = ex.orientacao >= 5 ? [s.altura, s.largura] : [s.largura, s.altura];
    const { modo, filtro } = filtros(w, h, p);
    ff(['-noautorotate', '-i', src, '-filter_complex', (giro ? giro + ',' : '') + filtro, '-frames:v', '1', '-q:v', '2', base + '.jpg']);
    reg.modo = modo;
  } else {
    const precisa = janela + 0.6;
    let inicio = p.inicio;
    if (inicio === undefined || inicio === null) inicio = s.duracao > precisa + 1 ? Math.min(s.duracao * 0.2, s.duracao - precisa) : 0;
    inicio = Math.max(0, Math.min(Number(inicio) || 0, Math.max(0, s.duracao - 0.2)));
    if (s.duracao - inicio < janela) aviso(`${p.arquivo}: o trecho a partir de ${inicio.toFixed(1)} s tem menos que os ${janela.toFixed(1)} s do plano; o último quadro fica parado no fim.`);
    const { modo, filtro } = filtros(s.largura, s.altura, p);
    ff(['-ss', String(inicio), '-i', src, '-t', String(precisa), '-an', '-filter_complex', `${filtro},fps=${QPS},tpad=stop_mode=clone:stop_duration=${precisa}`, '-t', String(precisa), '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '15', base + '.mp4']);
    ff(['-ss', String(f3(p.t0 - p.w0)), '-i', base + '.mp4', '-frames:v', '1', '-q:v', '2', base + '-ini.jpg']);
    ff(['-ss', String(Math.max(0, f3(p.t1 - p.w0 - 1 / QPS))), '-i', base + '.mp4', '-frames:v', '1', '-q:v', '2', base + '-fim.jpg']);
    reg.modo = modo; reg.inicio = f3(inicio);
  }
  novo.planos[p.id] = reg;
  feitos++;
  process.stdout.write(`  ${p.id} ${p.arquivo} (${reg.modo})\n`);
}

// mural: 23 quadrinhos com as imagens do ano (o do meio é o primeiro plano de janeiro na abertura e o último no fecho)
const imgs = meses.map(p => novo.planos[p.id]).map(r => path.join(VIDEO, r.tipo === 'foto' ? r.src : r.ini));
const ordem = [];
for (let k = 0; k < 23; k++) ordem.push(imgs[(k * 7 + 3) % imgs.length]);
ordem.forEach((img, k) => {
  const destino = path.join(MIDIA, 'mural', String(k + 1).padStart(2, '0') + '.jpg');
  ff(['-i', img, '-vf', 'scale=360:640:flags=lanczos', '-q:v', '3', destino]);
  novo.mural.push(`midia/mural/${path.basename(destino)}`);
});
novo.centroAbre = novo.planos[meses[0].id].ini;
novo.centroFecho = novo.planos[meses[meses.length - 1].id].fim;
pasta(TRABALHO);
fs.writeFileSync(arqPreparo, JSON.stringify(novo, null, 2));
console.log(`Preparo pronto: ${feitos} arquivo(s) feitos agora, ${reaproveitados} reaproveitado(s). Mídia em ${relativo(MIDIA)}.`);
