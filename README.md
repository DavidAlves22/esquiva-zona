# Esquiva Zona

Jogo de movimento para 1 ou 2 times. A câmera do celular detecta o corpo dos jogadores, aparecem zonas proibidas (X), o tempo acaba, o jogo tira uma "foto" e dá pontos conforme a silhueta ficou fora das zonas.

- Abra a página pelo celular (HTTPS), permita a câmera e espelhe a tela na TV.
- Detecção feita no próprio aparelho com MediaPipe (selfie segmenter). Nada é enviado para servidores.
- Testes da pontuação: `node score.test.mjs`

## Tela cheia e instalação
- **Tela cheia:** ao tocar em *Começar* o jogo entra em tela cheia sozinho (Android/PC). O botão ⛶ alterna.
- **Android (Chrome):** menu ⋮ → *Instalar app*. Funciona sem internet depois da primeira abertura. O app abre em modo `standalone`; a tela cheia entra ao tocar em *Começar* (ou pelo botão ⛶).
- **iPhone (Safari):** não há tela cheia para páginas. Compartilhar → *Adicionar à Tela de Início* e abra pelo ícone.
- **Atualizações:** ao alterar `vendor/`, mude `VERSION` em `sw.js`.

## Dificuldade
No menu, escolha um nível (**Fácil, Normal, Difícil**) ou marque as opções você mesmo (**Personalizado**). As escolhas ficam salvas no aparelho.

| Opção | O que faz |
|---|---|
| Tempo encurta | 0,3 s a menos a cada rodada, mínimo de 2,5 s |
| Quantidade de X | **X no início** (1–6), **X no máximo** (1–6) e **Sobe a cada** N rodadas (1–5). Ex.: 2 / 4 / 3 = 2 X nas rodadas 1–3, 3 nas 4–6 e 4 da 7 em diante. Máximo igual ao início = quantidade fixa. O menu mostra o resumo por rodada |
| Posição dos X | *No corpo* (sobre onde o jogador está), *Misto* (metade no corpo, metade sorteada) ou *Aleatória* |
| Espaçamento dos X | *Livre* (como era: podem ficar juntos ou sobrepostos), *Separados* (não se sobrepõem) ou *Espalhados* (bem afastados). Vale na posição inicial dos X, não nos que se movem; nas rodadas especiais o layout é fixo |
| X em movimento | Lento, médio ou rápido. Quicam nas bordas do próprio lado; vale a posição no instante da foto |
| Tamanho dos X | *Fixo*, *Diminui* (mais fácil: menos corpo atingido) ou *Aumenta* |

**Normal** é o jogo original (2 / 4 / 3). **Fácil** = sempre 2 X (2 / 2). **Difícil** = tempo encurta + posição mista + movimento lento. Mexer em qualquer opção vira **Personalizado**.

## Como o corpo é detectado
Segmentação por silhueta (MediaPipe `selfie_segmenter`): o jogo sabe quais pixels são pessoa e conta quantos caem dentro dos X. Pontos da rodada = 100 × (1 − fração do corpo dentro dos X).

## Espelho da imagem
A imagem da câmera é **espelhada nas duas câmeras** (o que você faz aparece do mesmo lado na TV). Para desligar, desmarque *Espelhar imagem* no menu. A silhueta usada na pontuação acompanha a imagem espelhada.

## Rodadas especiais
Opcionais (menu → *Rodadas especiais*, desligadas por padrão). Nelas os X formam um padrão igual para os dois times, com o nome e a instrução na tela:

| Rodada | Padrão | Ação |
|---|---|---|
| Chão | faixa na altura dos pés | pular (aviso extra no último segundo) |
| Teto | faixa acima da cabeça | agachar |
| Corredor | colunas nas duas laterais | ficar no meio |
| Muralha | coluna no centro | ir para uma ponta |
| Janela | parede com um buraco sorteado | passar pelo buraco |
| Cantos | quadrados nos 4 cantos | ficar no centro |

- Frequência: rara (20%), média (35%) ou frequente (50%) por rodada. A 1ª rodada é sempre normal e nunca vêm duas especiais seguidas; o padrão não repete o anterior quando há outro marcado.
- O padrão substitui a quantidade, a posição e o tamanho dos X daquela rodada. O tempo continua o das suas opções.
- Chão e Teto se ajustam à altura dos jogadores no início da rodada.
- **Pontuação:** nas rodadas especiais o contato com os X vale o dobro (pontos = 100 × (1 − 2 × fração do corpo nos X), mínimo 0).
- Os níveis Fácil, Normal e Difícil não mudam; as rodadas especiais são uma opção separada.

## Começar a partida: mão no círculo
Para **começar a partida** (e também em *Jogar de novo*), cada time coloca a mão no **círculo do canto superior externo** da sua metade (no modo "todos juntos", o círculo fica no canto superior direito) e **segura por 3 segundos**. A 1ª rodada só começa quando todos os círculos estiverem ocupados ao mesmo tempo. Um anel enche enquanto você segura; se soltar por mais de 0,3 s, volta a zero.
- Depois disso, as rodadas seguem sozinhas: os pontos ficam na tela e vem uma contagem **"Próxima rodada em 3, 2, 1"**, sem precisar do círculo.
- A detecção é pela silhueta: qualquer parte do corpo cobrindo cerca de 35% do círculo conta (não distingue mão de outra parte).
- O botão ▶ no canto da tela pula a espera do círculo ou a contagem entre rodadas.

## Zoom e lente

- No menu, **Zoom da câmera** (ex.: 0,8×, 1×, 1,5×) e **Lente / câmera** (quando o aparelho tem mais de uma câmera traseira, como a ultra-angular).
- Na preparação da partida (espera da mão no círculo), os botões **🔍−** e **🔍+** ajustam o zoom ao vivo e somem quando as rodadas começam; a escolha fica salva.
- O zoom abaixo de 1× depende do aparelho e do navegador exporem esse recurso. Se não expuserem, o menu avisa. As opções de zoom aparecem depois que a câmera abre uma vez neste aparelho.

## Orientação da tela
- Ao tocar em *Começar*, o jogo entra em tela cheia e trava em **paisagem** antes de abrir a câmera. Ao voltar ao menu, trava em **retrato**.
- O app **instalado** (Android) já abre o menu travado em retrato. No navegador comum, o Android só permite travar em tela cheia.
- iPhone: o Safari não permite travar a orientação; gire o aparelho manualmente.

## Fotos das rodadas
Opção *Salvar fotos das rodadas* (desligada por padrão). Cada rodada salva uma foto do instante congelado **com os X, o placar e os pontos, sem a silhueta colorida**.
- As fotos ficam **só neste aparelho** (IndexedDB), em uma pasta por partida com data e hora ("Partida 11/12/2026 14:32"). Ficam as **últimas 30 partidas**; as mais antigas são apagadas sozinhas.
- Menu → **📷 Fotos**: lista de pastas, miniaturas e foto grande. Em cada pasta e em cada foto há **Compartilhar** (abre a folha de compartilhamento do celular, de onde dá para salvar na galeria; sem suporte, baixa os arquivos) e **Apagar** (com confirmação). Há também **Apagar todas**.
- Uma página web não grava sozinha na galeria do sistema: é preciso tocar em *Compartilhar* para salvar lá.
- iPhone: o Safari pode apagar os dados do app após ~7 dias sem uso, a menos que ele esteja instalado na tela inicial.
