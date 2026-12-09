# Spin Arena

[Jogar no GitHub Pages](https://eddiericobom.github.io/Spin/) · [Roadmap de desenvolvimento](ROADMAP.md) · [Guia para a próxima IA](AGENTS.md)

Jogo de duelos de piões para navegador, com modelos 3D gerados por código. Para jogar localmente, abra o index.html na pasta do projeto. O roadmap explica como testar a mesma estrutura de URLs usada no Pages.

## Primeiro duelo

1. Escolha um dos três conjuntos na garagem. Cada um guarda sua própria montagem.
2. Na oficina, alterne entre núcleo, anel, disco, mecanismo, eixo e ponta. Arraste o modelo para inspecioná-lo ou use **Separar peças**. As mudanças ficam salvas no navegador.
3. Cada encaixe tem cinco opções. Escolha também entre quatro lançadores e quatro cordas. **Torque + Chicote** dá a maior força e exige precisão. **Mira + Longa** oferece uma janela maior e desvio pequeno.
4. Entre na arena, escolha estádio, adversário e ângulo. Clique em **Preparar puxada** e depois em **Soltar corda** quando o marcador entrar na faixa verde. A corda acompanha a puxada e o pião cai do lançador para a arena. O botão de som guarda sua preferência para o próximo duelo.
5. Use **Impulso** ou Espaço para investir contra o adversário, e **Guarda** ou G para amortecer um choque. Use **Esquiva** ou E para cortar de lado antes do contato. Ela custa 4 de giro e recarrega em 2,4 s. O contorno verde identifica seu pião. As aberturas em coral são saídas.
6. A rodada acaba por saída, desmonte ou fim do giro. O replay aproxima a câmera da queda. No desmonte, as seis peças se separam. Dois piões eliminados no mesmo passo empatam. Use **Jogar de novo** para outra puxada.

## Como expandir

| Arquivo | Responsabilidade |
|---|---|
| `src/catalog.js` | Peças, montagens iniciais, atributos derivados e perfis dos estádios. |
| `src/launcher.js` | Lançadores, cordas e conversão do tempo de soltura em força e desvio. |
| `src/model.js` | Malha das seis peças, compartilhada pela bancada e pela arena. |
| `src/battle.js` | Movimento, colisões, IA, comandos e condições de vitória. A simulação avança a cada 1/120 s. |
| `src/arena-gl.js` | Estádio WebGL, câmera de combate e replay, materiais, luzes de contato e destroços. |
| `src/preview-gl.js` e `src/launch-gl.js` | Bancada de inspeção em perspectiva e conjunto de lançamento articulado. |
| `src/app.js` | Navegação, controles, salvamento e ciclo da partida. |
| [Referências de design](docs/referencias.md) | Brinquedos, catálogo de jogos e decisões derivadas de críticas. |

Para acrescentar uma peça, adicione uma opção ao fim da lista do encaixe com nome, descrição, perfil, massa e modificadores. A oficina lê os seletores do catálogo. Preserve a ordem das opções existentes para manter a compatibilidade com montagens salvas. Para criar um estádio circular, acrescente um perfil a `Spin.arenas`. O desenho e as colisões usam as mesmas aberturas.

O jogo usa JavaScript e WebGL, sem dependências nem compilação. Os valores de massa, força e resistência servem ao balanceamento. O histórico e as montagens são locais ao navegador.
