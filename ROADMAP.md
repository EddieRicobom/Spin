# Roadmap de Spin Arena

**Objetivo de jogo:** o jogador troca uma peça, reconhece a mudança no pião e descobre na arena quando aquela montagem vale a pena. O ciclo a desenvolver é **montar → lançar → tomar uma decisão no duelo → entender o resultado → ajustar e tentar de novo**.

**Ponto de partida:** [versão jogável efaf042](https://github.com/EddieRicobom/Spin/tree/efaf0424255e5fbc0014829e571a90b78db386ec). Os itens abaixo são propostas em ordem de prioridade. O primeiro trabalho sugerido é **A1**. Se a versão atual já o satisfizer, registre a evidência e avance para a próxima tarefa disponível.

[Jogar no GitHub Pages](https://eddiericobom.github.io/Spin/) · [Abrir a oficina](https://eddiericobom.github.io/Spin/#oficina) · [Guia para a próxima IA](AGENTS.md) · [Pesquisa da franquia e reviews](docs/referencias.md)

## O que já existe

| Área | Comportamento confirmado no código-base | Limite que orienta o próximo trabalho |
|---|---|---|
| Acesso | Aplicação estática em PT-BR, rotas por hash, assets relativos, fallback de carregamento e teste headless das três rotas. | A verificação manual em 390 × 844 e a recuperação com um script bloqueado ainda precisam ser refeitas a cada entrega. |
| Oficina | Três montagens salvas, 91 peças em seis encaixes, três liberadas por encaixe no início, cinco cores, Feras Bit, comparação por foco/hover e vista explodida. | A coleção usa IDs estáveis no save v2. A comparação de atributos ainda não explica a consequência em uma frase. |
| Lançamento | Quatro lançadores × quatro cordas, mira de −55° a +55°, marcador e janela de soltura. | A puxada é operada em dois cliques; o gesto contínuo de segurar e soltar continua pendente em C2. |
| Duelo | Passo fixo de 1/60 s, limite de 75 s, impulso, guarda, esquiva, duas arenas, peças rivais sorteadas, três perfis de IA, Feras Bit e quatro desfechos. | A IA avisa o impulso, mas ainda não existe uma matriz humana ampla para calibrar reserva de giro e agressividade. |
| Resultado | Vencedor, motivo, tempo, impactos, lance decisivo, giro gasto em comandos e revanche. | O resumo depende dos eventos da partida; o replay precisa continuar sincronizado com o relógio interpolado. |
| Online | Salas por código, sinalização MQTT, canal WebRTC, versão de protocolo e host autoritativo. | Não há TURN, reconexão automática ou medição de latência entre dispositivos. |
| Renderização | WebGL em perspectiva na garagem, oficina e arena. A luz de contato atinge a pista, os piões e as paredes. O replay usa as seis peças da montagem derrotada. | Medir tempo de quadro em um Android físico nos choques e no desmonte. Verificar reflexos e enquadramento nos dois estádios. |

## Ordem de entrega

| Marco | Entrega jogável | Depende de | Como decidir que está pronto |
|---|---|---|---|
| A · Entrada confiável | Qualquer pessoa consegue abrir o Pages e concluir a primeira luta. | Versão atual | Fluxo completo verificado por link direto, toque e teclado. |
| B · Duelo com leitura | Dá para antecipar um ataque, proteger-se e entender a derrota. | A2 | A mesma sequência de entradas reproduz o resultado. Jogadores conseguem apontar o lance decisivo. |
| C · Oficina e puxada | Trocar peça, lançador ou corda tem consequência visível e testável. | A; C2 usa A2 | Duas configurações opostas podem ser comparadas no mesmo cenário. |
| D · Adversários e estádios | Mudar de oponente ou de arena muda a decisão do jogador. | B e C | Existem estratégias distintas e as regras do estádio são legíveis. |
| E · Motivo para voltar | Um circuito curto liga montagem, duelos e revanche. | D e C3 | O circuito pode ser concluído, retomado e repetido no Pages. |

B e C podem evoluir em entregas separadas. Balancear o circuito antes de estabilizar o combate obriga a refazer a dificuldade. O trabalho de desempenho acompanha cada marco que introduzir novos efeitos.

### A · Garantir que a pessoa consiga jogar

| ID | Mudança e entrada no código | Critério de aceite |
|---|---|---|
| A1 · Primeiro acesso | Começar pelo [link público](https://eddiericobom.github.io/Spin/). Conferir os caminhos em `index.html`, a inicialização de `app.js` e o layout em `style.css`. Adicionar indicação de carregamento ou falha com recuperação se uma dependência não inicializar. | Em perfil limpo, abrir `/Spin/`, `/Spin/#oficina` e `/Spin/#arena`; recarregar cada rota. Cada tela apresenta seu conteúdo. Em 390 × 844 e no desktop, trocar a corda, lançar, chegar ao resultado e iniciar revanche. Em teste local, bloquear um script e verificar se o jogador entende como tentar de novo. |
| A2 · Referência reproduzível ✅ | Implementado em `tests/scenarios.cjs`, `tests/balance.cjs` e `package.json`. Reutiliza `Spin.pull`, `Spin.action` e `Spin.step`; a matriz cobre perfis, arenas, ângulos e uma política agressiva. | Duas execuções idênticas produzem vencedor, motivo, impactos e passo final iguais. Cobre parada, saída, desmonte, empate e puxada antecipada. Falhas identificam o cenário. |
| A3 · Toque, teclado e foco | Em `app.js` e `style.css`, verificar foco após recriar a oficina ou a arena, posição dos comandos no celular e alternativa textual à cor do marcador. | Completar a primeira luta somente com teclado e depois em viewport de celular. Os comandos permanecem alcançáveis e o leitor de tela anuncia o resultado uma vez. |

### B · Fazer o duelo valer a revanche

| ID | Mudança e entrada no código | Critério de aceite |
|---|---|---|
| B1 · Eventos de combate | Em `battle.js`, registrar passo, tipo, participantes e intensidade do impacto, guarda e eliminação. `arena-gl.js` e o HUD consomem esses eventos para mostrar o que aconteceu. | A mesma colisão gera um único evento. Um golpe defendido e um desmonte são distinguíveis visualmente. Ativar ou reduzir os efeitos preserva a simulação. |
| B2 · Ataque e resposta | Dar sinal visual antes da investida da CPU. Mostrar recarga e giro exigido para cada comando. Fonte única para custos, limites e duração usados pelo motor e pela interface. | Repetir a mesma investida com guarda no momento certo e com guarda tardia. A primeira reduz a perda de trava. O intervalo entre comando e impacto fica visível no teste. |
| B3 · Resultado útil | Exibir uma jogada decisiva com base nos eventos e permitir revanche com a mesma configuração de lançamento. | Um resultado explica, por exemplo, que o último impulso empurrou o rival pela abertura. A revanche mantém arena, rival e montagem e zera giro, trava e recargas. |
| B4 · Balanceamento inicial | Rodar montagens agressiva, defensiva e de resistência contra os três presets nos dois estádios, variando ângulo e timing. Guardar a matriz de entrada e comparar com a versão anterior. | Registrar duração mediana, causas de vitória e empates por confronto. Se uma montagem vencer todas as variações, identificar o mecanismo responsável antes de ajustar. Separar o efeito da CPU fixa do efeito das peças. |

### C · Dar identidade ao equipamento

| ID | Mudança e entrada no código | Critério de aceite |
|---|---|---|
| C1 · Oficina comparativa | Mostrar peça atual e candidata, diferença nos atributos e uma frase sobre a consequência em jogo. Realçar a peça selecionada na vista explodida. Usar `Spin.stats` para os dois conjuntos. | Ao comparar Plana e Agulha, a oficina explica a diferença entre arrancada e duração. Cancelar a prévia mantém a montagem anterior após recarregar. Equipar atualiza modelo, atributos e save. |
| C2 · Puxar a corda | Animar o lançador equipado e a extensão da corda. Experimentar segurar e soltar no toque/mouse, com teclado e modo de dois cliques. Encaminhar os controles para a mesma função `Spin.pull`. | No mesmo tempo e ângulo, teclado e toque produzem os mesmos valores. Testar as nove combinações. Torque + Chicote atinge maior potência e Mira + Longa tolera mais erro. Cancelar o gesto não lança duas vezes. |
| C3 · Identidade estável das peças ✅ | IDs permanentes em `catalog.js`, save v2 e conversão `Spin.exportBuild`/`Spin.importBuild`. A migração de `spin.garage.v1` está em `app.js`. | Migrar três montagens diferentes, incluindo cor, lançador, corda, montagem ativa e placar. Uma opção desconhecida recebe fallback só naquele encaixe. Uma segunda leitura não duplica nem apaga dados. |
| C4 · Uma peça memorável | Prototipar um único mecanismo autoral. Exemplo: um anel que desloca o peso para fora quando o giro cai abaixo de um limiar. Alterar a malha procedural e registrar a transição no motor. | Vê-se a mudança na arena, ocorre uma vez por rodada e há uma desvantagem observável antes ou depois da ativação. Medir o confronto com e sem a peça. |

### D · Variar as lutas

| ID | Mudança e entrada no código | Critério de aceite |
|---|---|---|
| D1 · Rivais com estilos | Separar a decisão da CPU em perfis. Começar com um atacante que procura a borda e um defensor que economiza giro. Usar as mesmas regras e recargas de ação dos participantes. | Com montagem e partida iniciais iguais, os perfis escolhem ações diferentes em situações documentadas. Nenhum age durante a recarga ou após o resultado. |
| D2 · Estádio com trilho | Acrescentar um setor curto de aceleração com entrada visível, direção e saída previsíveis. Definir geometria no perfil do estádio, consumido por física e desenho. | Entrar no setor acelera o pião na direção indicada. Passar por fora preserva a velocidade esperada. Testes de fronteira cobrem os dois lados do setor. Caldeira e Tridente mantêm seus portões. |
| D3 · Desmontes e som | Animar as seis peças a partir do modelo equipado e usar o evento de impacto para som e vibração opcionais. Respeitar movimento reduzido e controles de áudio. | A tela de resultado continua acessível sem esperar a animação. Repetir a partida libera efeitos antigos. Em modo silencioso ou movimento reduzido, os sinais essenciais de vitória e derrota continuam legíveis. |

### E · Criar um circuito curto

| ID | Mudança e entrada no código | Critério de aceite |
|---|---|---|
| E1 · Circuito local | Três rivais com estilos distintos, ajuste de equipamento entre etapas e retomada local. Começar com uma única sequência completa. | Fechar o navegador entre duelos retoma a próxima etapa correta. Recarregar a tela de vitória não concede outra vitória ou recompensa. O duelo livre continua acessível. |
| E2 · Coleção | Introduzir recompensas horizontais, como acabamentos e peças com vantagens situacionais. Usar IDs estáveis para inventário e desbloqueios. | A primeira recompensa pode ser equipada, aparece no modelo e persiste. Uma montagem inicial continua capaz de vencer o circuito. |

**Depois do circuito:** considerar códigos de compartilhamento de montagem e replays por sequência de entradas. Para multiplayer, definir sincronização, versão da simulação e tolerância a latência em uma proposta separada. Priorizar essas expansões conforme o retorno sobre os duelos locais.

## Como validar uma mudança

**Executar o site.** A partir da pasta que contém o diretório `Spin`, execute `python -m http.server 8000 --bind 127.0.0.1`. Abra `http://127.0.0.1:8000/Spin/`. Servir o projeto nesse subdiretório expõe erros de caminhos absolutos que passam despercebidos na raiz de um servidor. O jogo atual não requer instalação de pacotes.

**Duelo de referência.** Na raiz do repositório, com Node disponível, este comando roda a física sem navegador:

```sh
node -e "global.window=global;require('./src/catalog.js');require('./src/launcher.js');require('./src/model.js');require('./src/contact.js');require('./src/battle.js');const b=Spin.presets[0],p=Spin.pull(b,1.155,0),m=Spin.newBattle(Spin.copy(b),Spin.copy(Spin.presets[1]),Spin.arenas[0],p.power,p.angle);for(let i=0;i<4800 && !m.result;i++)Spin.step(m,Spin.physicsStep);if(!p.perfect || !m.result)process.exit(1);console.log(p.perfect,m.result,m.hits,m.time.toFixed(2))"
```

Na versão atual, Véspera faz uma puxada perfeita na Caldeira, sem comandos posteriores do jogador. Muralha vence no limite de **75 s**, com **11 impactos**, pela condição combinada de giro e trava. É uma referência de comparação. Mudanças intencionais de balanceamento podem alterar esses números; registre o antes, o depois e a razão.

| Quando mudar | Regressão que merece atenção |
|---|---|
| Save ou catálogo | Carregar um save antigo com acessórios diferentes em cada conjunto, abrir a oficina, recarregar e entrar em duelo. Testar também save ausente e JSON inválido. |
| Física ou IA | Comparar o cenário acima, ações em recarga e eliminações simultâneas. Repetir com ritmos de desenho diferentes mantendo os mesmos comandos por passo físico. |
| Interface ou navegação | Testar os três links diretos, recarga no Pages, foco, toque e revanche. Confirmar que cada resultado incrementa o total uma vez. |
| Modelo ou efeitos | Usar a mesma montagem, arena e dispositivo antes/depois. Medir o tempo de quadro mediano e p95 durante 30 s de combate. Registrar modelo do dispositivo, navegador e resolução. Meta inicial proposta: p95 até 33 ms no celular de referência. |
| Publicação | Conferir se o deploy do GitHub Pages corresponde ao SHA entregue. Abrir o endereço público e iniciar uma rodada quando houver acesso. Informar separadamente qualquer verificação que não pôde ser feita. |

## Como passar o trabalho adiante

Na entrega, marque o ID neste arquivo com o commit e a evidência do aceite. Se só uma parte ficou pronta, indique qual cenário ainda falha. O modelo seguinte pode começar lendo o último registro e reproduzindo-o.

**Prompt inicial para colar em outra IA**

> Trabalhe no repositório EddieRicobom/Spin. Leia AGENTS.md e ROADMAP.md, confira o HEAD e escolha a primeira tarefa pendente cujas dependências estejam prontas. Comece por A1 se ela ainda estiver aberta. Reproduza o comportamento atual, implemente o menor incremento jogável descrito no item e valide seus critérios de aceite. Preserve as montagens antigas, os seis encaixes, lançador e corda independentes, os modelos procedurais e o acesso pelo GitHub Pages em /Spin/. Entregue o ID, o commit, os testes realmente executados, qualquer limitação encontrada e o próximo item disponível.

**Progresso em C2 e D3.** A puxada em dois cliques agora anima a corda e a soltura do pião. Os sons sintetizados acompanham ações, impactos e eliminações, com preferência de som salva. O fluxo até a revanche passou no Chromium em 390 × 844 e 1440 × 900. O gesto contínuo de segurar e soltar permanece pendente em C2.

## Validação da arena WebGL

Na oficina, altere um anel e separe as seis peças. Na arena, prepare a puxada e observe a corda recolher. Durante o duelo, use a guarda antes de um choque e compare a iluminação ciano da defesa com a luz quente de um impacto aberto. Confira a transição para câmera lenta, o pouso das peças no desmonte e a revanche. Refaça em viewport estreita e com movimento reduzido.

## B4 · Balanceamento dos impactos

Matriz de 540 duelos com os três presets em ambos os lados, os dois estádios, ângulos −48°, −20°, 8°, 35° e 52°, forças 0,68 e 1 e três estratégias. A simulação usa 120 passos por segundo. As estratégias são observar, impulsionar no passo 80 de cada ciclo de 300 ou usar guarda quando a distância cai abaixo de 0,32.

| Resultado | Antes | Após ajuste direcional |
|---|---:|---:|
| Empate | 164 | 28 |
| Desmonte | 337 | 158 |
| Fim de giro | 29 | 283 |
| Saída | 10 | 71 |

A duração média passou de 9,4 para 15,3 segundos. O próximo teste de B4 deve comparar as estratégias por montagem e colher relatos de jogadores sobre quando usar a guarda.

## B1 / C4 — Contato por peça

A arena usa o contorno 3D da montagem, com amostras arredondadas, atrito por par de peças e impulso no ponto de contato. Os passos menores perto do choque consideram velocidade de aproximação e giro. A inclinação usa uma aproximação amortecida e a arena usa um plano tangente para o apoio no piso.

No duelo de referência do commit-base 7d51307, Véspera venceu por fim de giro em 22,26 s com seis impactos. Com os contatos por peça, Garra venceu em 11,31 s com três impactos. Trocando apenas Garra por Liso, que mantém todos os atributos, Muralha venceu em 10,68 s com cinco impactos. O primeiro toque passou de 0,608 s para 0,583 s.

Execute `npm test` para verificar contatos, cenários e balanceamento; `node tests/smoke.cjs` abre as três rotas em navegador headless. Em Edge headless via HTTP sob /Spin/, foram exercitados oficina, seleção de Liso, puxada, esquiva, replay WebGL e revanche. A calibração com brinquedos e a medição em Android físico continuam em aberto.


## Física em 60 Hz

A simulação principal usa 60 passos por segundo e mantém subdivisões adaptativas junto aos contatos. Na calibração anterior, 36 confrontos de referência produziram 11 desmontes e duração mediana de 31,55 s. As colisões passaram por rejeição espacial mais barata. A matriz atual de 54 duelos está registrada no Progresso abaixo; o desempenho em aparelhos físicos e o PvP entre dispositivos permanecem sem medição.

## Progresso — 2026-12-09

**A1 / A3 (parcial).** `index.html` agora tem fallback de carregamento, favicon e metadados; o layout do título quebra linha no celular em vez de cortar o botão de som; o resultado recebe foco e a Fera tem atalho F. O teste de fumaça cobre as três rotas em Edge/Chrome headless. A verificação manual em leitor de tela e a recuperação com um script bloqueado continuam pendentes.

**A2 (concluído).** `tests/scenarios.cjs` reproduz o mesmo duelo duas vezes e cobre puxada antecipada, saída, desmonte, empate simultâneo, limite de tempo, Fera, custos e round-trip dos IDs. `tests/balance.cjs` roda 54 duelos com uma política agressiva simples e imprime vencedor, motivo e mediana.

**B2 / B3 (parcial).** A CPU agora avisa o impulso com anel, som e texto antes de executar; custos e recargas vêm de `Spin.rules`; o resultado mostra o lance decisivo, o giro gasto em comandos e os impactos. O dano de trava usa os atributos totais do pião, por decisão de design. A aceitação de B2 com guarda no momento certo ainda precisa de teste humano reproduzível.

**C3 (concluído).** Saves v2 guardam IDs estáveis de peças, lançadores, cordas e Feras; a migração de `spin.garage.v1` foi exercitada com três montagens, cores, acessórios, placar e recompensas. Uma recarga adicional não duplica nem apaga dados. A opção inválida cai apenas no encaixe afetado.

**D1 (parcial).** Véspera, Muralha e Órbita usam perfis equilibrado, defensivo e agressivo. O lançador e a corda do rival agora alimentam a velocidade e a carga do lançamento. Ainda falta medir se os três estilos produzem decisões distintas em situação documentada.

**Performance.** O cache de malhas virou LRU de 48 entradas e os previews WebGL das recompensas liberam o contexto ao sair da tela. A medição em Android físico continua em aberto.

**Testes executados.** `npm test` (contato, cenários e matriz de 54 duelos) e `node tests/smoke.cjs` (início, oficina e arena em navegador headless). Na matriz agressiva: 25 vitórias do jogador, 29 do CPU, 9 desmontes, mediana de 45,9 s. No duelo de referência sem comandos, Muralha vence no limite de 75 s com 11 impactos.

**Pendências.** C2 (gesto contínuo de segurar e soltar), D2 (setor de aceleração), D3 (áudio/vibração e movimento reduzido no desmonte), E1/E2 (circuito e coleção como meta) e o endurecimento do online com TURN, reconexão e medição de latência.

## Progresso — 2026-12-12

- **Saves:** conteúdo inválido ou incompatível é preservado; há aviso quando o armazenamento falha e opções de exportação e importação. Os testes simulam corrupção, falhas de leitura e escrita e backup. A interação em navegador e a migração antiga precisam de verificação adicional.
- **C1 / C2 (parcial):** a oficina apresenta comparação e consequências dos atributos; a puxada aceita gesto contínuo e preserva os dois cliques. Foco, toque real, leitor de tela e cancelamento do gesto em navegador ainda precisam ser verificados.
- **B2 / B4 / D1 (parcial):** um impacto controlado compara guarda válida e expirada; um cenário compara decisões de perfis e recarga. A matriz cobre 108 duelos com políticas agressiva e de observação, agrupados por montagem, rival e estádio. Ainda faltam comparação equivalente com versão anterior e avaliação humana.
- **Online:** tempos de espera e falha dos brokers têm tratamento e testes simulados de limpeza. Faltam testes entre dispositivos e redes reais; sem TURN ou retomada automática.
- **E1 (parcial):** circuito local de três etapas com progresso persistido e registro idempotente por partida. Testes simulam retomada e repetição do registro; o início do circuito e o lançamento por dois cliques foram verificados no navegador. Completar o circuito e verificar interrupções nas diferentes etapas ainda é necessário.

**Validação:** `npm test` cobre contato, cenários, matriz, saves e sinalização online simulada. Os testes de save e online usam ambiente simulado; eles não comprovam o comportamento em navegadores ou dispositivos físicos.

### B4 · Defesa perfeita, Turbina e despertar

A guarda nos 160 ms anteriores a um impacto de velocidade mínima 0,35 devolve o custo e concede 0,85 s para um impulso grátis em dobro. Na Turbina, a guarda no início do trilho compra uma segunda passagem por mais 8 de giro. O impulso na curva intercepta o rival. As 12 Feras têm quatro condições de despertar e recebem 50% de bônus no efeito principal.

Em 243 simulações de `npm test`, a estratégia de precisão venceu 15, 8 e 21 dos 27 confrontos na Caldeira, Tridente e Turbina, respectivamente. Sem comandos, foram 11, 13 e 15. A Tridente merece teste humano de posicionamento junto às saídas. `node tests/smoke.cjs` verificou as três telas.
