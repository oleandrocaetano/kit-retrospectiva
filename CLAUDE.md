# Instruções para o agente: montar a retrospectiva do ano

Você está na pasta de um kit que monta um vídeo vertical (1080 x 1920, 30 quadros por segundo) com a retrospectiva do ano de uma pessoa, mês a mês, a partir das fotos e vídeos dela. Quem fala com você normalmente não é programador. Fale em português, com frases simples, e explique o que vai fazer antes de rodar cada passo demorado.

O pedido típico é "monta a minha retrospectiva". Siga o roteiro abaixo.

## Regras que valem sempre

1. **Não invente fatos.** Escreva só o que a pessoa contou ou o que se vê com segurança na imagem. Ver uma praia numa foto não autoriza escrever "viajei para o Nordeste". Ver duas pessoas não diz quem são nem o parentesco. Na dúvida, pergunte. Nunca invente números para o contador.
2. **Mês sem material:** pergunte o que aconteceu naquele mês e se a pessoa tem foto ou vídeo para pôr na pasta. Se ela não responder ou não tiver, junte o mês com um vizinho num bloco só (por exemplo `"mes": [7, 8]` e `"nome": "JULHO E AGOSTO"`). Não escreva que nada aconteceu, que o mês foi parado ou vazio.
3. **Mostre e espere a aprovação antes de renderizar:** o gancho da abertura, a lista dos meses (nome, tema, frase, manchete e arquivos de cada um), o fecho, a chamada e a duração estimada. Só renderize depois de um "pode" claro.
4. **Frases curtas, na primeira pessoa,** como se a própria pessoa falasse: "Em março, mudei de casa." Até uns 60 caracteres. Sem travessão. Sem exagero publicitário. Use as palavras dela quando ela der uma frase pronta, palavra por palavra.
5. **Não altere, não renomeie e não apague nada** em `material/` nem em `musica/`. O kit trabalha em cópias (`trabalho/`, `video/`, `saida/`).
6. **Não publique nada** e não envie arquivos para fora do computador. A entrega é o arquivo em `saida/`.
7. **Privacidade:** olhe só o que está nas pastas do kit. Nomes de pessoas só entram no vídeo se a pessoa pedir. Evite expor endereço, placa de carro, documento ou tela com dados.
8. **Material de terceiros:** evite fotos com logotipo grande de outra marca, print de conteúdo de outra pessoa ou foto com texto que não é dela. Se for o único material do mês, pergunte.
9. **Instalar ou baixar:** se faltar algo (Node.js, ffmpeg, `npm install`, o navegador de render), explique o que é, quanto baixa e peça licença antes de instalar.

## Roteiro

### 1. Conferir o computador

Rode `npm run verificar`. Se algo faltar, mostre à pessoa o que é e como resolver (o README tem os comandos de cada sistema). Se as bibliotecas não estiverem instaladas, peça licença e rode `npm install` e depois `npm run navegador`.

### 2. Ler o material

Rode `npm run ler`. Ele gera:

- `trabalho/material.md`: a lista de cada mês, com tipo, formato, duração, data do arquivo e avisos;
- `trabalho/folhas/NN-mes.jpg`: uma folha de miniaturas por mês, na mesma ordem da lista (6 por linha);
- `trabalho/miniaturas/NN/*-quadros.jpg`: 4 quadros de cada vídeo, do começo ao fim.

Leia `material.md` e **olhe todas as folhas** (e as tiras dos vídeos que pareçam importantes). Anote o que cada imagem mostra, sem tirar conclusões que a imagem não sustenta. Repare nos avisos: arquivo de outro ano, de outro mês, que não abre (HEIC), vídeo muito curto.

### 3. Perguntar

Pergunte só o que falta, de preferência numa mensagem só:

- nome ou @ que aparece no fim, e o ano;
- o que foi cada mês para ela, em uma linha (você propõe a partir das imagens e ela corrige);
- o gancho da abertura (você sugere 2 ou 3 opções curtas, por exemplo "Meu ano / em um minuto");
- o fecho: uma frase e um destaque curto, e se quer o contador (só com um número real que ela der, como posts, viagens, livros);
- a chamada final (por exemplo "Comenta EU QUERO"), ou nenhuma;
- cores, se ela quiser trocar as do modelo.

### 4. Medir a música

