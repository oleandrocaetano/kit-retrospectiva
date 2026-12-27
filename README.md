# Kit Retrospectiva: o seu ano num vídeo vertical

Você põe as fotos e os vídeos do ano em pastas, uma por mês, escolhe uma música e pede a um agente de IA: **"monta a minha retrospectiva"**. O agente olha o seu material, pergunta o que não souber, escreve as frases de cada mês com você, mostra a lista para você aprovar e entrega um vídeo vertical pronto para Reels, TikTok ou Shorts, mais uma imagem de capa.

O vídeo tem abertura com um mural das suas fotos, o ano virando, um mergulho no primeiro mês, uma tarja com o nome e a frase de cada mês, uma faixa de manchetes correndo, uma régua com os meses, trocas de cena variadas, um contador no fecho e uma chamada final. Os cortes acompanham a batida da música.

## Antes de tudo: você precisa de um agente de IA no computador

O kit completo **não roda no ChatGPT gratuito** nem em nenhum chat aberto no navegador. Num teste pelo navegador do celular, o ChatGPT gratuito chegou a montar uma versão simples do vídeo, mas sem rodar o kit e sem o modelo dele. Para o vídeo deste kit, você precisa de um agente de IA instalado no seu computador, que consiga abrir as pastas, olhar as imagens e rodar os programas do kit. Hoje isso pede uma **assinatura paga**. O kit foi escrito para agentes desse tipo, como o Claude Code, da Anthropic, e o Codex, da OpenAI: eles leem as instruções do kit nos arquivos `CLAUDE.md` e `AGENTS.md`.

**Até agora, só os scripts foram testados:** eles rodaram no Windows 10 com Node.js 26 e ffmpeg. O fluxo pela conversa com o agente e os sistemas Mac e Linux ainda não foram testados. Veja a seção "O que já foi testado", perto do fim.

**Sobre privacidade:** o kit em si não envia nada para a internet. Mas o agente de IA manda para o serviço dele o que ele lê, incluindo as miniaturas das suas fotos que ele olha para escolher os momentos. Use o kit só com material que você aceita mostrar ao serviço de IA que você assina.

## O que instalar

Você precisa de:

- um computador com 8 GB de memória ou mais e **pelo menos 3 GB livres no disco** (o render se recusa a trabalhar com menos de 1 GB livre);
- **Node.js** versão 22 ou mais nova;
- **ffmpeg** (programa livre que trata vídeo e áudio).

### Windows

Abra o **PowerShell** (menu Iniciar, digite PowerShell) e rode, um de cada vez:

```powershell
winget install OpenJS.NodeJS.LTS
```

```powershell
winget install Gyan.FFmpeg
```

Feche o PowerShell e abra de novo, para ele achar os programas novos.

### Mac

