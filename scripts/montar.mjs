// Monta a página do vídeo (video/index.html) e a trilha (trabalho/trilha.wav) a partir da configuração.
// Antes: npm run musica (opcional, para acompanhar a batida) e npm run preparar.
// Uso: npm run montar
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, TRABALHO, VIDEO, SIGLAS, aviso, falha, grade, lerConfig, mesesDoBloco, noKit, pasta, relativo, rodar, todosOsPlanos, tipoDoArquivo } from './comum.mjs';
import { montarTrilha } from './audio.mjs';

const cfg = lerConfig();
const G = grade(cfg);
const P = todosOsPlanos(cfg, G);
const { U, BT, DUR, A } = G;
const arqPreparo = path.join(TRABALHO, 'preparo.json');
if (!fs.existsSync(arqPreparo)) falha('Rode antes: npm run preparar');
const PREP = JSON.parse(fs.readFileSync(arqPreparo, 'utf8'));
for (const p of P) {
  if (p.tipo === 'fecho' || p.tipo === 'chamada') continue;
  const r = PREP.planos[p.id];
  if (!r || r.arquivo !== p.arquivo) falha(`O plano ${p.id} (${p.arquivo}) ainda não foi preparado. Rode: npm run preparar`);
  p.midia = r;
  p.tipo = r.tipo;
}

// ---------------------------------------------------------------- textos e cores
const ANO = String(cfg.ano || new Date().getFullYear());
const COR = { fundo: '#0B0B16', painel: '#1A1A2E', texto: '#F8F5F0', destaque: '#E85D04', destaque_claro: '#F4A261', ...(cfg.cores || {}) };
const rgb = h => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(h) || [0, '0b', '0b', '16']; return [1, 2, 3].map(i => parseInt(m[i], 16)).join(','); };
const RGB = Object.fromEntries(Object.entries(COR).map(([k, v]) => [k, rgb(v)]));
const AB = { linha: 'RETROSPECTIVA', gancho: ['Meu ano', 'em um minuto'], vinheta: '', sub: [], ...(cfg.abertura || {}) };
if (typeof AB.gancho === 'string') AB.gancho = [AB.gancho];
const FE = { contador: null, frase: '', destaque: [], assinatura: '', ...(cfg.fecho || {}) };
if (typeof FE.destaque === 'string') FE.destaque = [FE.destaque];
const CH = cfg.chamada || {};
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const palavras = s => String(s || '').split(/\s+/).filter(Boolean);
// tamanho de letra que cabe na largura (estimativa pela quantidade de letras)
const cabe = (txt, base, largura, fator, esp = 0) => {
  const n = Math.max(1, ...[].concat(txt).map(x => String(x).length));
  return Math.max(Math.round(base * 0.45), Math.min(base, Math.floor(largura / (n * fator + (n * esp) / base) )));
};

// ---------------------------------------------------------------- ferramentas da timeline
const f = x => String(Math.round(x * 1000) / 1000);
const H = [], TL = [], SFX = [];
const nx = {};
const som = (tt, n, d) => { nx[n] = (nx[n] || 0) % 2 + 1; SFX.push({ t: Math.round(tt * 1000) / 1000, som: `${n}-${nx[n]}`, db: d }); };
const o = ob => '{' + Object.entries(ob).map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`}:${typeof v === 'string' ? `'${v}'` : typeof v === 'number' ? f(v) : typeof v === 'object' ? o(v) : v}`).join(',') + '}';
// o primeiro tween de cada propriedade de cada elemento é fromTo (estado inicial certo); os seguintes são to
const usado = new Set();
const META = new Set(['duration', 'ease', 'transformOrigin', 'immediateRender']);
const tw = (sel, a, b, tt) => {
  const ks = Object.keys(b).filter(k => !META.has(k));
  if (ks.some(k => usado.has(sel + '|' + k))) TL.push(`tl.to('${sel}',${o(b)},${f(tt)});`);
  else TL.push(`tl.fromTo('${sel}',${o(a)},${o({ ...b, immediateRender: true })},${f(tt)});`);
  ks.forEach(k => usado.add(sel + '|' + k));
};
const to = (sel, b, tt) => { Object.keys(b).filter(k => !META.has(k)).forEach(k => usado.add(sel + '|' + k)); TL.push(`tl.to('${sel}',${o(b)},${f(tt)});`); };
const st = (sel, b, tt) => TL.push(`tl.set('${sel}',${o(b)},${f(tt)});`);
const visD = (sel, a, b) => { st(sel, { display: 'none' }, 0); st(sel, { display: 'block' }, Math.max(0, a)); st(sel, { display: 'none' }, b); };
const vis = (sel, a, b) => { if (a > 0.001) { st(sel, { visibility: 'hidden' }, 0); st(sel, { visibility: 'inherit' }, a); } if (b < DUR - 0.001) st(sel, { visibility: 'hidden' }, b); };
let trilha = 100;
const IDX = {};
const filho = (p, h) => { H[IDX[p.id]] = H[IDX[p.id]].replace(/<\/div>$/, h + '</div>'); };
const ponto = p => (p.cam && p.cam.o) || [540, 960];

const T = { ano: BT, mergulho: A - 1.5 * BT, jan: A, fimMeses: G.fim.t0, rev: G.fim.t0 + U };

// ---------------------------------------------------------------- fundo, grão, vinheta e luz
function acabamento() {
  H.push('<div id="fundo"></div>');
  H.push('<div id="vinheta"></div><div id="grao"></div>');
  TL.push(`(function(){const g=gsap.timeline({repeat:${Math.ceil(DUR * 5)}});[[0,0],[-211,-97],[-77,-311],[-389,-23],[-143,-401],[-301,-187]].forEach((p,k)=>g.set('#grao',{x:p[0],y:p[1]},k/30));g.set({},{},0.2);tl.add(g,0);})();`);
  // vazamentos de luz em pontos fortes: o ano que vira, o primeiro mês, três meses do meio e a revelação
  const nb = G.blocos.length;
  const pontos = [[T.ano - 0.15, 1.6, -900, 700], [T.jan - 0.3, 1.3, 700, -800]];
  [0.25, 0.5, 0.75].forEach((fr, i) => { const b = G.blocos[Math.floor(nb * fr)]; if (b && Math.floor(nb * fr) > 0) pontos.push([b.t0 - 0.2, 1.3, i % 2 ? 700 : -800, i % 2 ? -700 : 600]); });
  pontos.push([T.rev - 0.25, 1.6, -800, 700]);
  pontos.forEach(([a, d, x0, x1], k) => {
    H.push(`<div class="vaz" id="vaz${k}"></div>`);
    visD(`#vaz${k}`, a, a + d);
    tw(`#vaz${k}`, { x: x0, opacity: 0 }, { x: (x0 + x1) / 2, opacity: 0.85, duration: d / 2 - 0.02, ease: 'sine.in' }, a);
    to(`#vaz${k}`, { x: x1, opacity: 0, duration: d / 2, ease: 'sine.out' }, a + d / 2);
  });
  // escurece no último meio segundo, para o vídeo terminar limpo
  H.push('<div id="negro"></div>');
  tw('#negro', { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'sine.in' }, DUR - 0.47);
}

