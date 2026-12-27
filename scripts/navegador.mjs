// Baixa (uma vez só) o navegador sem janela que o HyperFrames usa para desenhar os quadros do vídeo,
// ou só confirma onde ele está, se já foi baixado. A telemetria do HyperFrames fica desligada.
// Uso: npm run navegador
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ, falha } from './comum.mjs';

const hf = path.join(RAIZ, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
if (!fs.existsSync(hf)) falha('Não achei o HyperFrames. Rode antes, na pasta do kit: npm install');
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' };
const r = spawnSync(process.execPath, [hf, 'browser', 'ensure'], { stdio: 'inherit', env });
process.exit(r.status ?? 1);
