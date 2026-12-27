// Mede o andamento da música (batidas por minuto), onde cai o primeiro tempo e onde está a parte mais forte.
// Grava trabalho/musica.json. Se a medição não for confiável, o vídeo usa o tempo fixo por mês da configuração.
// Uso: npm run musica            (lê musica.arquivo da configuração, ou o único áudio da pasta musica/)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ, TRABALHO, falha, aviso, lerConfig, noKit, pasta, relativo, rodar, sondar, tipoDoArquivo, batidasPorMes } from './comum.mjs';

const TAXA = 11025, JAN = 1024, PASSO = 128, QE = TAXA / PASSO; // quadros do envelope por segundo

export function acharMusica(cfg) {
  if (cfg && cfg.musica && cfg.musica.arquivo) {
    const a = noKit(cfg.musica.arquivo);
    if (!fs.existsSync(a)) falha(`A música da configuração não existe: ${cfg.musica.arquivo}`);
    return a;
  }
  const dir = path.join(RAIZ, 'musica');
  const lista = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => tipoDoArquivo(f) === 'audio' || tipoDoArquivo(f) === 'video') : [];
  if (lista.length === 1) return path.join(dir, lista[0]);
  if (!lista.length) falha('Não achei nenhuma música. Ponha o arquivo (mp3, m4a, wav...) na pasta musica/.');
  falha(`Há ${lista.length} arquivos na pasta musica/. Deixe só um, ou escreva qual usar em musica.arquivo na configuração.`);
}

// FFT radix 2 no lugar (re, im)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// envelope de ataques: quanto o espectro cresce de um quadro para o seguinte
function envelope(x) {
  const n = Math.max(0, Math.floor((x.length - JAN) / PASSO));
  const hann = Float64Array.from({ length: JAN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / JAN));
  const bins = Math.floor(5000 / (TAXA / JAN));
  const graves = Math.floor(200 / (TAXA / JAN));
  let ant = new Float64Array(bins);
  const o = new Float64Array(n), og = new Float64Array(n);
  const re = new Float64Array(JAN), im = new Float64Array(JAN);
  for (let f = 0; f < n; f++) {
    const p = f * PASSO;
    for (let i = 0; i < JAN; i++) { re[i] = x[p + i] * hann[i]; im[i] = 0; }
    fft(re, im);
    let s = 0, sg = 0;
    const atual = new Float64Array(bins);
    for (let k = 1; k < bins; k++) {
      const m = Math.log1p(10 * Math.hypot(re[k], im[k]));
      atual[k] = m;
      const d = m - ant[k];
      if (d > 0) { s += d; if (k <= graves) sg += d; }
    }
    o[f] = s;
    og[f] = sg;
    ant = atual;
  }
  return [alisa(o), alisa(og)];
}

function alisa(o) {
  const n = o.length;
  // tira a média local (1 s) e fica só com o que sobra acima dela
  const r = Math.round(QE / 2);
  const ac = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) ac[i + 1] = ac[i] + o[i];
  const e = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - r), b = Math.min(n, i + r + 1);
    e[i] = Math.max(0, o[i] - (ac[b] - ac[a]) / (b - a));
  }
  let m = 0;
  for (let i = 0; i < n; i++) m += e[i];
  m = m / Math.max(1, n) || 1;
  for (let i = 0; i < n; i++) e[i] /= m;
  return e;
}