// ---------------------------------------------------------------- mural (abertura e fecho)
function mural(id, centro) {
  const tiles = [...PREP.mural.slice(0, 14), centro, ...PREP.mural.slice(14, 23)];
  let h = '';
  tiles.forEach((src, k) => {
    const c = k % 6, r = Math.floor(k / 6), sel = k === 14;
    h += `<div class="tile ${sel ? id + 'c' : id + 't'}" id="${sel ? id + 'c' : id + 't' + k}" style="left:${c * 196}px;top:${r * 336}px"><img class="m" src="${src}" alt="">${sel ? `<i class="tjb" id="${id}b"></i>` : ''}</div>`;
  });
  return `<div class="mural" id="${id}">${h}</div>`;
}

// ---------------------------------------------------------------- abertura: o ano vira, o mural, o gancho e o mergulho
function abertura() {
  const antes = String(Number(ANO) - 1);
  let pre = 0;
  while (pre < ANO.length && ANO[pre] === antes[pre]) pre++;
  if (antes.length !== ANO.length) pre = 0;
  H.push(mural('mab', PREP.centroAbre));
  vis('#mab', 0, T.jan + 0.06);
  H.push('<div id="mvela"></div>');
  vis('#mvela', 0, T.mergulho + 0.5);
  tw('#mvela', { opacity: 0.95 }, { opacity: 0.88, duration: 1.0, ease: 'sine.out' }, 0);
  to('#mvela', { opacity: 0, duration: 0.45, ease: 'sine.inOut' }, T.mergulho);
  tw('#mab', { scale: 1.22, rotation: -11, filter: 'blur(9px) brightness(0.55)' }, { scale: 1.05, rotation: -7, filter: 'blur(0px) brightness(1)', duration: 1.6, ease: 'power2.out' }, 0);
  to('#mab', { scale: 1.09, rotation: -6, duration: Math.max(0.1, T.mergulho - 1.6), ease: 'none' }, 1.6);
  to('.mabt', { opacity: 0.3, duration: 0.5, ease: 'sine.inOut' }, T.mergulho - 0.3);
  tw('#mabb', { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'sine.out' }, T.mergulho - 0.3);
  to('#mabb', { opacity: 0, duration: 0.35, ease: 'none' }, T.mergulho + 0.3);
  // o mergulho: o quadrinho do meio cresce até virar a tela inteira, já no primeiro plano do ano
  to('#mab', { x: 98, y: -168, rotation: 0, scale: 6, duration: T.jan - T.mergulho, ease: 'power2.inOut' }, T.mergulho);
  TL.push(`tl.to('#mab',{filter:'blur(5px) brightness(1)',duration:0.25,ease:'sine.in'},${f(T.mergulho + 0.15)});tl.to('#mab',{filter:'blur(0px) brightness(1)',duration:0.3,ease:'sine.out'},${f(T.mergulho + 0.45)});`);
  to('#mabc', { borderRadius: '0px', duration: T.jan - T.mergulho - 0.1, ease: 'sine.in' }, T.mergulho);
  som(T.mergulho, 'whoosh_longo', -25);

  const tamLinha = cabe(AB.linha, 84, 860, 0.8, 14);
  const tamGancho = cabe(AB.gancho, 72, 860, 0.74);
  const tamVin = cabe(AB.vinheta, 40, 820, 0.52);
  H.push(`<div id="titulo">
<div id="tl1" style="font-size:${tamLinha}px">${esc(AB.linha)}</div>
<div id="ano"><span>${ANO.slice(0, pre)}</span><span id="dig"><span id="digc"><b>${antes.slice(pre)}</b><b>${ANO.slice(pre)}</b></span></span></div>
<div id="brilho"><span>${ANO}</span></div>
<i id="tlinha"></i>
<div id="tsub">${AB.sub.map((x, k) => `<div id="ts${k}">${esc(x)}</div>`).join('')}</div>
<div id="gancho" style="font-size:${tamGancho}px">${AB.gancho.map((x, k) => `<div>${palavras(x).map((w, j) => `<span id="gw${k}_${j}">${esc(w)}</span>`).join(' ')}</div>`).join('')}</div>
<div id="vin" style="font-size:${tamVin}px">${palavras(AB.vinheta).map((w, j) => `<span id="vw${j}">${esc(w)}</span>`).join(' ')}</div>
</div>`);
  vis('#titulo', 0, T.mergulho + 0.65);
  tw('#ano', { y: 60, scale: 1.06, opacity: 0 }, { y: 60, scale: 1.0, opacity: 1, duration: 0.5, ease: 'sine.out' }, 0.05);
  tw('#digc', { yPercent: 0 }, { yPercent: -50, duration: 0.5, ease: 'power2.inOut' }, T.ano);
  som(T.ano, 'brilhos', -27);
  to('#ano', { y: 0, duration: 0.5, ease: 'power2.inOut' }, T.ano + 0.3);
  tw('#tl1', { clipPath: 'inset(0% 50% 0% 50%)', opacity: 0 }, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.5, ease: 'power2.out' }, T.ano + 0.35);
  tw('#tlinha', { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, T.ano + 0.45);
  AB.sub.forEach((_, k) => tw(`#ts${k}`, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power2.inOut' }, T.ano + 0.5 + k * 0.35));
  const tg = 4.5 * BT, tv = 6.5 * BT;
  AB.gancho.forEach((x, k) => palavras(x).forEach((_, j) => tw(`#gw${k}_${j}`, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, tg + (k * 3 + j) * 0.08)));
  palavras(AB.vinheta).forEach((_, j) => tw(`#vw${j}`, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.28, ease: 'sine.out' }, tv + j * 0.07));
  som(tg, 'tique', -30);
  vis('#brilho', T.mergulho - 0.55, T.mergulho + 0.35);
  tw('#brilho', { clipPath: 'polygon(-30% 0%,-12% 0%,-32% 100%,-50% 100%)' }, { clipPath: 'polygon(130% 0%,148% 0%,128% 100%,110% 100%)', duration: 0.85, ease: 'sine.inOut' }, T.mergulho - 0.55);
  to('#titulo', { scale: 2.2, opacity: 0, duration: 0.55, ease: 'power2.in' }, T.mergulho);
  return { capa: tv + 0.9 };
}

// ---------------------------------------------------------------- planos
function midia(p) {
  if (p.tipo === 'foto') return `<img class="m" src="${p.midia.src}" alt="">`;
  if (p.tipo === 'video') return `<video id="${p.id}_v" class="m" data-start="${f(p.w0)}" data-duration="${f(p.w1 - p.w0)}" data-track-index="${trilha++}" src="${p.midia.src}" muted playsinline></video>`;
  if (p.tipo === 'fecho') return fechoMidia();
  if (p.tipo === 'chamada') return chamadaMidia();
  return '';
}

function camera(p) {
  if (p.tipo !== 'foto' && p.tipo !== 'video') return;
  // zoom: um número (tamanho no fim do plano) ou [início, fim], para o plano já começar ampliado
  const z = p.zoom, padrao = p.tipo === 'foto' ? 1.06 : 1.03;
  const s = Array.isArray(z) ? z.map(Number) : [1, z !== undefined ? Number(z) : padrao];
  if (s.length !== 2 || !s.every(v => Number.isFinite(v) && v > 0)) falha(`O zoom do plano ${p.id} (${p.arquivo}) precisa ser um número, como 1.06, ou dois números, como [1.3, 1.34].`);
  p.cam = { o: p.foco || [540, 860], s };
  const sel = `#${p.id}_z`, c = p.cam;
  st(sel, { transformOrigin: `${c.o[0]}px ${c.o[1]}px` }, 0);
  tw(sel, { scale: c.s[0] }, { scale: c.s[1], duration: p.w1 - p.w0, ease: 'none' }, p.w0);
}

function clarao(k, a, sobe, desce) {
  H.push(`<div class="clarao" id="cl${k}"></div>`);
  visD(`#cl${k}`, a, desce + 0.75);
  tw(`#cl${k}`, { opacity: 0 }, { opacity: 1, duration: sobe, ease: 'sine.in' }, a);
  to(`#cl${k}`, { opacity: 0, duration: 0.7, ease: 'sine.out' }, desce);
}

// ---------------------------------------------------------------- efeitos de troca de cena
const FX = {
  corte() {},
  mural() {},
  // varredura de luz quente; a troca acontece no ponto mais claro
  luz(A, Bp, tt, k) {
    H.push(`<div class="luzf" id="lf${k}"></div><div class="luz" id="lz${k}"></div>`);
    visD(`#lz${k}`, tt - 0.4, tt + 0.45); visD(`#lf${k}`, tt - 0.3, tt + 0.5);
    tw(`#lz${k}`, { x: -1500 }, { x: 1500, duration: 0.85, ease: 'sine.inOut' }, tt - 0.4);
    tw(`#lf${k}`, { opacity: 0 }, { opacity: 0.93, duration: 0.29, ease: 'sine.in' }, tt - 0.3);
    to(`#lf${k}`, { opacity: 0, duration: 0.5, ease: 'sine.out' }, tt);
    som(tt - 0.45, 'whoosh_longo', -28);
  },
  // mergulho no reflexo da lente e clarão branco que revela o seguinte
  lente(A, Bp, tt, k) {
    const d = Math.min(1.5 * BT, 0.9);
    st(`#${A.id}_t`, { transformOrigin: `${ponto(A)[0]}px ${ponto(A)[1]}px` }, 0);
    tw(`#${A.id}_t`, { scale: 1 }, { scale: 6, duration: d, ease: 'power2.in' }, tt - d);
    tw(`#${A.id}`, { filter: 'blur(0px)' }, { filter: 'blur(8px)', duration: 0.4, ease: 'sine.in' }, tt - d + 0.3);
    clarao(k, tt - d + 0.35, 0.42, tt + 0.05);
    tw(`#${Bp.id}`, { filter: 'brightness(1.8) saturate(0.75)' }, { filter: 'brightness(1) saturate(1)', duration: 1.0, ease: 'sine.out' }, tt);
    som(tt - d, 'swoosh_grave', -26); som(tt - 0.1, 'clarao', -24);
  },
  // a câmera corre para a luz, o clarão toma a tela e abre na cena seguinte
  clarao(A, Bp, tt, k) {
    const d = 0.75;
    st(`#${A.id}_t`, { transformOrigin: `${ponto(A)[0]}px ${ponto(A)[1]}px` }, 0);
    tw(`#${A.id}_t`, { scale: 1 }, { scale: 2.2, duration: d, ease: 'power2.in' }, tt - d);
    clarao(k, tt - 0.45, 0.4, tt + 0.05);
    tw(`#${Bp.id}`, { filter: 'brightness(1.7) saturate(0.8)' }, { filter: 'brightness(1) saturate(1)', duration: 0.9, ease: 'sine.out' }, tt);
    som(tt - 0.3, 'clarao', -24);
  },
  // um painel claro e desfocado passa na frente da lente e, por baixo dele, a cena troca
  passa(A, Bp, tt, k) {
    H.push(`<div class="passa" id="ps${k}"><div class="pl">${'<i></i>'.repeat(22)}</div></div>`);
    visD(`#ps${k}`, tt - 0.4, tt + 0.4);
    tw(`#ps${k}`, { x: 1950, rotation: 8 }, { x: -2100, rotation: 3, duration: 0.8, ease: 'sine.inOut' }, tt - 0.4);
    som(tt - 0.4, 'whoosh', -27); som(tt - 0.1, 'papel', -29);
  },
  // virada de página: o plano anterior gira para longe da câmera e revela o seguinte por baixo
  vira(A, Bp, tt, k) {
    const d = 0.8;
    st(`#${A.id}`, { zIndex: Bp.z + 1, transformOrigin: '0% 50%', transformPerspective: 2600 }, 0);
    tw(`#${A.id}`, { rotationY: 0 }, { rotationY: 100, duration: d, ease: 'power2.in' }, tt - d);
    filho(A, `<i class="sombrap" id="sp${k}"></i>`);
    tw(`#sp${k}`, { opacity: 0 }, { opacity: 0.85, duration: d, ease: 'power2.in' }, tt - d);
    filho(Bp, `<i class="sombrab" id="sb${k}"></i>`);
    tw(`#sb${k}`, { opacity: 0.75 }, { opacity: 0, duration: d + 0.9, ease: 'sine.out' }, tt - d);
    som(tt - d, 'virar', -21); som(tt - d + 0.12, 'papel', -25);
  },
  // mergulho de zoom: a câmera entra num ponto do plano anterior e sai de dentro dele no seguinte
  mergulho(A, Bp, tt, k) {
    const d = 0.75, e = Bp.ent.escala || 5;
    st(`#${A.id}_t`, { transformOrigin: `${ponto(A)[0]}px ${ponto(A)[1]}px` }, 0);
    tw(`#${A.id}_t`, { scale: 1 }, { scale: e, duration: d, ease: 'power3.in' }, tt - d);
    tw(`#${A.id}`, { filter: 'blur(0px)' }, { filter: 'blur(7px)', duration: 0.3, ease: 'sine.in' }, tt - 0.3);
    tw(`#${Bp.id}`, { opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.45, ease: 'sine.out' }, tt - 0.2);
    st(`#${Bp.id}_t`, { transformOrigin: '540px 960px' }, 0);
    tw(`#${Bp.id}_t`, { scale: 1.35 }, { scale: 1, duration: 0.7, ease: 'power3.out' }, tt - 0.2);
    som(tt - d, 'whoosh_longo', -27);
  },
  // giro rápido de câmera: o anterior sai para a esquerda borrado e o seguinte entra pela direita
  giro(A, Bp, tt, k) {
    const d = 0.22;
    tw(`#${A.id}_t`, { x: 0 }, { x: -1080, duration: 2 * d, ease: 'power3.inOut' }, tt - d);
    tw(`#${Bp.id}_t`, { x: 1080 }, { x: 0, duration: 2 * d, ease: 'power3.inOut' }, tt - d);
    st(`#${Bp.id}`, { backgroundColor: `rgba(${RGB.fundo},0)` }, 0);
    st(`#${A.id}`, { filter: 'url(#mbx)' }, tt - 0.13); st(`#${Bp.id}`, { filter: 'url(#mbx)' }, tt - 0.13);
    st(`#${A.id}`, { filter: 'none' }, tt + 0.13); st(`#${Bp.id}`, { filter: 'none' }, tt + 0.13);
    som(tt - 0.2, 'whoosh_duplo', -26);
  },
  // mudança de foco: o anterior perde o foco e o seguinte entra desfocado e ganha nitidez
  foco(A, Bp, tt, k) {
    tw(`#${A.id}`, { filter: 'blur(0px) brightness(1)' }, { filter: 'blur(16px) brightness(1.15)', duration: 0.42, ease: 'sine.in' }, tt - 0.4);
    tw(`#${Bp.id}`, { opacity: 0, filter: 'blur(16px) brightness(1.15)' }, { opacity: 1, filter: 'blur(16px) brightness(1.15)', duration: 0.15, ease: 'none' }, tt - 0.16);
    to(`#${Bp.id}`, { filter: 'blur(0px) brightness(1)', duration: 0.5, ease: 'sine.out' }, tt);
    som(tt - 0.3, 'brilhos', -30);
  },
  // vidro embaçado: a névoa cobre o plano e uma janela limpa se abre no meio, já no seguinte
  nevoa(A, Bp, tt, k) {
    filho(A, `<i class="nevoa" id="nv${k}"></i>`);
    tw(`#nv${k}`, { opacity: 0 }, { opacity: 0.85, duration: 0.55, ease: 'sine.in' }, tt - 0.7);
    to(`#nv${k}`, { opacity: 0, duration: 0.3, ease: 'sine.out' }, tt + 0.3);
    tw(`#${A.id}`, { filter: 'blur(0px)' }, { filter: 'blur(7px)', duration: 0.55, ease: 'sine.in' }, tt - 0.7);
    tw(`#${Bp.id}`, { '--r': '0px' }, { '--r': '1500px', duration: 0.75, ease: 'power2.inOut' }, tt - 0.14);
    st(`#${Bp.id}`, { '--r': '3000px' }, tt + 0.62);
    som(tt - 0.6, 'whoosh_longo', -29);
  },
  // flash de câmera fotográfica no corte
  flash(A, Bp, tt, k) {
    H.push(`<div class="flashf" id="fl${k}"></div>`);
    visD(`#fl${k}`, tt - 0.05, tt + 0.35);
    tw(`#fl${k}`, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, tt - 0.05);
    to(`#fl${k}`, { opacity: 0, duration: 0.3, ease: 'sine.out' }, tt);
    st(`#${Bp.id}_t`, { transformOrigin: '540px 960px' }, 0);
    tw(`#${Bp.id}_t`, { scale: 1.06 }, { scale: 1, duration: 0.5, ease: 'power2.out' }, tt);
    som(tt - 0.05, 'clique', -24);
  },
  // televisão: a imagem se fecha numa linha de luz e a seguinte se abre dela
  tv(A, Bp, tt, k) {
    st(`#${A.id}`, { transformOrigin: '50% 50%' }, 0); st(`#${Bp.id}`, { transformOrigin: '50% 50%' }, 0);
    tw(`#${A.id}`, { scaleY: 1, scaleX: 1, filter: 'brightness(1)' }, { scaleY: 0.004, scaleX: 1.08, filter: 'brightness(2.2)', duration: 0.24, ease: 'power3.in' }, tt - 0.24);
    tw(`#${Bp.id}`, { scaleY: 0.004, scaleX: 1.08, filter: 'brightness(2.2)' }, { scaleY: 1, scaleX: 1, filter: 'brightness(1)', duration: 0.28, ease: 'power3.out' }, tt);
    H.push(`<div class="linhatv" id="tv${k}"></div>`);
    visD(`#tv${k}`, tt - 0.06, tt + 0.12);
    tw(`#tv${k}`, { scaleX: 0.2, opacity: 1 }, { scaleX: 1.2, opacity: 0, duration: 0.18, ease: 'sine.out' }, tt - 0.06);
    som(tt - 0.2, 'risco', -30);
  },
};

// ---------------------------------------------------------------- fecho: o mural de volta, a contagem e a revelação
function fechoMidia() {
  const c = FE.contador && Number(FE.contador.numero) >= 0 ? FE.contador : null;
  let num = '';
  if (c) {
    const s = String(Math.round(Number(c.numero)));
    const cols = [...s].map((d, j) => {
      const voltas = j === 0 || s.length === 1 ? 0 : 1;
      const fita = [...Array(voltas * 10).keys()].map(x => x % 10).concat([...Array(Number(d) + 1).keys()]);
      return `<span class="col"><span id="nc${j}">${fita.map(x => `<b>${x}</b>`).join('')}</span></span>`;
    }).join('');
    num = `<div id="numero"><div id="nant">${esc(c.antes || '')}</div><div id="nn">${cols}</div><div id="ndep">${esc(c.depois || '')}</div></div>`;
  }
  const tamRb = cabe(FE.destaque, 112, 860, 0.74);
  return `${mural('mfi', PREP.centroFecho)}
<div id="fvela"></div>
${num}
<div id="rev"><div id="ra">${palavras(FE.frase).map((w, j) => `<span id="raw${j}">${esc(w)}</span>`).join(' ')}</div>
<div id="rb" style="font-size:${tamRb}px">${FE.destaque.map((x, k) => `<div id="rb${k}">${esc(x)}</div>`).join('')}</div>
<div id="rc">${esc(FE.assinatura)}</div></div>`;
}

function fecho(p) {
  const t0 = p.t0, tr = T.rev;
  st('#mfi', { x: 98, y: -168, scale: 6, rotation: 0 }, 0);
  to('#mfi', { x: 0, y: 0, scale: 1.04, rotation: -7, duration: 1.0, ease: 'power2.inOut' }, t0);
  st('#mfic', { borderRadius: '0px' }, 0);
  to('#mfic', { borderRadius: '10px', duration: 0.6, ease: 'sine.out' }, t0 + 0.4);
  to('#mfi', { scale: 1.1, rotation: -6, duration: p.t1 - t0 - 1.0, ease: 'none' }, t0 + 1.0);
  som(t0, 'whoosh_longo', -27);
  tw('#fvela', { opacity: 0 }, { opacity: 0.86, duration: 0.5, ease: 'sine.out' }, t0 + 0.6);
  const c = FE.contador && Number(FE.contador.numero) >= 0 ? FE.contador : null;
  if (c) {
    const s = String(Math.round(Number(c.numero)));
    tw('#numero', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' }, t0 + 0.7);
    [...s].forEach((d, j) => {
      const voltas = j === 0 || s.length === 1 ? 0 : 1, L = voltas * 10 + Number(d) + 1;
      tw(`#nc${j}`, { yPercent: 0 }, { yPercent: -100 * (L - 1) / L, duration: 0.9, ease: 'power2.out' }, t0 + 0.75);
    });
    [0, 0.11, 0.22, 0.36, 0.54].forEach(d => som(t0 + 0.75 + d, 'tique', -31));
    to('#numero', { opacity: 0, y: -120, duration: 0.4, ease: 'power2.in' }, tr - 0.45);
  }
  to('#fvela', { opacity: 0.93, duration: 0.5, ease: 'sine.inOut' }, tr - 0.45);
  palavras(FE.frase).forEach((_, j) => tw(`#raw${j}`, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.28, ease: 'sine.out' }, tr - 0.2 + j * 0.09));
  const ac = G.acento;
  FE.destaque.forEach((_, k) => tw(`#rb${k}`, { opacity: 0, scale: 1.25, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.45, ease: 'power3.out' }, ac - 0.05 + k * 0.17));
  if (FE.assinatura) tw('#rc', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.35, ease: 'sine.out' }, ac + 0.75);
  som(ac - 0.05, 'boom', -24); if (FE.assinatura) som(ac + 0.75, 'pop', -32);
}

