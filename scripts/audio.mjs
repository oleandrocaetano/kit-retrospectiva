// Efeitos sonoros sintetizados na hora pelo ffmpeg (nenhum arquivo de som de terceiros) e a mixagem com a música.
import fs from 'node:fs';
import path from 'node:path';
import { TRABALHO, aviso, noKit, pasta, rodar } from './comum.mjs';

const TAXA = 48000;
const rnd = 'random(0)*2-1';
// receita de cada som: [duração, expressão (k muda o tom da variação), filtro]
const RECEITAS = {
  tique: [0.06, 'sin(2*PI*2600*k*t)*exp(-t*90)', null],
  clique: [0.12, `0.8*(${rnd})*exp(-t*140)+0.5*sin(2*PI*180*k*t)*exp(-t*40)`, 'highpass=f=300'],
  tecla: [0.07, `0.7*sin(2*PI*1500*k*t)*exp(-t*80)+0.4*(${rnd})*exp(-t*220)`, null],
  pop: [0.14, 'sin(2*PI*(700*k-2400*t)*t)*exp(-t*30)', null],
  impacto: [0.7, `0.9*sin(2*PI*58*k*t)*exp(-t*7)+0.5*(${rnd})*exp(-t*45)`, 'lowpass=f=2500'],
  boom: [1.4, `0.95*sin(2*PI*(46*k-6*t)*t)*exp(-t*2.6)+0.35*(${rnd})*exp(-t*14)`, 'lowpass=f=1200'],
  whoosh: [0.55, `(${rnd})*pow(sin(PI*t/0.55),3)`, 'bandpass=f=1400:width_type=o:w=1.6'],
  whoosh_longo: [1.1, `(${rnd})*pow(sin(PI*t/1.1),2)`, 'highpass=f=200,lowpass=f=2200'],
  whoosh_duplo: [0.45, `(${rnd})*(pow(sin(PI*t/0.25),3)*lt(t,0.25)+0.8*pow(sin(PI*(t-0.2)/0.25),3)*gte(t,0.2)*lt(t,0.45))`, 'bandpass=f=1800:width_type=o:w=1.6'],
  swoosh_grave: [0.8, `0.8*sin(2*PI*(160*k*t-60*t*t))*pow(sin(PI*t/0.8),2)+0.4*(${rnd})*pow(sin(PI*t/0.8),2)`, 'lowpass=f=900'],
  clarao: [0.8, `(0.5*(${rnd})+0.3*sin(2*PI*1760*k*t)+0.2*sin(2*PI*2637*k*t))*(pow(t/0.6,3)*lt(t,0.6)+exp(-(t-0.6)*12)*gte(t,0.6))`, 'highpass=f=800'],
  brilhos: [1.0, '0.3*(sin(2*PI*2093*k*t)*exp(-t*5)+sin(2*PI*2637*k*t)*exp(-max(t-0.08,0)*5)*gte(t,0.08)+sin(2*PI*3136*k*t)*exp(-max(t-0.16,0)*5)*gte(t,0.16)+sin(2*PI*4186*k*t)*exp(-max(t-0.24,0)*6)*gte(t,0.24))', null],
  papel: [0.35, `(${rnd})*exp(-t*9)*(0.6+0.4*sin(2*PI*31*t))`, 'bandpass=f=4000:width_type=o:w=2'],
  risco: [0.25, `(${rnd})*pow(sin(PI*t/0.25),2)`, 'highpass=f=3500'],
  virar: [0.5, `(${rnd})*pow(sin(PI*t/0.5),2)*(0.7+0.3*sin(2*PI*18*t))`, 'highpass=f=300,lowpass=f=3000'],
};
export const NOMES_SONS = Object.keys(RECEITAS);

function f32(buf) {
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length - (buf.length % 4)));
}

function sintetizar(nome, variacao) {
  const [d, expr, filtro] = RECEITAS[nome];
  const k = variacao === 2 ? 1.12 : 1;
  const e = expr.replace(/\bk\b/g, String(k));
  const args = ['-v', 'error', '-nostdin', '-f', 'lavfi', '-i', `aevalsrc='${e}':s=${TAXA}:d=${d}`];
  args.push('-af', (filtro ? filtro + ',' : '') + 'afade=t=out:st=' + (d * 0.85).toFixed(3) + ':d=' + (d * 0.15).toFixed(3));
  args.push('-ac', '1', '-f', 'f32le', '-');
  const x = f32(rodar('ffmpeg', args, { binario: true }));
  let pico = 0;
  for (const v of x) pico = Math.max(pico, Math.abs(v));
  if (pico > 0) for (let i = 0; i < x.length; i++) x[i] *= 0.9 / pico;
  return x;
}