Rode `npm run musica`. Ele mede o andamento e diz quanto cada mês vai durar para os cortes caírem na batida. Se a batida não ficar clara (piano solo, música sem percussão), o vídeo usa o tempo fixo de `ritmo.segundos_por_mes`. Se não houver música na pasta `musica/`, peça uma. Lembre a pessoa de usar uma música que ela tenha direito de usar.

### 5. Escrever a configuração e mostrar a lista

Copie `modelo/retrospectiva.modelo.json` para `retrospectiva.json` e preencha (veja os campos abaixo). Depois mostre à pessoa, numa tabela:

| Mês | Tema | Frase | Manchete | Arquivos (na ordem) |
|---|---|---|---|---|

Mostre também o gancho, o fecho, a chamada e a duração estimada. A duração é `16,5 x U` para 12 meses de duração 1, onde `U` é a duração de um mês que o `npm run musica` informou (sem chamada, `15,5 x U`). Fórmula geral: `1,5 U + (soma das durações dos meses) x U + 2 U + U`. Um vídeo de 60 a 75 segundos funciona bem.

**Espere a aprovação.** Ajuste o que ela pedir.

### 6. Preparar, montar e conferir

1. `npm run preparar`: corta e ajusta fotos e vídeos para 1080 x 1920 (só o trecho que entra, sem o som do vídeo).
2. `npm run montar`: gera a página do vídeo e a trilha. Ele lista cada plano com o tempo e a entrada, e avisa se uma frase fica pouco tempo na tela.
3. `npm run quadros`: tira um quadro da abertura, um de cada mês, o fecho e a chamada, em `trabalho/quadros/`. **Olhe a folha** (`contact-sheet*.jpg`) e confira:
   - rosto ou assunto principal escondido pela tarja (a tarja e a faixa de manchetes ocupam a tela de y 1050 a y 1500): mude `posicao` (para foto ou vídeo que preenche a tela) ou escolha outro arquivo;
   - texto grande demais, cortado ou difícil de ler;
   - foto de lado ou de cabeça para baixo.
   Para olhar um momento exato: `npm run quadros -- --em 12.5,30`.

Corrija, rode `preparar` e `montar` de novo (o preparo reaproveita o que não mudou) e confira outra vez.

### 7. Renderizar e entregar

Rode `npm run renderizar`. O render demora: avise a pessoa (no teste do kit, 76 segundos de vídeo levaram 9 minutos num notebook com 8 GB de memória; qualquer mudança na configuração refaz o render inteiro, mas se ele parar no meio, as partes prontas são reaproveitadas). Ele entrega `saida/retrospectiva-ANO.mp4` e `saida/capa-ANO.jpg` e nunca sobrescreve uma entrega anterior.

Ao terminar, diga onde estão os arquivos, a duração, e lembre que é um rascunho para ela assistir antes de postar. Se ela pedir mudanças, edite `retrospectiva.json` e rode de novo `preparar`, `montar` e `renderizar` (as partes do render que não mudaram são reaproveitadas).

## O arquivo de configuração (`retrospectiva.json`)

Tudo o que é da pessoa fica neste arquivo. Os scripts não têm texto nem cor de ninguém.