// ---------------------------------------------------------------- chamada para ação
function chamadaMidia() {
  const fim = [].concat(CH.final || []);
  const tamPal = cabe(CH.palavra, 72, 760, 0.78);
  const tamFim = cabe(fim, 92, 860, 0.74);
  return `<div class="cena pfundo"></div>
<div id="pa">${esc(CH.acima)}</div>
<div id="caixa"><span id="digita" style="font-size:${tamPal}px">${[...String(CH.palavra)].map((ch, j) => `<span id="pl${j}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}</span><i id="cursor"></i></div>
<div id="pb">${palavras(CH.abaixo).map((w, j) => `<span id="pbw${j}">${esc(w)}</span>`).join(' ')}</div>
<div id="pc" style="font-size:${tamFim}px">${fim.map((x, k) => `<div id="pc${k}">${esc(x)}</div>`).join('')}</div>`;
}

function chamada(p) {
  const t0 = p.t0;
  tw('#pa', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.35, ease: 'sine.out' }, t0 + 0.05);
  tw('#caixa', { opacity: 0, scaleX: 0.6 }, { opacity: 1, scaleX: 1, duration: 0.35, ease: 'power3.out' }, t0 + 0.12);
  [...String(CH.palavra)].forEach((_, j) => { st(`#pl${j}`, { opacity: 0 }, 0); st(`#pl${j}`, { opacity: 1 }, t0 + 0.35 + j * 0.06); if (j % 3 === 0) som(t0 + 0.35 + j * 0.06, 'tecla', -30); });
  for (let k = 0; k < Math.floor(U / 0.4); k++) st('#cursor', { opacity: k % 2 ? 0 : 1 }, t0 + k * 0.4);
  palavras(CH.abaixo).forEach((_, j) => tw(`#pbw${j}`, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.25, ease: 'sine.out' }, t0 + 1.25 + j * 0.07));
  const ac = t0 + 0.5 * U;
  [].concat(CH.final || []).forEach((_, k) => tw(`#pc${k}`, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, ac - 0.05 + k * 0.3));
  som(ac - 0.05, 'impacto', -26);
}

