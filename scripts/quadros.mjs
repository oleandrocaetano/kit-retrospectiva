// Tira alguns quadros do vídeo montado, sem renderizar tudo, para conferir antes do render.
// Grava trabalho/quadros/ com uma imagem por momento e uma folha com todos (contact-sheet.jpg).
// Uso: npm run quadros                  (um quadro na abertura, um por mês, o fecho e a chamada)
//      npm run quadros -- --em 3,12.5   (só nesses segundos)
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, TRABALHO, VIDEO, falha, pasta, rodar } from './comum.mjs';

const resumoArq = path.join(TRABALHO, 'resumo.json');
if (!fs.existsSync(path.join(VIDEO, 'index.html')) || !fs.existsSync(resumoArq)) falha('Rode antes: npm run montar');
const R = JSON.parse(fs.readFileSync(resumoArq, 'utf8'));
let tempos;
const i = process.argv.indexOf('--em');
if (i > 0) tempos = process.argv[i + 1].split(',').map(Number).filter(x => x >= 0);
else {
  tempos = [R.capa_segundo];
  for (const m of R.meses) tempos.push(Math.round((m.ini + (m.fim - m.ini) * 0.55) * 100) / 100);
  tempos.push(R.revelacao + 0.9, R.duracao - 0.8);
}
const hf = path.join(RAIZ, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
if (!fs.existsSync(hf)) falha('Não achei o HyperFrames. Rode npm install na pasta do kit.');
const dir = path.join(TRABALHO, 'quadros');
fs.rmSync(dir, { recursive: true, force: true });
pasta(dir);
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' };
delete env.GEMINI_API_KEY;
console.log(`Tirando ${tempos.length} quadros: ${tempos.join(', ')} s...`);
rodar(process.execPath, [hf, 'snapshot', VIDEO, '--at', tempos.join(','), '--no-end', '--timeout', '60000', '--describe', 'false', '-o', dir], { env });
const folha = fs.readdirSync(dir).find(f => /contact/i.test(f));
console.log(`Quadros em trabalho/quadros/${folha ? ' (folha: trabalho/quadros/' + folha + ')' : ''}.`);
