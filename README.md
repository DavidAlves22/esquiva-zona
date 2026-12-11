# Esquiva Zona

Jogo de movimento para 1 ou 2 times. A câmera do celular detecta o corpo dos jogadores, aparecem zonas proibidas (X), o tempo acaba, o jogo tira uma "foto" e dá pontos conforme a silhueta ficou fora das zonas.

- Abra a página pelo celular (HTTPS), permita a câmera e espelhe a tela na TV.
- Detecção feita no próprio aparelho com MediaPipe (selfie segmenter). Nada é enviado para servidores.
- Testes da pontuação: `node score.test.mjs`