// ---------------------------------------------------------------- monta os planos e as trocas
function planos() {
  P.forEach((p, k) => {
    const A = P[k - 1];
    const jan = p.ent.tipo === 'nevoa' ? ' janela" style="--r:3000px;z-index:' : '" style="z-index:';
    IDX[p.id] = H.length;
    H.push(`<div class="cena plano${jan}${p.z}" id="${p.id}"><div class="cena solto" id="${p.id}_t"><div class="cena solto" id="${p.id}_z">${midia(p)}</div></div></div>`);
    vis(`#${p.id}`, p.w0, p.w1);
    camera(p);
    if (p.ent.tipo === 'mural') tw(`#${p.id}`, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'none' }, p.w0);
    if (A) FX[p.ent.tipo](A, p, p.t0, k);
    if (p.tipo === 'fecho') fecho(p);
    if (p.tipo === 'chamada') chamada(p);
  });
}

// ---------------------------------------------------------------- pacote de telejornal: selo, tarja, legenda, faixa e régua
function pacote() {
  const RW = 860, slot = RW / 12, a = T.jan, z = T.fimMeses;
  const rm = SIGLAS.map((m, k) => `<span class="rm" style="left:${(k * slot).toFixed(1)}px;width:${slot.toFixed(1)}px">${m}</span><span class="rm aceso" id="ra${k}" style="left:${(k * slot).toFixed(1)}px;width:${slot.toFixed(1)}px">${m}</span>`).join('');
  const manchetes = G.blocos.map(b => b.cfg.manchete).filter(Boolean).concat(cfg.manchetes_extras || []);
  const tk = manchetes.map(x => `<span>${esc(x)}</span><b>&#9670;</b>`).join('');
  H.push(`<div id="bug"><i></i>${esc(cfg.selo || 'RETROSPECTIVA ' + ANO)}</div>
<div id="ticker"><div class="rot">${esc(cfg.rotulo_manchetes || 'MANCHETES')}</div><div class="janela"><div id="corre">${tk}${tk}</div></div></div>
<div id="regua"><div class="rbase" id="rbase"></div><div class="rfill" id="rfill"></div><i id="rdot"></i>${rm}</div>`);
  const r0 = Math.min(2.2, a - 0.5);
  vis('#bug', a, z + 0.5); vis('#ticker', a, z + 0.5); vis('#regua', r0, z + 0.5);
  tw('#bug', { x: -460 }, { x: 0, duration: 0.5, ease: 'power2.out' }, a + 0.1);
  tw('#ticker', { y: 160 }, { y: 0, duration: 0.5, ease: 'power2.out' }, a + 0.2);
  tw('#corre', { xPercent: 0 }, { xPercent: -50, duration: z - a, ease: 'none' }, a + 0.2);
  tw('#regua', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'sine.out' }, r0);
  tw('#rbase', { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, r0);
  to('#bug', { x: -460, duration: 0.4, ease: 'power2.in' }, z);
  to('#ticker', { y: 160, duration: 0.4, ease: 'power2.in' }, z);
  to('#regua', { opacity: 0, y: 24, duration: 0.4, ease: 'sine.in' }, z);
  SIGLAS.forEach((_, k) => st(`#ra${k}`, { opacity: 0 }, 0));
  st('#rdot', { x: 0.5 * slot, opacity: 0 }, 0);
  st('#rfill', { scaleX: 0 }, 0);
  let acesos = [];
  G.blocos.forEach(b => {
    const ms = mesesDoBloco(b), tm = b.t0 + 0.3;
    if (ms.length) {
      acesos.forEach(k => st(`#ra${k}`, { opacity: 0 }, tm));
      acesos = ms.map(m => m - 1);
      acesos.forEach(k => st(`#ra${k}`, { opacity: 1 }, tm));
      const meio = (ms[0] - 1 + ms[ms.length - 1] - 1) / 2;
      to('#rdot', { x: (meio + 0.5) * slot, opacity: 1, duration: 0.6, ease: 'power2.inOut' }, tm);
      to('#rfill', { scaleX: (meio + 0.5) / 12, duration: 0.6, ease: 'power2.inOut' }, tm);
    }
    if (b.cfg.tarja !== false && (b.cfg.nome || b.cfg.fala)) tarja('t' + (b.k + 1), b.cfg, b.t0 + 0.3, b.t1 - 0.35);
  });
}

