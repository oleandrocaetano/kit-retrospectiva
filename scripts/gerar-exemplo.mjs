// Cria um material de exemplo para testar o kit sem usar fotos de ninguém: imagens de cor chapada,
// vídeos de padrão de teste e uma música sintetizada (104 batidas por minuto, com uma parte mais forte).
// Tudo vai para a pasta exemplo/. Depois: npm run ler -- --config exemplo/retrospectiva.json (e os outros passos).
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, MESES, falha, pasta, rodar } from './comum.mjs';

const EX = path.join(RAIZ, 'exemplo');
if (fs.existsSync(EX) && !process.argv.includes('--refazer')) falha('A pasta exemplo/ já existe. Apague-a ou rode com --refazer.');

const CORES = [['#2E86AB', '#A23B72'], ['#F18F01', '#C73E1D'], ['#3B1F2B', '#DB9D47'], ['#44AF69', '#F8333C'], ['#FCAB10', '#2B9EB3'], ['#6A4C93', '#8AC926'],
  ['#1982C4', '#FFCA3A'], ['#FF595E', '#6A4C93'], ['#06D6A0', '#118AB2'], ['#EF476F', '#FFD166'], ['#073B4C', '#06D6A0'], ['#8338EC', '#FB5607']];
const ff = args => rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args]);

const pastas = MESES.map((m, i) => `${String(i + 1).padStart(2, '0')}-${m.replace('ç', 'c')}`);
const meses = [];
pastas.forEach((p, i) => {
  const dir = pasta(path.join(EX, 'material', p));
  const [c0, c1] = CORES[i];
  // foto em pé (3:4) em degradê, com um "rosto" claro no terço de cima
  ff(['-f', 'lavfi', '-i', `gradients=s=1080x1440:c0=${c0}:c1=${c1}:x0=0:y0=0:x1=1080:y1=1440:nb_colors=2:d=1`, '-vf', 'drawbox=x=390:y=330:w=300:h=360:color=white@0.85:t=fill,drawbox=x=300:y=760:w=480:h=520:color=black@0.35:t=fill', '-frames:v', '1', '-q:v', '3', path.join(dir, `foto-${i + 1}a.jpg`)]);
  // foto deitada (4:3) de cor chapada com faixas
  ff(['-f', 'lavfi', '-i', `color=c=${c1}:s=1600x1200:d=1`, '-vf', `drawbox=x=0:y=820:w=1600:h=380:color=${c0}:t=fill,drawbox=x=200:y=300:w=420:h=420:color=white@0.7:t=fill`, '-frames:v', '1', '-q:v', '3', path.join(dir, `foto-${i + 1}b.jpg`)]);
  const planos = [{ arquivo: `exemplo/material/${p}/foto-${i + 1}a.jpg`, foco: [540, 700] }];
  // alguns meses têm um vídeo curto (deitado ou em pé), com som, que o kit precisa tirar
  if ([2, 5, 9, 12].includes(i + 1) || i + 1 === 7) {
    const tam = i + 1 === 7 ? '720x1280' : '1280x720';
    ff(['-f', 'lavfi', '-i', `testsrc2=s=${tam}:r=30:d=6`, '-f', 'lavfi', '-i', 'sine=f=440:d=6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-c:a', 'aac', '-shortest', path.join(dir, `video-${i + 1}.mp4`)]);
    planos.push({ arquivo: `exemplo/material/${p}/video-${i + 1}.mp4`, inicio: 1 });
  } else {
    planos.push({ arquivo: `exemplo/material/${p}/foto-${i + 1}b.jpg` });
  }
  const nome = MESES[i].toUpperCase();
  meses.push({
    mes: i + 1,
    nome,
    tema: ['COMEÇO', 'ROTINA', 'VIAGEM', 'ESTUDO', 'PALCO', 'FESTA', 'FÉRIAS', 'FAMÍLIA', 'TRABALHO', 'AMIGOS', 'CONQUISTA', 'GRATIDÃO'][i],
    fala: `Em ${MESES[i]}, este é um texto de exemplo do mês ${i + 1}.`,
    manchete: `${nome}, MANCHETE DE EXEMPLO`,
    duracao: 1,
    planos,
  });
});

// música de teste: bumbo em todo tempo, chimbal no contratempo, acorde parado e uma parte mais forte de 40 a 70 s
const B = (60 / 104).toFixed(6);
const forte = 'between(t,40,70)';
const expr = `0.8*sin(2*PI*52*mod(t,${B}))*exp(-mod(t,${B})*14)*(0.6+0.4*${forte})+0.18*(random(0)*2-1)*exp(-mod(t+${B}/2,${B})*70)+0.3*${forte}*(random(1)*2-1)*exp(-mod(t+${B},2*${B})*25)+0.06*(sin(2*PI*220*t)+sin(2*PI*277.18*t)+sin(2*PI*329.63*t))*(0.6+0.4*${forte})`;
ff(['-f', 'lavfi', '-i', `aevalsrc='${expr}|${expr}':s=44100:d=95`, '-af', 'afade=t=in:d=0.5,afade=t=out:st=92:d=3,volume=0.8', path.join(EX, 'musica-teste.wav')]);

const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'modelo', 'retrospectiva.modelo.json'), 'utf8'));
cfg.perfil = '@perfil.de.exemplo';
cfg.pasta_material = 'exemplo/material';
cfg.meses = meses;
cfg.musica.arquivo = 'exemplo/musica-teste.wav';
cfg.musica.inicio_segundos = 'auto';
cfg.fecho.contador = { numero: 24, antes: 'FORAM', depois: 'MOMENTOS' };
cfg.chamada.final = ['Até o ano que vem.', '@perfil.de.exemplo'];
fs.writeFileSync(path.join(EX, 'retrospectiva.json'), JSON.stringify(cfg, null, 2));
console.log('Material de exemplo criado em exemplo/ (24 arquivos, 5 deles vídeos) e configuração em exemplo/retrospectiva.json.');
