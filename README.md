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
| X em movimento | Lento, médio ou rápido. Quicam nas bordas do próprio lado; vale a posição no instante da foto |
| Tamanho dos X | *Fixo*, *Diminui* (mais fácil: menos corpo atingido) ou *Aumenta* |

**Normal** é o jogo original (2 / 4 / 3). **Fácil** = sempre 2 X (2 / 2). **Difícil** = tempo encurta + posição mista + movimento lento. Mexer em qualquer opção vira **Personalizado**.

## Como o corpo é detectado
Segmentação por silhueta (MediaPipe `selfie_segmenter`): o jogo sabe quais pixels são pessoa e conta quantos caem dentro dos X. Pontos da rodada = 100 × (1 − fração do corpo dentro dos X).

## Espelho da imagem
A imagem da câmera é **espelhada nas duas câmeras** (o que você faz aparece do mesmo lado na TV). Para desligar, desmarque *Espelhar imagem* no menu. A silhueta usada na pontuação acompanha a imagem espelhada.