export function medir(x) {
  const [e, eg] = envelope(x);
  const n = e.length;
  // a fase olha mais para os graves (bumbo), que costumam marcar o tempo; o chimbal marca o contratempo
  const ef = e.map((v, i) => v + 2 * eg[i]);
  if (n < QE * 8) return { medido: false, motivo: 'a música tem menos de 8 segundos' };
  const lmin = Math.floor(QE * 60 / 200), lmax = Math.ceil(QE * 60 / 55);
  const r = new Float64Array(lmax * 2 + 2);
  for (let L = 1; L < r.length; L++) {
    let s = 0;
    for (let i = 0; i + L < n; i++) s += e[i] * e[i + L];
    r[L] = s / (n - L);
  }
  let melhor = -1, Lb = 0, soma = 0, cont = 0;
  for (let L = lmin; L <= lmax; L++) {
    const bpm = 60 * QE / L;
    const peso = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.9) ** 2);
    const v = peso * (r[L] + 0.5 * r[2 * L]);
    soma += r[L]; cont++;
    if (v > melhor) { melhor = v; Lb = L; }
  }
  const confianca = r[Lb] / (soma / cont);
  // período e fase finos: o pente de batidas que mais coincide com os ataques
  let P = Lb, fase = 0, top = -1;
  for (let k = -60; k <= 60; k++) {
    const per = Lb * (1 + k * 0.0005);
    for (let ph = 0; ph < per; ph += 0.5) {
      let s = 0;
      for (let t = ph; t < n - 1; t += per) {
        const i = Math.floor(t), fr = t - i;
        s += ef[i] * (1 - fr) + ef[i + 1] * fr;
      }
      if (s > top) { top = s; P = per; fase = ph; }
    }
  }
  let batida = P / QE;
  while (60 / batida < 70) batida /= 2;
  while (60 / batida > 165) batida *= 2;
  // o pico do envelope fica no meio da janela de análise
  let primeiro = fase / QE + (0.75 * JAN) / TAXA;
  while (primeiro - batida >= 0) primeiro -= batida;
  // energia por tempo e a entrada da parte mais forte (16 tempos acima dos 16 anteriores)
  const nb = Math.floor((x.length / TAXA - primeiro) / batida);
  const E = new Float64Array(Math.max(0, nb));
  for (let b = 0; b < nb; b++) {
    const a = Math.floor((primeiro + b * batida) * TAXA), z = Math.floor((primeiro + (b + 1) * batida) * TAXA);
    let s = 0;
    for (let i = a; i < z; i++) s += x[i] * x[i];
    E[b] = Math.sqrt(s / Math.max(1, z - a));
  }
  const W = 16;
  const media = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += E[i]; return s / (b - a); };
  let maxJ = 0;
  for (let b = 0; b + W <= nb; b++) maxJ = Math.max(maxJ, media(b, b + W));
  let pico = null, melhorSalto = -Infinity;
  for (let b = W; b + W <= nb; b++) {
    const dep = media(b, b + W);
    if (dep < 0.85 * maxJ) continue;
    const salto = dep - media(b - W, b);
    if (salto > melhorSalto) { melhorSalto = salto; pico = primeiro + b * batida; }
  }
  const medido = confianca >= 1.35;
  return {
    medido,
    motivo: medido ? null : `a batida não ficou clara (confiança ${confianca.toFixed(2)}, o mínimo é 1,35)`,
    bpm: Math.round(6000 / batida) / 100,
    batida: Math.round(batida * 1e6) / 1e6,
    primeiro_tempo: Math.round(primeiro * 1000) / 1000,
    confianca: Math.round(confianca * 100) / 100,
    pico: pico === null ? null : Math.round(pico * 1000) / 1000,
  };
}

export function decodificar(arq, taxa = TAXA) {
  const buf = rodar('ffmpeg', ['-v', 'error', '-nostdin', '-i', arq, '-vn', '-ac', '1', '-ar', String(taxa), '-f', 'f32le', '-'], { binario: true });
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const cfg = lerConfig({ obrigatoria: false });
  const arq = acharMusica(cfg);
  const info = sondar(arq);
  console.log(`Música: ${relativo(arq)} (${info.duracao.toFixed(1)} s)`);
  const t0 = Date.now();
  const x = decodificar(arq);
  const m = medir(x);
  const r = { arquivo: relativo(arq), duracao: Math.round(info.duracao * 1000) / 1000, ...m };
  pasta(TRABALHO);
  fs.writeFileSync(path.join(TRABALHO, 'musica.json'), JSON.stringify(r, null, 2));
  const alvo = Number(cfg && cfg.ritmo && cfg.ritmo.segundos_por_mes) || 4;
  if (m.medido) {
    const n = batidasPorMes(m.batida, alvo);
    console.log(`Andamento: ${m.bpm} batidas por minuto (confiança ${m.confianca}). Primeiro tempo em ${m.primeiro_tempo} s.`);
    console.log(`Cada mês vai durar ${n} tempos = ${(n * m.batida).toFixed(2)} s (você pediu perto de ${alvo} s).`);
    if (m.pico !== null) console.log(`A parte mais forte da música começa perto de ${m.pico.toFixed(1)} s.`);
  } else {
    aviso(`não deu para medir a batida: ${m.motivo}. O vídeo vai usar ${alvo} s por mês, sem acompanhar a batida.`);
  }
  console.log(`Gravado em trabalho/musica.json (${((Date.now() - t0) / 1000).toFixed(1)} s).`);
}