function tarja(id, d, a, b) {
  const pal = palavras(d.fala);
  const tamNome = cabe(d.nome || '', 82, 834, 0.76);
  const tamFala = String(d.fala || '').length > 75 ? 34 : 40;
  H.push(`<div class="tarja" id="${id}"><i class="tb" id="${id}b"></i><div class="tn" style="font-size:${tamNome}px"><span id="${id}n">${esc(d.nome)}</span></div>${d.tema ? `<div class="tt"><span id="${id}t">${esc(d.tema)}</span></div>` : ''}</div>
<div class="leg" id="${id}l" style="font-size:${tamFala}px">${pal.map((w, k) => `<span id="${id}w${k}">${esc(w)}</span>`).join(' ')}</div>`);
  vis('#' + id, a, b + 0.4); vis(`#${id}l`, a, b + 0.4);
  tw(`#${id}b`, { scaleY: 0 }, { scaleY: 1, duration: 0.3, ease: 'power2.out' }, a);
  tw(`#${id}n`, { xPercent: -105 }, { xPercent: 0, duration: 0.55, ease: 'power2.out' }, a + 0.1);
  if (d.tema) tw(`#${id}t`, { xPercent: -105 }, { xPercent: 0, duration: 0.45, ease: 'power2.out' }, a + 0.35);
  pal.forEach((_, k) => tw(`#${id}w${k}`, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.22, ease: 'sine.out' }, a + 0.3 + k * 0.065));
  to('#' + id, { opacity: 0, x: -40, duration: 0.35, ease: 'sine.in' }, b);
  to(`#${id}l`, { opacity: 0, duration: 0.35, ease: 'none' }, b);
  const leitura = pal.length * 0.3 + 0.6;
  if (leitura > b - a) aviso(`a frase de ${d.nome || 'um mês'} tem ${pal.length} palavras e fica ${(b - a).toFixed(1)} s na tela; para ler com calma, encurte ou aumente a duração do mês.`);
}

