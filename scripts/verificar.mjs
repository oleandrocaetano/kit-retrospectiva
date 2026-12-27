// Confere se o computador tem o que o kit precisa e diz o que falta, em português.
// Uso: npm run verificar
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ, versao } from './comum.mjs';

let problemas = 0;
const ok = m => console.log('  OK      ' + m);
const ruim = (m, dica) => { problemas++; console.log('  FALTA   ' + m + (dica ? '\n          ' + dica : '')); };
const atencao = m => console.log('  ATENÇÃO ' + m);

console.log('\nConferindo o computador para o kit da retrospectiva:\n');
const [maior] = process.versions.node.split('.').map(Number);
if (maior >= 22) ok(`Node.js ${process.versions.node}`);
else ruim(`Node.js ${process.versions.node} é antigo`, 'Instale o Node.js 22 ou mais novo (veja o README).');

const ffv = versao('ffmpeg');
if (ffv) ok(ffv.replace(/ Copyright.*/, ''));
else ruim('ffmpeg não encontrado', 'Instale o ffmpeg e confira se ele está no PATH (veja o README).');
if (versao('ffprobe')) ok('ffprobe');
else ruim('ffprobe não encontrado', 'Ele vem junto com o ffmpeg.');

const hf = path.join(RAIZ, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const gs = path.join(RAIZ, 'node_modules', 'gsap', 'dist', 'gsap.min.js');
if (fs.existsSync(hf) && fs.existsSync(gs)) {
  const v = JSON.parse(fs.readFileSync(path.join(RAIZ, 'node_modules', 'hyperframes', 'package.json'), 'utf8')).version;
  ok(`bibliotecas do kit instaladas (hyperframes ${v}, gsap)`);
  const r = spawnSync(process.execPath, [hf, 'browser', 'path'], { encoding: 'utf8', env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' } });
  const caminho = ((r.stdout || '').trim().split('\n').pop() || '').trim();
  if (r.status === 0 && caminho && fs.existsSync(caminho)) ok('navegador de render (Chrome Headless Shell)');
  else atencao('o navegador de render ainda não foi baixado. Rode: npm run navegador (baixa cerca de 150 MB uma vez só).');
} else {
  ruim('bibliotecas do kit não instaladas', 'Na pasta do kit, rode: npm install');
}

const memLivre = os.freemem() / 2 ** 30, memTotal = os.totalmem() / 2 ** 30;
if (memTotal >= 7.5) ok(`memória: ${memTotal.toFixed(0)} GB no total, ${memLivre.toFixed(1)} GB livres agora`);
else atencao(`memória: só ${memTotal.toFixed(0)} GB. O render vai ser lento; feche outros programas.`);
try {
  const s = fs.statfsSync(RAIZ);
  const livre = (s.bavail * s.bsize) / 2 ** 30;
  if (livre >= 3) ok(`disco: ${livre.toFixed(1)} GB livres`);
  else if (livre >= 1.05) atencao(`disco: só ${livre.toFixed(1)} GB livres. O render recusa trabalhar com menos de 1 GB; deixe 3 GB livres para ter folga.`);
  else ruim(`disco: só ${livre.toFixed(1)} GB livres`, 'O render precisa de mais de 1 GB livre na pasta do kit. Libere espaço.');
} catch { atencao('não consegui medir o espaço livre no disco'); }

const mat = path.join(RAIZ, 'material');
if (fs.existsSync(mat)) {
  const n = fs.readdirSync(mat).filter(p => /^\d{2}/.test(p)).reduce((s, p) => {
    const d = path.join(mat, p);
    return s + (fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter(f => f !== 'LEIA.txt').length : 0);
  }, 0);
  if (n) ok(`material: ${n} arquivo(s) nas pastas dos meses`);
  else atencao('as pastas de material ainda estão vazias. Ponha suas fotos e vídeos em material/01-janeiro ... 12-dezembro.');
}
const mus = path.join(RAIZ, 'musica');
const musicas = fs.existsSync(mus) ? fs.readdirSync(mus).filter(f => f !== 'LEIA.txt') : [];
if (musicas.length) ok(`música: ${musicas.join(', ')}`);
else atencao('ainda não há música na pasta musica/.');

console.log(problemas ? `\n${problemas} coisa(s) para resolver antes de começar.\n` : '\nTudo certo para começar.\n');
process.exit(problemas ? 1 : 0);
