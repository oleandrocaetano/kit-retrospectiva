// Funções usadas por todos os scripts do kit: caminhos, configuração, ffmpeg e a grade de tempo do vídeo.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TRABALHO = path.join(RAIZ, 'trabalho');
export const VIDEO = path.join(RAIZ, 'video');
export const SAIDA = path.join(RAIZ, 'saida');
export const QPS = 30;

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const SIGLAS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
export const EXT_FOTO = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.bmp'];
export const EXT_VIDEO = ['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi', '.3gp'];
export const EXT_AUDIO = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.opus'];

export function falha(msg) {
  console.error('\nERRO: ' + msg + '\n');
  process.exit(1);
}

export function aviso(msg) {
  console.log('AVISO: ' + msg);
}

// --config outro.json escolhe outro arquivo de configuração (o padrão é retrospectiva.json)
export function caminhoConfig() {
  const i = process.argv.indexOf('--config');
  return path.resolve(RAIZ, i > 0 ? process.argv[i + 1] : 'retrospectiva.json');
}

export function lerConfig({ obrigatoria = true } = {}) {
  const arq = caminhoConfig();
  if (!fs.existsSync(arq)) {
    if (!obrigatoria) return null;
    falha(`Não achei a configuração ${relativo(arq)}. Copie modelo/retrospectiva.modelo.json para retrospectiva.json e preencha.`);
  }
  const texto = fs.readFileSync(arq, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(texto);
  } catch (e) {
    const m = /position (\d+)/.exec(e.message);
    const linha = m ? texto.slice(0, Number(m[1])).split('\n').length : '?';
    falha(`A configuração ${path.basename(arq)} tem um erro de escrita perto da linha ${linha}: ${e.message}`);
  }
}

export function pasta(p) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

export function relativo(p) {
  return path.relative(RAIZ, p).split(path.sep).join('/');
}

export function noKit(p) {
  return path.isAbsolute(p) ? p : path.join(RAIZ, p);
}

// roda um programa e devolve a saída; para o script com uma mensagem clara se ele falhar
export function rodar(cmd, args, { env, cwd, entrada, binario = false, tolerante = false } = {}) {
  const r = spawnSync(cmd, args, { encoding: binario ? 'buffer' : 'utf8', maxBuffer: 2 ** 31 - 1, env: env || process.env, cwd: cwd || RAIZ, input: entrada });
  if (r.error) falha(`Não consegui rodar "${cmd}". Ele está instalado e no PATH? (${r.error.message})`);
  if (r.status !== 0 && !tolerante) {
    const err = binario ? r.stderr.toString() : r.stderr;
    falha(`"${cmd} ${args.slice(0, 8).join(' ')}..." terminou com erro:\n${(err || '').split('\n').slice(-14).join('\n')}`);
  }
  return tolerante ? r : r.stdout;
}

export function versao(cmd, args = ['-version']) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  return !r.error && r.status === 0 ? ((r.stdout || r.stderr || '').split('\n')[0] || '').trim() : null;
}

export function sondar(arq) {
  const s = rodar('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', arq]);
  const j = JSON.parse(s);
  const v = (j.streams || []).find(x => x.codec_type === 'video');
  const a = (j.streams || []).find(x => x.codec_type === 'audio');
  let rot = 0;
  for (const sd of (v && v.side_data_list) || []) if (sd.rotation !== undefined) rot = Number(sd.rotation);
  if (v && v.tags && v.tags.rotate) rot = -Number(v.tags.rotate);
  const giro = Math.abs(rot) % 180 === 90;
  const tags = (j.format && j.format.tags) || {};
  return {
    largura: v ? (giro ? v.height : v.width) : 0,
    altura: v ? (giro ? v.width : v.height) : 0,
    duracao: Number(j.format && j.format.duration) || 0,
    audio: Boolean(a),
    data: tags.creation_time || tags['com.apple.quicktime.creationdate'] || null,
  };
}

// Lê do cabeçalho EXIF de um JPEG a orientação (1 a 8) e a data em que a foto foi tirada.
// O celular grava a foto deitada e marca como ela deve ser mostrada.
export function lerExif(arq) {
  const r = { orientacao: 1, data: null };
  let b;
  try {
    const fd = fs.openSync(arq, 'r');
    b = Buffer.alloc(256 * 1024);
    const n = fs.readSync(fd, b, 0, b.length, 0);
    fs.closeSync(fd);
    b = b.subarray(0, n);
  } catch { return r; }
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return r;
  let p = 2;
  while (p + 4 < b.length) {
    if (b[p] !== 0xff) return r;
    const marca = b[p + 1];
    const tam = b.readUInt16BE(p + 2);
    if (marca === 0xe1 && b.toString('latin1', p + 4, p + 10) === 'Exif\0\0') {
      const t = p + 10;
      const le = b.toString('latin1', t, t + 2) === 'II';
      const u16 = o => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
      const u32 = o => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
      const texto = e => { const o = t + u32(e + 8); return b.toString('latin1', o, o + 19); };
      const ler = (ifd, fn) => {
        if (ifd <= t || ifd + 2 > b.length) return;
        const n = u16(ifd);
        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12;
          if (e + 12 > b.length) return;
          fn(u16(e), e);
        }
      };
      try {
        ler(t + u32(t + 4), (tag, e) => {
          if (tag === 0x0112) r.orientacao = u16(e + 8) || 1;
          if (tag === 0x0132 && !r.data) r.data = texto(e);
          if (tag === 0x8769) ler(t + u32(e + 8), (tg, e2) => { if (tg === 0x9003) r.data = texto(e2); });
        });
      } catch { /* cabeçalho estranho: fica o que deu para ler */ }
      if (r.data && /^\d{4}:\d\d:\d\d/.test(r.data)) r.data = r.data.slice(0, 10).replace(/:/g, '-') + 'T' + r.data.slice(11);
      else r.data = null;
      return r;
    }
    if (marca === 0xda) return r;
    p += 2 + tam;
  }
  return r;
}