// ---------------------------------------------------------------- CSS (área segura: textos entre x 80 e 940, y 250 e 1500)
const CSS = `
@font-face{font-family:'Montserrat';src:url('fontes/Montserrat.woff2') format('woff2');font-weight:100 900}
@font-face{font-family:'Inter';src:url('fontes/Inter.ttf') format('truetype');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:${COR.fundo};color:${COR.texto};font-family:'Montserrat',sans-serif}
#main{position:relative;width:1080px;height:1920px;overflow:hidden;background:${COR.fundo}}
.cena{position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden}
.plano{background:${COR.fundo}}
.plano.janela{-webkit-mask-image:radial-gradient(circle at 50% 46%,#000 calc(var(--r) - 260px),transparent var(--r));mask-image:radial-gradient(circle at 50% 46%,#000 calc(var(--r) - 260px),transparent var(--r))}
.solto{overflow:visible}
.m{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block}
#fundo{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,rgba(${RGB.painel},1) 0%,${COR.fundo} 100%);z-index:1}
.mural{position:absolute;left:-40px;top:296px;width:1160px;height:1328px;transform-origin:482px 832px}
#mab{z-index:5}
.tile{position:absolute;width:180px;height:320px;border-radius:10px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.55);background:${COR.painel}}
.mabt img,.mfit img{filter:saturate(.85)}
.tjb{position:absolute;inset:0;border:5px solid ${COR.destaque_claro};border-radius:10px;box-shadow:inset 0 0 30px rgba(${RGB.destaque_claro},.6);opacity:0}
#mvela{position:absolute;inset:0;z-index:48;opacity:0;background:radial-gradient(ellipse 85% 46% at 50% 44%,rgba(${RGB.fundo},.9) 0%,rgba(${RGB.fundo},.66) 58%,rgba(${RGB.fundo},.15) 100%)}
#titulo{position:absolute;left:0;top:0;width:1080px;height:1920px;z-index:50;transform-origin:510px 760px}
#tl1{position:absolute;left:80px;top:400px;width:860px;text-align:center;font-weight:800;line-height:1;font-family:'Montserrat';letter-spacing:14px;color:${COR.texto};text-shadow:0 6px 30px rgba(0,0,0,.6);white-space:nowrap}
#ano,#brilho{position:absolute;left:80px;top:490px;width:860px;text-align:center;font:900 300px/1 'Montserrat';white-space:nowrap}
#ano{color:${COR.texto};text-shadow:0 10px 50px rgba(${RGB.destaque},.45)}
#dig{display:inline-block;height:300px;overflow:hidden;vertical-align:top}
#digc{display:flex;flex-direction:column}
#digc b{display:block;height:300px;font-weight:900}
#brilho{color:transparent}
#brilho span{background:linear-gradient(100deg,#FFFFFF 0%,#FFFFFF 30%,${COR.destaque_claro} 60%,#FFFFFF 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
#tlinha{position:absolute;left:310px;top:808px;width:400px;height:5px;background:${COR.destaque};border-radius:3px}
#tsub{position:absolute;left:80px;top:832px;width:860px;text-align:center;font:800 42px/1.25 'Inter';letter-spacing:3px;color:${COR.destaque_claro}}
#gancho{position:absolute;left:80px;top:${AB.sub.length ? 1010 : 900}px;width:860px;text-align:center;font-weight:900;line-height:1.08;font-family:'Montserrat';color:${COR.texto};text-shadow:0 6px 30px rgba(0,0,0,.75)}
#gancho span,#vin span,.leg span,#ra span,#pb span{display:inline-block}
#vin{position:absolute;left:100px;top:${AB.sub.length ? 1272 : 1162}px;width:820px;text-align:center;font-style:italic;font-weight:700;line-height:1.2;font-family:'Inter';color:${COR.destaque_claro};text-shadow:0 3px 14px rgba(0,0,0,.85)}
.clarao{display:none;position:absolute;inset:0;z-index:70;background:radial-gradient(circle at 42% 42%,#FFFFFF 0%,#FFF4E2 40%,#FBD3A4 100%)}
.vaz{display:none;opacity:0;position:absolute;left:-260px;top:160px;width:1600px;height:1600px;border-radius:50%;z-index:75;mix-blend-mode:screen;background:radial-gradient(circle,rgba(${RGB.destaque_claro},.85) 0%,rgba(${RGB.destaque},.35) 38%,rgba(${RGB.destaque},0) 70%)}
.luzf{display:none;position:absolute;inset:0;z-index:72;background:radial-gradient(ellipse at 50% 45%,#FFF8EC 0%,#FFE3BC 55%,#F7B77A 100%)}
.luz{display:none;position:absolute;left:-200px;top:-300px;width:1480px;height:2520px;z-index:73;mix-blend-mode:screen;transform:rotate(14deg);background:linear-gradient(90deg,rgba(255,200,140,0) 0%,rgba(255,214,160,.65) 35%,rgba(255,250,240,1) 50%,rgba(255,214,160,.65) 65%,rgba(255,200,140,0) 100%)}
.passa{display:none;position:absolute;left:-560px;top:-400px;width:2200px;height:2700px;z-index:74;background:linear-gradient(160deg,#EFE8DA 0%,#DCD2C0 100%);filter:blur(14px) brightness(.8);box-shadow:-60px 0 120px rgba(0,0,0,.6)}
.passa .pl{position:absolute;left:420px;top:300px;width:1380px}
.passa .pl i{display:block;height:48px;margin-bottom:46px;background:#1E1A16;opacity:.75;border-radius:6px}
.passa .pl i:nth-child(4n){width:62%}
.sombrap{position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.25) 55%,rgba(0,0,0,.85) 100%);pointer-events:none}
.sombrab{position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.7) 0%,rgba(0,0,0,0) 75%)}
.flashf{display:none;position:absolute;inset:0;z-index:76;background:#FFFDF8}
.nevoa{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 46%,rgba(235,242,248,.82) 0%,rgba(220,232,242,.92) 60%,rgba(205,220,235,.97) 100%)}
.linhatv{display:none;position:absolute;left:0;top:954px;width:1080px;height:12px;z-index:77;background:#fff;box-shadow:0 0 40px 12px rgba(255,240,220,.9);border-radius:6px}
#fvela{position:absolute;inset:0;background:radial-gradient(ellipse 90% 55% at 50% 46%,rgba(${RGB.fundo},.94) 0%,rgba(${RGB.fundo},.75) 60%,rgba(${RGB.fundo},.35) 100%)}
#numero{position:absolute;left:80px;top:560px;width:860px;text-align:center;transform-origin:430px 300px}
#nant{font:800 50px/1 'Inter';letter-spacing:10px;color:${COR.destaque_claro}}
#nn{margin-top:18px;height:330px;font:900 330px/1 'Montserrat';color:${COR.texto};text-shadow:0 10px 50px rgba(${RGB.destaque},.45);display:flex;justify-content:center}
#nn .col{display:inline-block;height:330px;overflow:hidden}
#nn .col>span{display:flex;flex-direction:column}
#nn b{display:block;height:330px;font-weight:900}
#ndep{margin-top:22px;font:800 50px/1 'Inter';letter-spacing:6px;color:${COR.texto}}
#rev{position:absolute;left:80px;top:0;width:860px;height:1920px}
#ra{position:absolute;left:0;top:520px;width:860px;text-align:center;font:700 52px/1.22 'Inter';color:${COR.texto};text-shadow:0 3px 18px rgba(0,0,0,.85)}
#rb{position:absolute;left:0;top:760px;width:860px;text-align:center;font-weight:900;line-height:1.04;font-family:'Montserrat';color:${COR.destaque_claro};text-shadow:0 10px 60px rgba(${RGB.destaque},.55)}
#rb div{transform-origin:50% 50%}
#rc{position:absolute;left:0;top:1080px;width:860px;text-align:center;font:800 50px/1.15 'Inter';color:${COR.texto};letter-spacing:1px}
.pfundo{background:radial-gradient(ellipse at 50% 38%,rgba(${RGB.painel},1) 0%,${COR.fundo} 100%)}
#pa{position:absolute;left:80px;top:520px;width:860px;text-align:center;font:800 60px/1 'Inter';color:${COR.texto}}
#caixa{position:absolute;left:110px;top:620px;width:800px;height:150px;border:4px solid ${COR.destaque_claro};border-radius:75px;background:rgba(${RGB.fundo},.6);box-shadow:0 0 50px rgba(${RGB.destaque_claro},.35);display:flex;align-items:center;justify-content:center;gap:6px}
#digita{font-weight:900;line-height:1;font-family:'Montserrat';letter-spacing:2px;color:${COR.texto};white-space:nowrap}
#cursor{display:inline-block;width:6px;height:78px;background:${COR.destaque_claro}}
#pb{position:absolute;left:100px;top:810px;width:820px;text-align:center;font:700 46px/1.22 'Inter';color:${COR.texto}}
#pc{position:absolute;left:80px;top:1060px;width:860px;text-align:center;font-weight:900;line-height:1.08;font-family:'Montserrat'}
#pc0{color:${COR.texto}}
#pc1{color:${COR.destaque};text-shadow:0 8px 40px rgba(${RGB.destaque},.45)}
#bug{position:absolute;left:80px;top:262px;height:46px;padding:0 18px 0 14px;display:flex;align-items:center;gap:12px;background:rgba(${RGB.painel},.82);border-left:6px solid ${COR.destaque};font:800 22px/1 'Montserrat';letter-spacing:3px;z-index:80;white-space:nowrap}
#bug i{width:12px;height:12px;border-radius:50%;background:${COR.destaque};box-shadow:0 0 12px ${COR.destaque}}
.tarja{position:absolute;left:80px;top:1060px;z-index:80}
.tb{position:absolute;left:0;top:0;width:10px;height:136px;background:${COR.destaque};transform-origin:50% 0%}
.tn{position:absolute;left:26px;top:-10px;padding:10px 30px 16px 0;overflow:hidden;font-weight:900;line-height:1;font-family:'Montserrat';color:${COR.texto};white-space:nowrap;text-shadow:0 6px 24px rgba(0,0,0,.65)}
.tn span,.tt span{display:inline-block}
.tt{position:absolute;left:26px;top:92px;overflow:hidden;padding:7px 14px 6px;background:${COR.destaque};font:800 30px/1 'Inter';letter-spacing:3px;color:#fff;white-space:nowrap}
.leg{position:absolute;left:80px;top:1216px;width:860px;font-weight:700;line-height:1.15;font-family:'Inter';color:#fff;text-shadow:0 3px 14px rgba(0,0,0,.85),0 0 2px rgba(0,0,0,.9);z-index:80}
#ticker{position:absolute;left:80px;top:1356px;width:860px;height:52px;display:flex;z-index:80;background:rgba(${RGB.painel},.9)}
#ticker .rot{flex:0 0 auto;padding:0 16px;display:flex;align-items:center;background:${COR.destaque};font:900 22px/1 'Montserrat';letter-spacing:3px}
#ticker .janela{position:relative;flex:1;overflow:hidden}
#corre{position:absolute;left:0;top:0;height:52px;display:flex;align-items:center;white-space:nowrap;font:700 24px/1 'Inter';letter-spacing:1px}
#corre span{padding:0 18px}
#corre b{color:${COR.destaque_claro};font-size:16px}
#regua{position:absolute;left:80px;top:1418px;width:860px;height:76px;z-index:80;background:rgba(${RGB.fundo},.62);border-radius:6px}
.rbase{position:absolute;left:0;top:52px;width:860px;height:3px;background:rgba(${RGB.texto},.28);transform-origin:0% 50%}
.rfill{position:absolute;left:0;top:51px;width:860px;height:5px;background:${COR.destaque};transform-origin:0% 50%;border-radius:3px}
#rdot{position:absolute;left:-9px;top:44px;width:18px;height:18px;border-radius:50%;background:${COR.destaque_claro};box-shadow:0 0 14px ${COR.destaque_claro}}
.rm{position:absolute;top:12px;text-align:center;font:700 21px/1 'Montserrat';letter-spacing:1px;color:rgba(${RGB.texto},.5)}
.rm.aceso{color:${COR.destaque_claro};font-weight:900}
#vinheta{position:absolute;inset:0;z-index:90;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 52%,rgba(6,5,14,.55) 100%),linear-gradient(180deg,rgba(6,5,14,.35) 0%,rgba(6,5,14,0) 18%,rgba(6,5,14,0) 52%,rgba(6,5,14,.55) 100%)}
#grao{position:absolute;left:-420px;top:-420px;width:1920px;height:2760px;z-index:95;opacity:.16;background:url('grao.svg') repeat;background-size:480px 480px;pointer-events:none}
#negro{position:absolute;inset:0;z-index:99;background:#000;opacity:0}
`;

