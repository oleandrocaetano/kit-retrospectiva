// Lê as pastas de material mês a mês e prepara o que o agente precisa para escolher os momentos:
//   trabalho/material.md     lista de cada mês (tipo, formato, duração, data, avisos)
//   trabalho/material.json   o mesmo, para os scripts
//   trabalho/folhas/         uma folha de miniaturas por mês, na ordem da lista
//   trabalho/miniaturas/     4 quadros de cada vídeo, do começo ao fim
// Uso: npm run ler
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MESES, TRABALHO, aviso, filtroOrientacao, lerConfig, lerExif, noKit, pasta, relativo, rodar, sondar, tipoDoArquivo } from './comum.mjs';

const cfg = lerConfig({ obrigatoria: false }) || {};
const ano = Number(cfg.ano) || new Date().getFullYear();
const raiz = noKit(cfg.pasta_material || 'material');
if (!fs.existsSync(raiz)) { console.error(`Não achei a pasta ${relativo(raiz)}.`); process.exit(1); }

const ff = args => rodar('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args], { tolerante: true });
const FOLHAS = pasta(path.join(TRABALHO, 'folhas'));
const MINI = pasta(path.join(TRABALHO, 'miniaturas'));
for (const f of fs.readdirSync(FOLHAS)) fs.rmSync(path.join(FOLHAS, f), { force: true });

const soltos = fs.readdirSync(raiz).filter(f => fs.statSync(path.join(raiz, f)).isFile() && tipoDoArquivo(f));
const pastasMes = fs.readdirSync(raiz).filter(f => /^\d{2}/.test(f) && fs.statSync(path.join(raiz, f)).isDirectory()).sort();

function formato(w, h) {
  if (!w || !h) return '?';
  const r = h / w;
  return `${r > 1.15 ? 'em pé' : r < 0.87 ? 'deitada' : 'quadrada'} ${w}x${h}`;
}

const meses = [];
for (let m = 1; m <= 12; m++) {
  const nomePasta = pastasMes.find(p => Number(p.slice(0, 2)) === m);
  const item = { mes: m, nome: MESES[m - 1], pasta: nomePasta ? relativo(path.join(raiz, nomePasta)) : null, arquivos: [], ignorados: [] };
  meses.push(item);
  if (!nomePasta) continue;
  const dir = path.join(raiz, nomePasta);
  const lista = fs.readdirSync(dir).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }));
  for (const f of lista) {
    const arq = path.join(dir, f);
    if (fs.statSync(arq).isDirectory()) { item.ignorados.push(f + '/ (subpasta: o kit não olha dentro)'); continue; }
    const tipo = tipoDoArquivo(f);
    if (tipo !== 'foto' && tipo !== 'video') { if (f !== 'LEIA.txt') item.ignorados.push(f); continue; }
    const a = { arquivo: relativo(arq), tipo, avisos: [] };
    const r = rodar('ffprobe', ['-v', 'error', '-show_format', arq], { tolerante: true });
    if (r.status !== 0) { a.avisos.push('não consegui abrir (se for HEIC, exporte como JPG)'); a.ok = false; item.arquivos.push(a); continue; }
    const s = sondar(arq);
    a.ok = true;
    if (tipo === 'foto') {
      const ex = /\.jpe?g$/i.test(f) ? lerExif(arq) : { orientacao: 1, data: null };
      const deitar = ex.orientacao >= 5;
      a.largura = deitar ? s.altura : s.largura;
      a.altura = deitar ? s.largura : s.altura;
      a.orientacao = ex.orientacao;
      a.data = ex.data;
    } else {
      a.largura = s.largura; a.altura = s.altura;
      a.duracao = Math.round(s.duracao * 10) / 10;
      a.data = s.data;
      if (s.audio) a.avisos.push('tem som (o vídeo final usa só a música)');
      if (s.duracao < 1.5) a.avisos.push('muito curto');
    }
    if (a.data) {
      const d = new Date(a.data);
      if (!isNaN(d)) {
        if (d.getFullYear() !== ano) a.avisos.push(`a data do arquivo é de ${d.getFullYear()}`);
        else if (d.getMonth() + 1 !== m) a.avisos.push(`a data do arquivo é de ${MESES[d.getMonth()]}`);
      }
    }
    item.arquivos.push(a);
  }
}