const db = v => Math.pow(10, v / 20);

// eventos: [{t, som: 'whoosh-1', db}]. Grava trabalho/trilha.wav com a música e os efeitos.
export function montarTrilha(cfg, G, eventos, arquivoMusica) {
  pasta(TRABALHO);
  const DUR = G.DUR;
  const n = Math.ceil(DUR * TAXA);
  const L = new Float32Array(n), R = new Float32Array(n);
  const mus = cfg.musica || {};
  if (arquivoMusica) {
    const buf = rodar('ffmpeg', ['-v', 'error', '-nostdin', '-ss', String(G.inicio), '-i', arquivoMusica, '-t', String(DUR), '-vn', '-ac', '2', '-ar', String(TAXA), '-f', 'f32le', '-'], { binario: true });
    const x = f32(buf);
    const g = db(Number(mus.volume_db ?? -3));
    const m = Math.min(n, Math.floor(x.length / 2));
    const fadeIn = Math.floor(0.25 * TAXA), fadeOut = Math.floor(1.6 * TAXA);
    for (let i = 0; i < m; i++) {
      let env = 1;
      if (G.inicio > 0.5 && i < fadeIn) env = i / fadeIn;
      if (i > n - fadeOut) env *= Math.max(0, (n - i) / fadeOut);
      L[i] = x[2 * i] * g * env; R[i] = x[2 * i + 1] * g * env;
    }
    if (m < n - TAXA) aviso(`a música acaba ${((n - m) / TAXA).toFixed(1)} s antes do vídeo; o fim fica sem música. Use uma música mais longa ou mude musica.inicio_segundos.`);
  }
  const sons = cfg.sons || {};
  if (sons.ligados !== false) {
    const extra = Number(sons.volume_db || 0);
    const cache = {};
    for (const ev of eventos) {
      const [nome, v] = ev.som.split('-');
      if (!RECEITAS[nome]) continue;
      const chave = nome + v;
      cache[chave] = cache[chave] || sintetizar(nome, Number(v));
      const x = cache[chave], g = db(ev.db + extra + 6), a = Math.round(ev.t * TAXA);
      for (let i = 0; i < x.length; i++) {
        const j = a + i;
        if (j < 0 || j >= n) continue;
        L[j] += x[i] * g; R[j] += x[i] * g;
      }
    }
  }
  // grava em PCM 32 bits e ajusta o volume geral para cerca de -16 LUFS, sem estourar
  const bruto = path.join(TRABALHO, 'trilha-bruta.f32');
  const inter = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { inter[2 * i] = L[i]; inter[2 * i + 1] = R[i]; }
  fs.writeFileSync(bruto, Buffer.from(inter.buffer));
  const med = rodar('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(TAXA), '-ac', '2', '-i', bruto, '-af', 'ebur128', '-f', 'null', '-'], { tolerante: true });
  const mI = /I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/.exec(med.stderr || '') || /I:\s+(-?[\d.]+) LUFS/.exec(med.stderr || '');
  const atual = mI ? Number(mI[1]) : -20;
  const ganho = isFinite(atual) && atual > -70 ? Math.max(-20, Math.min(20, -16 - atual)) : 0;
  const saida = path.join(TRABALHO, 'trilha.wav');
  rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', String(TAXA), '-ac', '2', '-i', bruto, '-af', `volume=${ganho.toFixed(2)}dB,alimiter=limit=0.79:attack=3:release=60:level=disabled`, '-c:a', 'pcm_s16le', saida]);
  fs.rmSync(bruto, { force: true });
  return { saida, lufsAntes: atual, ganho };
}

export function acharMusicaOpcional(cfg) {
  const m = cfg.musica && cfg.musica.arquivo;
  if (!m) return null;
  const a = noKit(m);
  return fs.existsSync(a) ? a : null;
}