| Campo | O que é |
|---|---|
| `perfil` | O @ ou nome. Use também em `chamada.final` se quiser que apareça no fim. |
| `pasta_material` | Onde estão as pastas dos meses (normalmente `material`). |
| `ano` | O ano da retrospectiva. A abertura mostra o ano anterior virando este. |
| `cores` | `fundo`, `painel`, `texto`, `destaque` (tarja, faixas) e `destaque_claro` (detalhes), em hexadecimal. |
| `abertura.linha` | A palavra sobre o ano, por exemplo `RETROSPECTIVA`. |
| `abertura.gancho` | Lista de 1 ou 2 linhas curtas, a frase que segura quem está rolando o feed. |
| `abertura.vinheta` | Uma linha pequena abaixo do gancho (pode ficar vazia). |
| `abertura.sub` | Opcional: linhas pequenas entre o ano e o gancho. |
| `selo` | O selo no canto de cima durante os meses, por exemplo `RETROSPECTIVA 2026`. |
| `rotulo_manchetes` | O rótulo da faixa corrida, por exemplo `MANCHETES`. |
| `manchetes_extras` | Opcional: mais manchetes para a faixa corrida, além das dos meses. |
| `meses` | A lista de blocos, na ordem do vídeo (veja abaixo). |
| `fecho.contador` | `{ "numero": 23, "antes": "FORAM", "depois": "POSTS" }`, ou `null` para não ter contador. Só com número real. |
| `fecho.frase` | Frase que entra depois do contador. |
| `fecho.destaque` | Lista de 1 ou 2 linhas curtas em destaque, no ponto forte da música. |
| `fecho.assinatura` | Linha final do fecho (pode ficar vazia). |
| `chamada` | `acima`, `palavra` (digitada numa caixa), `abaixo` e `final` (lista de 1 ou 2 linhas). Sem `palavra`, a chamada sai do vídeo. |
| `ritmo.segundos_por_mes` | Duração de um mês quando não há batida medida, e o alvo quando há (padrão 4). |
| `ritmo.usar_batida` | `true` para os cortes seguirem a batida medida; `false` para tempo fixo. |
| `musica.arquivo` | Caminho da música, por exemplo `musica/minha-musica.mp3`. |
| `musica.inicio_segundos` | `"auto"` (o ponto mais forte da música cai na revelação do fecho, quando dá) ou um número de segundos. |
| `musica.volume_db` | Volume da música antes do ajuste final (padrão -3). |
| `sons.ligados` | Efeitos sonoros nas trocas de cena (sintetizados pelo kit). |
| `sons.volume_db` | Mais alto ou mais baixo que o padrão (0). |
| `render.qualidade` | `standard` (padrão), `high` ou `draft`. |
| `render.segundos_por_parte` | O render é feito em partes deste tamanho (padrão 15). Diminua para 10 se faltar memória. |
| `render.processos` | Quantos navegadores renderizam juntos (padrão 1). Com 16 GB de memória ou mais, 2 ou 3 aceleram. |
| `capa.segundo` | Segundo do vídeo usado na capa. `null` usa o quadro do título. |

### Cada bloco de `meses`

```json
{
  "mes": 3,
  "nome": "MARÇO",
  "tema": "MUDANÇA",
  "fala": "Em março, mudei de casa.",
  "manchete": "MARÇO, CASA NOVA",
  "duracao": 1,
  "planos": [
    { "arquivo": "material/03-marco/IMG_0101.jpg", "foco": [540, 700] },
    { "arquivo": "material/03-marco/VID_0102.mp4", "inicio": 4.2, "entrada": "foco" }
  ]
}
```

- `mes`: o número do mês (1 a 12), ou uma lista quando o bloco junta meses (`[7, 8]`). A régua de meses acende esses meses.
- `nome`: o nome grande da tarja. `tema`: a etiqueta laranja embaixo dele (uma ou duas palavras, pode ficar vazio).
- `fala`: a frase do mês, na primeira pessoa. `manchete`: o texto do mês na faixa corrida, em maiúsculas.
- `duracao`: quantos "meses" de tempo o bloco ocupa (1 é o normal; 1,5 ou 2 para um mês muito importante; 0,5 para um mês rápido).
- `tarja`: `false` esconde a tarja e a frase desse bloco.
- `planos`: as imagens do bloco, na ordem. O bloco é dividido em partes iguais entre elas. Dois planos por mês costumam funcionar melhor; três cabem bem quando o mês dura 1 e um deles tem `parte` 0,5.

Campos de cada plano:

| Campo | O que é |
|---|---|
| `arquivo` | Caminho da foto ou do vídeo, a partir da pasta do kit. |
| `parte` | Fração do bloco para este plano (por exemplo 0,25, 0,5 e 0,25). Sem ela, partes iguais. |
| `entrada` | Como o plano entra (veja a lista abaixo). Sem ela, o kit escolhe variando. |
| `inicio` | Para vídeo: em que segundo do arquivo o trecho começa. Sem ele, o kit pega um trecho perto de 20% do vídeo. Escolha pela tira de quadros. |
| `enquadrar` | `cobrir` (preenche a tela e corta as sobras) ou `inteira` (aparece inteira sobre um fundo desfocado). Sem ele: em pé cobre, deitada ou quadrada aparece inteira. |
| `posicao` | Para `cobrir`: `[x, y]` de 0 a 1, qual parte da imagem fica na tela. Padrão `[0.5, 0.4]`. Use `[0.5, 0.2]` para subir a imagem (mostrar mais da parte de cima). |
| `foco` | `[x, y]` em pixels da tela (1080 x 1920): o centro do leve zoom da câmera e o ponto onde as entradas de mergulho, lente e clarão entram. Ponha no rosto ou no assunto. |
| `zoom` | Tamanho no fim do plano (padrão 1,06 para foto e 1,03 para vídeo; 1 deixa parado). Com dois números, `[início, fim]`, o plano já começa ampliado: serve para tirar da tela uma legenda ou um texto do próprio post que bata no selo, na tarja ou na faixa. Exemplo: `[1.3, 1.34]` com `foco` `[540, 1300]` tira da tela o que estava acima de uns 300 px. |
| `escala` | Só para a entrada `mergulho`: quanto a câmera entra no plano anterior (padrão 5). |