// ---------------------------------------------------------------- grava tudo
acabamento();
const { capa } = abertura();
planos();
pacote();
const ids = [...H.join('\n').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const rep = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
if (rep.length) falha('ids repetidos na página: ' + rep.join(', '));

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Retrospectiva ${esc(ANO)}</title>
<script src="gsap.min.js"></script>
<style>${CSS}</style></head><body>
<svg width="0" height="0" style="position:absolute"><filter id="mbx" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="34 0"/></filter></svg>
<div id="main" data-composition-id="main" data-start="0" data-duration="${f(DUR)}" data-width="1080" data-height="1920">
${H.join('\n')}
</div>
<script>
const tl=gsap.timeline({paused:true});
${TL.join('\n')}
tl.set({},{},${f(DUR)});
window.__timelines=window.__timelines||{};window.__timelines['main']=tl;
</script></body></html>
`;
pasta(VIDEO);
// páginas de parte que sobraram de um render interrompido confundem o HyperFrames
for (const velho of fs.readdirSync(VIDEO).filter(x => /^parte-\d+\.html$/.test(x))) fs.rmSync(path.join(VIDEO, velho), { force: true });
fs.writeFileSync(path.join(VIDEO, 'index.html'), html);
fs.writeFileSync(path.join(VIDEO, 'meta.json'), JSON.stringify({ id: 'main', name: 'retrospectiva', width: 1080, height: 1920, fps: 30 }, null, 2));
fs.writeFileSync(path.join(VIDEO, 'grao.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>');
pasta(path.join(VIDEO, 'fontes'));
for (const fo of ['Montserrat.woff2', 'Inter.ttf']) fs.copyFileSync(path.join(RAIZ, 'fontes', fo), path.join(VIDEO, 'fontes', fo));
const gsapArq = path.join(RAIZ, 'node_modules', 'gsap', 'dist', 'gsap.min.js');
if (!fs.existsSync(gsapArq)) falha('Não achei o gsap. Rode npm install na pasta do kit.');
fs.copyFileSync(gsapArq, path.join(VIDEO, 'gsap.min.js'));

// trilha
let musica = cfg.musica && cfg.musica.arquivo ? noKit(cfg.musica.arquivo) : null;
if (musica && !fs.existsSync(musica)) falha(`A música da configuração não existe: ${cfg.musica.arquivo}`);
if (!musica && G.musica && G.musica.arquivo && fs.existsSync(noKit(G.musica.arquivo))) musica = noKit(G.musica.arquivo);
if (!musica) {
  const dir = path.join(RAIZ, 'musica');
  const l = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => tipoDoArquivo(x) === 'audio') : [];
  if (l.length === 1) musica = path.join(dir, l[0]);
}
if (!musica) aviso('sem música: o vídeo vai sair só com os efeitos sonoros.');
if (musica && G.musica && G.musica.arquivo && noKit(G.musica.arquivo) !== musica) aviso('a medição da batida (trabalho/musica.json) é de outra música. Rode npm run musica de novo.');
if (musica && !G.medido) aviso('a batida da música não foi medida (ou não ficou clara): os cortes seguem o tempo fixo por mês.');
SFX.sort((x, y) => x.t - y.t);
fs.writeFileSync(path.join(TRABALHO, 'sons.json'), JSON.stringify(SFX, null, 1));
const tri = montarTrilha(cfg, G, SFX, musica);

// resumo para o agente
const linhas = P.map(p => `${p.id.padEnd(8)} ${p.t0.toFixed(2).padStart(6)} a ${p.t1.toFixed(2).padStart(6)} s  entrada ${p.ent.tipo.padEnd(9)} ${p.arquivo || p.tipo}`);
const resumo = {
  duracao: Math.round(DUR * 1000) / 1000,
  segundos_por_mes: Math.round(U * 1000) / 1000,
  batida_medida: G.medido,
  musica: musica ? relativo(musica) : null,
  musica_comeca_em: Math.round(G.inicio * 1000) / 1000,
  por_que: G.comoComeca,
  capa_segundo: cfg.capa && cfg.capa.segundo ? Number(cfg.capa.segundo) : Math.round(capa * 100) / 100,
  revelacao: Math.round(G.acento * 100) / 100,
  meses: G.blocos.map(b => ({ nome: b.cfg.nome, ini: Math.round(b.t0 * 100) / 100, fim: Math.round(b.t1 * 100) / 100 })),
};
fs.writeFileSync(path.join(TRABALHO, 'resumo.json'), JSON.stringify(resumo, null, 2));
console.log(linhas.join('\n'));
console.log(`\nVídeo: ${DUR.toFixed(2)} s, ${G.blocos.length} bloco(s) de meses, ${U.toFixed(2)} s por mês${G.medido ? ' (na batida da música)' : ' (tempo fixo)'}.`);
console.log(`Música: ${musica ? relativo(musica) : 'nenhuma'}, começando em ${G.inicio.toFixed(2)} s (${G.comoComeca}).`);
console.log(`Página em video/index.html (${(html.length / 1024).toFixed(0)} KB, ${SFX.length} efeitos sonoros). Trilha em trabalho/trilha.wav.`);

// conferência rápida do HyperFrames (não para o processo se ele não estiver instalado)
const hfBin = path.join(RAIZ, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
if (fs.existsSync(hfBin)) {
  const r = rodar(process.execPath, [hfBin, 'lint', VIDEO], { tolerante: true, env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' } });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = /(\d+)\s+error/i.exec(out);
  if (m && Number(m[1]) > 0) aviso('o HyperFrames achou erros na página:\n' + out.split('\n').slice(-25).join('\n'));
  else console.log('Conferência do HyperFrames: sem erros.');
}
