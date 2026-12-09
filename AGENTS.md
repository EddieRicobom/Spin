# Trabalhar no Spin Arena

Comece pelo [roadmap](ROADMAP.md). Ele identifica o commit de referência, a primeira tarefa sugerida, os critérios de aceite e um comando reproduzível para a simulação. O [README](README.md) explica como jogar. [Referências de design](docs/referencias.md) reúne as gerações de brinquedos e as críticas dos jogos que orientaram o projeto.

## Onde mexer

| Se o trabalho envolve… | Comece aqui | Confira também |
|---|---|---|
| Uma peça ou atributo | `src/catalog.js` · `Spin.slots`, `Spin.stats` | `src/model.js` desenha o perfil e `src/battle.js` aplica o atributo. Alterações precisam chegar à oficina e ao duelo. |
| Lançador e corda | `src/launcher.js` · `Spin.rig`, `Spin.pull` | `launch()` em `src/app.js` passa potência e ângulo a `Spin.newBattle`. Acessórios ficam fora das seis peças. |
| Colisão, guarda, impulso ou vitória | `src/battle.js` · `Spin.newBattle`, `Spin.action`, `Spin.step` | `frame()` em `src/app.js` acumula tempo e avança a simulação em passos de 1/60 s. `src/arena-gl.js` desenha o resultado. |
| Pião, arena ou câmera | `src/model.js` e `src/arena-gl.js` | A oficina usa `src/preview-gl.js`. Os dois renderizadores usam `Spin.mesh(build)`. O piso usa a mesma altura `Spin.floorZ(arena,x,y)` no motor e na cena. O contato entre piões usa contornos arredondados das seis peças em src/contact.js. |
| Tela, navegação ou save | `src/app.js`, `index.html`, `style.css` | O roteamento usa hashes. O armazenamento usa `spin.garage.v2` por origem do navegador e migra `spin.garage.v1`. O duelo online fica em `src/online.js`. |

## Contratos que evitam regressões

- O jogo roda como site estático em `/Spin/`. Os scripts clássicos com `defer` compartilham `window.Spin` e são carregados na ordem estabelecida pelo HTML. Verifique essa ordem ao extrair um arquivo.
- `build.parts` segue núcleo, anel, disco, mecanismo, eixo e ponta. `build.launcher` e `build.cord` são índices independentes em memória; saves e mensagens online usam `Spin.exportBuild`/`Spin.importBuild` com IDs estáveis. Não reordene nem renomeie IDs sem migração.
- `Spin.step` usa segundos, `Spin.newBattle` recebe o ângulo de lançamento em graus e a geometria dos portões usa radianos. A arena tem raio lógico 1. O passo é `Spin.physicsStep` (1/60 s) e toda partida termina em `Spin.rules.timeLimit` (75 s) no máximo.
- Custos, recargas, dano de trava, limite de tempo e perfis de IA ficam em `Spin.rules`, `Spin.costs` e `Spin.profiles` em `src/battle.js`. A interface lê esses valores; não duplique constantes em `app.js`.
- O dano de trava usa os atributos totais do pião (ataque, massa, trava), não o `strike` da peça que encostou. O contato por peça serve à física e à leitura do impacto.
- O resumo do resultado (`m.summary`) reúne motivo, lado eliminado, dano, giro gasto e o último impacto. `m.finalEvent` continua sendo o evento autoritativo para o replay.
- `route()` atualmente descarta a partida em curso. Leve isso em conta ao acrescentar pausa, retomada ou rotas para o circuito. A revanche precisa reiniciar o estado transitório do duelo.
- A luz local e as partículas leem o instante, a posição 3D, a intensidade e a guarda do evento de impacto. Use o relógio interpolado do replay para sincronizar efeitos.
- Para testar física sem DOM, carregue catálogo, lançador, modelo, contato e motor na sequência indicada pelo comando do roadmap. `npm test` roda contato, cenários e balanceamento; `node tests/smoke.cjs` abre as rotas em navegador headless.

Ao concluir um item, registre o ID, o comportamento observado e o teste executado no roadmap. Mudanças de escopo pedidas pelo mantenedor têm prioridade sobre a ordem sugerida.