// filtro do ffmpeg que põe a foto em pé conforme a orientação EXIF (usado junto com -noautorotate)
export function filtroOrientacao(o) {
  return { 2: 'hflip', 3: 'hflip,vflip', 4: 'vflip', 5: 'transpose=0', 6: 'transpose=1', 7: 'transpose=3', 8: 'transpose=2' }[o] || null;
}

export function tipoDoArquivo(arq) {
  const e = path.extname(arq).toLowerCase();
  if (EXT_FOTO.includes(e)) return 'foto';
  if (EXT_VIDEO.includes(e)) return 'video';
  if (EXT_AUDIO.includes(e)) return 'audio';
  return null;
}

// ---------- grade de tempo ----------
export function lerMusica() {
  const arq = path.join(TRABALHO, 'musica.json');
  return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null;
}

// Quantos tempos (batidas) cabem num mês: um múltiplo de 4 (um compasso) perto da duração pedida.
export function batidasPorMes(batida, alvo) {
  let melhor = null;
  for (const passo of [4, 2]) {
    for (let n = passo; n <= 32; n += passo) {
      const d = n * batida;
      if (d < 2.4 || d > 6.5) continue;
      if (!melhor || Math.abs(d - alvo) < Math.abs(melhor * batida - alvo)) melhor = n;
    }
    if (melhor) return melhor;
  }
  return Math.max(1, Math.round(alvo / batida));
}

// A unidade U é a duração de um mês. Com a música medida, U é um número inteiro de tempos da música,
// então todos os cortes caem na batida. Sem medição, vale ritmo.segundos_por_mes e o tempo vira U/8.
export function grade(cfg) {
  const m = lerMusica();
  const ritmo = cfg.ritmo || {};
  const alvo = Number(ritmo.segundos_por_mes) || 4;
  let U = alvo, BT = alvo / 8, medido = false;
  if (m && m.medido && ritmo.usar_batida !== false) {
    BT = m.batida;
    U = batidasPorMes(BT, alvo) * BT;
    medido = true;
  }
  const A = 1.5 * U;
  const blocos = [];
  let t = A;
  for (const [k, b] of (cfg.meses || []).entries()) {
    const d = (Number(b.duracao) || 1) * U;
    blocos.push({ k, t0: t, t1: t + d, cfg: b });
    t += d;
  }
  const fim = { t0: t, t1: t + 2 * U };
  const temChamada = Boolean(cfg.chamada && cfg.chamada.palavra);
  const chamada = temChamada ? { t0: fim.t1, t1: fim.t1 + U } : null;
  const ultimo = chamada ? chamada.t1 : fim.t1;
  const DUR = Math.floor(ultimo * QPS + 1e-6) / QPS;

  // onde a música começa: 'auto' põe o ponto mais forte da música na revelação do fecho
  let inicio = cfg.musica ? cfg.musica.inicio_segundos : 0;
  const acento = fim.t0 + 1.5 * U;
  let comoComeca = 'pedido na configuração';
  if (inicio === 'auto' || inicio === undefined || inicio === null) {
    inicio = medido ? m.primeiro_tempo : 0;
    comoComeca = medido ? 'primeiro tempo da música' : 'começo da música';
    if (medido && m.pico !== null && m.pico !== undefined) {
      const i = m.pico - acento;
      if (i >= m.primeiro_tempo - 1e-6) {
        inicio = i;
        comoComeca = `a parte mais forte da música (${m.pico.toFixed(1)} s) cai na revelação do fecho`;
      }
    }
  } else {
    inicio = Number(inicio) || 0;
    if (medido) inicio = m.primeiro_tempo + Math.round((inicio - m.primeiro_tempo) / BT) * BT;
  }
  inicio = Math.max(0, inicio);
  return { U, BT, medido, A, blocos, fim, chamada, DUR, acento, inicio, comoComeca, musica: m };
}