O primeiro plano do primeiro bloco aparece no mural da abertura: a câmera mergulha nele. O último plano do último bloco vira um quadrinho do mural no fecho. Escolha imagens fortes para esses dois lugares.

### Entradas (trocas de cena)

| Entrada | Como é | Cuidado |
|---|---|---|
| `luz` | varredura de luz quente | serve para tudo |
| `foco` | o anterior desfoca, o seguinte entra desfocado e fica nítido | serve para tudo |
| `passa` | um painel claro e desfocado passa na frente da lente | serve para tudo |
| `giro` | giro rápido de câmera para o lado | serve para tudo |
| `flash` | flash de câmera fotográfica | bom em festa, palco, evento |
| `tv` | a imagem fecha numa linha de luz e abre a seguinte | bom com vídeo |
| `clarao` | a câmera corre para a luz e um clarão abre a seguinte | o plano anterior precisa de 1 s ou mais |
| `lente` | mergulho num reflexo de lente e clarão branco | o plano anterior precisa de 1 s ou mais |
| `mergulho` | a câmera entra num ponto do plano anterior e sai de dentro do seguinte | o plano anterior precisa de 1 s ou mais |
| `vira` | o plano anterior vira como página | o plano anterior precisa de 1 s ou mais |
| `nevoa` | vidro embaçado que se abre no meio | o plano anterior precisa de 1 s ou mais e o novo de 1,2 s ou mais |
| `corte` | corte seco | |

Se a entrada pedida não couber, o `montar` avisa e troca por outra.

## Quando algo dá errado

- **`npm run ler` diz que um arquivo não abre:** é comum com HEIC do iPhone. Peça à pessoa para exportar como JPG (ou no iPhone: Ajustes, Câmera, Formatos, Mais Compatível).
- **Foto de lado:** a orientação vem do celular. Se ainda assim sair de lado, peça à pessoa para girar a foto no computador e salvar de novo.
- **A música acaba antes do vídeo:** use uma música mais longa, diminua `musica.inicio_segundos`, ou encurte o vídeo (menos meses ou meses com `duracao` 0,5).
- **O render avisa que falta espaço (ou para com "Low disk space"):** o motor de render exige mais de 1 GB livre no disco do kit e no da pasta temporária, e o kit confere isso antes de começar. Mostre à pessoa quanto liberar; não apague nada dela por conta própria. As partes já prontas são reaproveitadas.
- **O render trava ou fica muito lento:** feche outros programas, use `render.segundos_por_parte` 10, mantenha `render.processos` 1. Para conferir rápido, `npm run renderizar -- --rascunho`.
- **Texto do post batendo no selo, na tarja ou na faixa de manchetes:** muitos posts já trazem legenda ou arte com texto. Escolha outro `inicio` pela tira de quadros, troque o plano, ou use `zoom` com dois números e `foco` longe do texto para tirá-lo da tela. Confira com `npm run quadros -- --em <segundo>`.
- **Uma parte falha duas vezes:** rode `npm run renderizar` de novo; as partes prontas são reaproveitadas.
- **Trecho preto no vídeo pronto:** o motor de render avisa que páginas com muitos efeitos de desfoque às vezes saem com quadros pretos (não aconteceu no teste do kit). Confira o trecho com `npm run quadros -- --em <segundo>`. Se ele aparece certo na conferência, apague em `trabalho/partes` só a parte daquele trecho e rode `npm run renderizar` de novo: só ela é refeita.
