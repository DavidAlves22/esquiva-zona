# Esquiva Zona

Jogo de movimento para 1 ou 2 times. A câmera do celular detecta o corpo dos jogadores, aparecem zonas proibidas (X), o tempo acaba, o jogo tira uma "foto" e dá pontos conforme a silhueta ficou fora das zonas.

- Abra a página pelo celular (HTTPS), permita a câmera e espelhe a tela na TV.
- Detecção feita no próprio aparelho com MediaPipe (selfie segmenter). Nada é enviado para servidores.
- Testes da pontuação: `node score.test.mjs`

## Tela cheia e instalação
- **Tela cheia:** ao tocar em *Começar* o jogo entra em tela cheia sozinho (Android/PC). O botão ⛶ alterna.
- **Android (Chrome):** menu ⋮ → *Instalar app*. O ícone abre o jogo em tela cheia e ele funciona sem internet depois da primeira abertura.
- **iPhone (Safari):** não há tela cheia para páginas. Compartilhar → *Adicionar à Tela de Início* e abra pelo ícone.
- **Atualizações:** ao alterar `vendor/`, mude `VERSION` em `sw.js`.

## Dificuldade
No menu, escolha um nível (**Fácil, Normal, Difícil**) ou marque as opções você mesmo (**Personalizado**). As escolhas ficam salvas no aparelho.

| Opção | O que faz |
|---|---|
| Tempo encurta | 0,3 s a menos a cada rodada, mínimo de 2,5 s |
| Mais X com as rodadas | 2 X por lado nas rodadas 1–3, 3 nas 4–6 e 4 da 7 em diante. Desmarcado: sempre 2 |
| Posição dos X | *No corpo* (sobre onde o jogador está), *Misto* (metade no corpo, metade sorteada) ou *Aleatória* |
| X em movimento | Lento, médio ou rápido. Quicam nas bordas do próprio lado; vale a posição no instante da foto |
| Tamanho dos X | *Fixo*, *Diminui* (mais fácil: menos corpo atingido) ou *Aumenta* |

**Normal** é o jogo original. **Fácil** = sempre 2 X. **Difícil** = tempo encurta + mais X + posição mista + movimento lento.

## Como o corpo é detectado
Segmentação por silhueta (MediaPipe `selfie_segmenter`): o jogo sabe quais pixels são pessoa e conta quantos caem dentro dos X. Pontos da rodada = 100 × (1 − fração do corpo dentro dos X).