Com o [Homebrew](https://brew.sh) instalado, abra o Terminal e rode:

```bash
brew install node ffmpeg
```

### Linux (Ubuntu e parecidos)

```bash
sudo apt install ffmpeg
```

e instale o Node.js 22 ou mais novo pelo site [nodejs.org](https://nodejs.org) (a versão do `apt` costuma ser antiga).

### O kit

1. Baixe o kit: na página do repositório, botão **Code**, depois **Download ZIP**. Descompacte numa pasta fácil de achar, por exemplo `Documentos\retrospectiva`.
2. Abra o terminal **dentro da pasta do kit** e instale as bibliotecas (ocupam cerca de 350 MB no disco, uma vez só):

```bash
npm install
```

3. Baixe o navegador sem janela que o kit usa para desenhar os quadros do vídeo (cerca de 150 MB, uma vez só):

```bash
npm run navegador
```

4. Confira se está tudo certo:

```bash
npm run verificar
```

Se você preferir, pode pedir ao agente para fazer os passos 2 a 4 por você.

## Passo a passo

1. **Ponha o seu material** nas pastas `material/01-janeiro` até `material/12-dezembro`. De 2 a 6 fotos ou vídeos curtos por mês é o ideal. Material em pé (vertical) fica melhor. Pode deixar um mês vazio: o agente pergunta.
2. **Escolha a música.** O kit já vem com uma em `musica/`: "A New Year's Promise", de Leandro Caetano, criada com IA, que você pode usar no seu vídeo. Para usar outra, troque o arquivo (um só na pasta, de preferência com 80 segundos ou mais) por uma música que você tem direito de usar.
3. **Abra o agente na pasta do kit.** No aplicativo Claude, aba Code, escolha a pasta do kit. No terminal, entre na pasta e rode `claude` ou `codex`.
4. **Peça:** "monta a minha retrospectiva".
5. **Responda às perguntas** do agente: o que foi cada mês, o seu @, a frase de abertura, o fecho.
6. **Aprove a lista.** Antes de gerar o vídeo, o agente mostra a frase de abertura e uma tabela com cada mês (frase, manchete e arquivos). Peça as mudanças que quiser.
7. **Espere o render.** No fim, o vídeo fica em `saida/retrospectiva-2026.mp4` e a capa em `saida/capa-2026.jpg`. Assista antes de postar.

Quer mudar alguma coisa depois? Peça ao agente. Ele altera e gera de novo: as fotos e os vídeos já preparados são reaproveitados, mas o render é refeito por inteiro.

## Quanto tempo leva

- Juntar o material e responder ao agente: uns 15 minutos.
- Preparar fotos e vídeos: cerca de 1 minuto para cada 25 arquivos.
- Renderizar: é a parte demorada. No teste do kit, um vídeo de 76 segundos levou 9 minutos num notebook com 8 GB de memória (processador Intel Core i7 de 2018). Em computadores mais fortes, bem menos.
- Do material de exemplo ao vídeo pronto, o teste inteiro levou 11 minutos.

## Testar sem usar as suas fotos

O kit cria um material de exemplo (imagens coloridas, vídeos de padrão de teste e uma música sintetizada):

```bash
npm run exemplo
```

Depois rode os passos com a configuração de exemplo:

```bash
npm run ler -- --config exemplo/retrospectiva.json
npm run musica -- --config exemplo/retrospectiva.json
npm run preparar -- --config exemplo/retrospectiva.json
npm run montar -- --config exemplo/retrospectiva.json
npm run renderizar -- --config exemplo/retrospectiva.json
```

## Os comandos do kit

| Comando | O que faz |
|---|---|
| `npm run verificar` | confere se o computador tem o que precisa |
| `npm run navegador` | baixa (uma vez só) o navegador que desenha os quadros |
| `npm run ler` | lê as pastas de material e faz as folhas de miniaturas |
| `npm run musica` | mede o andamento da música |
| `npm run preparar` | ajusta fotos e vídeos para o formato vertical |
| `npm run montar` | monta a página do vídeo e a trilha |
| `npm run quadros` | tira alguns quadros para conferir antes do render |
| `npm run renderizar` | gera o vídeo e a capa em `saida/` |
| `npm run exemplo` | cria um material de exemplo para testar |

Tudo o que é seu (textos, cores, música, duração) fica num arquivo só: `retrospectiva.json`. O modelo está em `modelo/retrospectiva.modelo.json` e a explicação de cada campo, em `CLAUDE.md`.

## Problemas comuns

- **"node" ou "ffmpeg" não é reconhecido:** feche o terminal e abra de novo depois de instalar. No Windows, se continuar, reinicie o computador.
- **O render avisa que falta espaço (ou para com "Low disk space"):** libere o espaço que a mensagem pede e rode de novo; as partes já prontas são reaproveitadas. O motor de render exige mais de 1 GB livre no disco do kit e no disco da pasta temporária do sistema.
- **O render fica muito lento ou trava:** feche outros programas (navegador com muitas abas pesa). No `retrospectiva.json`, use `"segundos_por_parte": 10`.
- **Fotos do iPhone (HEIC) não abrem:** exporte como JPG, ou no iPhone vá em Ajustes, Câmera, Formatos e escolha Mais Compatível.
- **A batida não foi medida:** acontece com música sem percussão marcada. O vídeo usa então um tempo fixo por mês (4 segundos, ajustável).
- **A música acaba antes do vídeo:** use uma música mais longa ou peça ao agente para começar a música mais cedo.
- **O antivírus reclama do "chrome-headless-shell":** é o navegador sem janela que o kit usa para desenhar os quadros. Ele vem do projeto Chrome, do Google.

## O que já foi testado

**Testado:** os scripts do kit, do `npm run verificar` ao `npm run renderizar`, com o material de exemplo (`npm run exemplo`). Rodaram num notebook com Windows 10, 8 GB de memória, Node.js 26.13, ffmpeg 9.1, HyperFrames 0.7.109 e GSAP 3.14.2. O resultado foi um vídeo completo de 76 segundos, em 9 minutos de render.

**Testado também:** o ChatGPT gratuito, pelo navegador do celular, montou uma versão simples do vídeo. Ele não rodou os scripts do kit, então o resultado não tem o modelo do kit.

**Ainda não testado:**

- o fluxo pela conversa com o agente, de "monta a minha retrospectiva" até o vídeo, em qualquer agente;
- Mac e Linux (os scripts não usam nada próprio do Windows, mas ninguém rodou ainda);
- o `npm install` numa máquina limpa (o teste usou as mesmas versões das bibliotecas, já instaladas);
- material real de celular, como fotos HEIC ou fotos de lado (o teste usou imagens e vídeos sintéticos).

Se algo der errado, abra uma issue com o seu sistema, as versões (`node --version` e `ffmpeg -version`) e o que o `npm run verificar` mostra.

## Licenças

- O código e os textos do kit: licença MIT (arquivo `LICENSE`). O MIT vale só para o código e os textos do kit, não para as fontes, a música nem as bibliotecas abaixo.
- As fontes Montserrat e Inter, na pasta `fontes/`: SIL Open Font License 1.1 (arquivo `fontes/OFL.txt`).
- [HyperFrames](https://www.npmjs.com/package/hyperframes), que desenha e grava os quadros: licença Apache 2.0. Vem pelo `npm install`, não está no repositório.
- [GSAP](https://gsap.com), que faz as animações: é gratuito sob a licença própria dele ([gsap.com/standard-license](https://gsap.com/standard-license)). Vem pelo `npm install`, não está no repositório.
- Os efeitos sonoros são sintetizados pelo próprio kit na hora. Nenhum arquivo de som de terceiros vem junto.
- A música que vem em `musica/`, "A New Year's Promise", é de Leandro Caetano (@oleandrocaetano), criada com IA num plano pago do Suno. Você pode usá-la nos vídeos que montar com o kit.
- As fotos são suas: o kit não traz nenhuma.