// divide um bloco entre os seus planos ('parte' é a fração do bloco; sem ela, partes iguais)
export function planosDoBloco(b) {
  const ps = b.cfg.planos || [];
  const soma = ps.reduce((s, p) => s + (Number(p.parte) || 0), 0);
  const livres = ps.filter(p => !p.parte).length;
  const resto = Math.max(0, 1 - soma);
  let t = b.t0;
  return ps.map((p, i) => {
    const fr = Number(p.parte) || (livres ? resto / livres : 1 / ps.length);
    const d = fr * (b.t1 - b.t0);
    const r = { ...p, id: `b${b.k + 1}p${i + 1}`, bloco: b.k, t0: t, t1: t + d };
    t += d;
    return r;
  });
}

// meses de um bloco (1 a 12); um bloco pode juntar dois meses
export function mesesDoBloco(b) {
  const m = b.cfg ? b.cfg.mes : b.mes;
  return (Array.isArray(m) ? m : [m]).map(Number).filter(x => x >= 1 && x <= 12);
}

// janela de cada entrada: [quanto o plano aparece antes do corte, quanto o anterior fica depois]
export const JANELA = { mural: [0.15, 0], corte: [0, 0], luz: [0.02, 0.02], lente: [0.06, 0.06], clarao: [0.05, 0.05], passa: [0.02, 0.02], vira: [0.8, 0], mergulho: [0.2, 0.05], giro: [0.22, 0.22], foco: [0.16, 0.16], nevoa: [0.14, 0.6], flash: [0, 0], tv: [0, 0] };
export const ENTRADAS = Object.keys(JANELA).filter(x => x !== 'mural');
// entradas que pedem um plano anterior com pelo menos 1 s (a câmera corre antes do corte)
export const ENTRADAS_LONGAS = new Set(['lente', 'clarao', 'mergulho', 'vira', 'nevoa']);
const RODIZIO = ['luz', 'foco', 'passa', 'giro', 'clarao', 'flash', 'mergulho', 'tv', 'nevoa', 'lente', 'vira'];

// Todos os planos do vídeo, na ordem, com a entrada de cada um (a escolhida ou uma do rodízio) e a janela.
export function todosOsPlanos(cfg, G) {
  const P = [];
  if (!G.blocos.length) falha('A configuração não tem nenhum mês em "meses".');
  for (const b of G.blocos) {
    if (!b.cfg.planos || !b.cfg.planos.length) falha(`O bloco ${b.k + 1} (${b.cfg.nome || 'sem nome'}) não tem nenhum plano em "planos".`);
    for (const p of planosDoBloco(b)) P.push(p);
  }
  P.push({ id: 'fecho', tipo: 'fecho', t0: G.fim.t0, t1: G.fim.t1, entrada: 'mural' });
  if (G.chamada) P.push({ id: 'chamada', tipo: 'chamada', t0: G.chamada.t0, t1: G.chamada.t1, entrada: 'foco' });
  const recentes = [];
  let r = 0;
  P.forEach((p, k) => {
    if (k === 0) { p.ent = { tipo: 'mural' }; return; }
    if (p.tipo === 'fecho' || p.tipo === 'chamada') { p.ent = { tipo: p.entrada }; return; }
    const ant = P[k - 1];
    const durAnt = ant.t1 - ant.t0;
    let tipo = p.entrada;
    if (tipo && !JANELA[tipo]) { aviso(`entrada "${tipo}" não existe (use ${ENTRADAS.join(', ')}); usei uma do rodízio`); tipo = null; }
    if (tipo && ENTRADAS_LONGAS.has(tipo) && durAnt < 0.95) { aviso(`a entrada "${tipo}" precisa de um plano anterior com 1 s ou mais; troquei por outra`); tipo = null; }
    if (tipo === 'nevoa' && p.t1 - p.t0 < 1.2) { aviso('a entrada "nevoa" toma 0,6 s do plano; num plano curto troquei por outra'); tipo = null; }
    if (!tipo) {
      for (let i = 0; i < RODIZIO.length; i++) {
        const c = RODIZIO[(r + i) % RODIZIO.length];
        if (recentes.includes(c)) continue;
        if (ENTRADAS_LONGAS.has(c) && durAnt < 0.95) continue;
        if (c === 'nevoa' && p.t1 - p.t0 < 1.2) continue;
        tipo = c; r = (r + i + 1) % RODIZIO.length; break;
      }
      tipo = tipo || 'luz';
    }
    recentes.push(tipo); if (recentes.length > 3) recentes.shift();
    p.ent = { tipo, escala: p.escala };
  });
  P.forEach((p, k) => {
    const prox = P[k + 1];
    p.w0 = p.t0 - (JANELA[p.ent.tipo] || [0, 0])[0];
    p.w1 = prox ? p.t1 + (JANELA[prox.ent.tipo] || [0, 0])[1] : G.DUR;
    p.w0 = Math.max(0, p.w0);
    p.w1 = Math.min(G.DUR, p.w1);
    p.z = 10 + 2 * k;
  });
  return P;
}