// miniaturas: uma célula 270x480 por arquivo, folhas de até 24 por mês
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-folha-'));
const CEL = 'scale=270:480:force_original_aspect_ratio=decrease,pad=270:480:(ow-iw)/2:(oh-ih)/2:color=0x202020,setsar=1,format=yuvj420p';
for (const item of meses) {
  const vale = item.arquivos.filter(a => a.ok);
  if (!vale.length) continue;
  const dirMini = pasta(path.join(MINI, String(item.mes).padStart(2, '0')));
  for (let g = 0; g * 24 < vale.length; g++) {
    const grupo = vale.slice(g * 24, g * 24 + 24);
    for (const f of fs.readdirSync(tmp)) fs.rmSync(path.join(tmp, f));
    grupo.forEach((a, i) => {
      const arq = noKit(a.arquivo), saida = path.join(tmp, String(i + 1).padStart(3, '0') + '.jpg');
      if (a.tipo === 'foto') {
        const giro = filtroOrientacao(a.orientacao);
        ff(['-noautorotate', '-i', arq, '-vf', (giro ? giro + ',' : '') + CEL, '-frames:v', '1', '-q:v', '4', saida]);
      } else {
        ff(['-ss', String(a.duracao * 0.4), '-i', arq, '-vf', CEL, '-frames:v', '1', '-q:v', '4', saida]);
        const tira = path.join(dirMini, path.basename(a.arquivo).replace(/\.[^.]+$/, '') + '-quadros.jpg');
        ff(['-i', arq, '-vf', `fps=${4 / Math.max(0.5, a.duracao)},scale=240:426:force_original_aspect_ratio=decrease,pad=240:426:(ow-iw)/2:(oh-ih)/2:color=0x202020,tile=4x1`, '-frames:v', '1', '-update', '1', '-q:v', '4', tira]);
        a.quadros = relativo(tira);
      }
      if (!fs.existsSync(saida)) ff(['-f', 'lavfi', '-i', 'color=c=0x202020:s=270x480', '-frames:v', '1', saida]);
      a.folha = { numero: g * 24 + i + 1 };
    });
    const linhas = Math.ceil(grupo.length / 6);
    const nome = `${String(item.mes).padStart(2, '0')}-${item.nome.replace('ç', 'c')}${vale.length > 24 ? '-' + (g + 1) : ''}.jpg`;
    ff(['-framerate', '1', '-i', path.join(tmp, '%03d.jpg'), '-vf', `tile=6x${linhas}:padding=6:margin=6:color=0x101010`, '-frames:v', '1', '-update', '1', '-q:v', '3', path.join(FOLHAS, nome)]);
    grupo.forEach(a => { a.folha.arquivo = 'trabalho/folhas/' + nome; });
  }
}
fs.rmSync(tmp, { recursive: true, force: true });

// relatório
const L = [];
L.push(`# Material da retrospectiva ${ano}`, '');
L.push('As folhas de miniaturas ficam em `trabalho/folhas/`. Em cada folha os arquivos aparecem na ordem desta lista: da esquerda para a direita, de cima para baixo, 6 por linha. Os vídeos têm também uma tira com 4 quadros (começo, um quarto, metade e três quartos), indicada na coluna "quadros".', '');
const vazios = meses.filter(x => !x.arquivos.some(a => a.ok)).map(x => x.nome);
const total = meses.reduce((s, x) => s + x.arquivos.filter(a => a.ok).length, 0);
L.push(`Total: ${total} arquivos que dá para usar.${vazios.length ? ` Meses sem material: ${vazios.join(', ')}.` : ' Todos os meses têm material.'}`, '');
if (soltos.length) L.push(`Arquivos soltos fora das pastas dos meses (o kit não sabe de que mês são): ${soltos.join(', ')}`, '');
for (const item of meses) {
  const ok = item.arquivos.filter(a => a.ok);
  const fotos = ok.filter(a => a.tipo === 'foto').length, vids = ok.length - fotos;
  L.push(`## ${String(item.mes).padStart(2, '0')} ${item.nome}: ${ok.length ? `${fotos} foto(s), ${vids} vídeo(s)` : 'sem material'}`);
  if (!item.pasta) L.push('', `A pasta deste mês não existe em ${relativo(raiz)}.`);
  if (item.arquivos.length) {
    L.push('', '| Nº | arquivo | tipo | formato | duração | data | quadros | avisos |', '|---|---|---|---|---|---|---|---|');
    for (const a of item.arquivos) {
      L.push(`| ${a.folha ? a.folha.numero : '-'} | ${a.arquivo} | ${a.tipo} | ${a.ok ? formato(a.largura, a.altura) : '-'} | ${a.duracao ? a.duracao + ' s' : ''} | ${a.data ? a.data.slice(0, 10) : ''} | ${a.quadros || ''} | ${a.avisos.join('; ')} |`);
    }
  }
  if (item.ignorados.length) L.push('', `Ignorados: ${item.ignorados.join(', ')}`);
  if (ok.length) L.push('', `Folha: ${[...new Set(ok.map(a => a.folha.arquivo))].join(', ')}`);
  L.push('');
}
fs.writeFileSync(path.join(TRABALHO, 'material.md'), L.join('\n'));
fs.writeFileSync(path.join(TRABALHO, 'material.json'), JSON.stringify({ ano, pasta: relativo(raiz), meses, soltos }, null, 2));
console.log(`${total} arquivos lidos em ${relativo(raiz)}.${vazios.length ? ' Sem material: ' + vazios.join(', ') + '.' : ''}`);
console.log('Lista em trabalho/material.md e folhas de miniaturas em trabalho/folhas/.');
if (soltos.length) aviso(`${soltos.length} arquivo(s) fora das pastas dos meses.`);
