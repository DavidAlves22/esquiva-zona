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
