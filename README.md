# Spin Arena

[Jogar no GitHub Pages](https://eddiericobom.github.io/Spin/) · [Roadmap de desenvolvimento](ROADMAP.md) · [Guia para a próxima IA](AGENTS.md)

Jogo de duelos de piões em 3D para navegador. Monte um conjunto com seis peças, escolha lançador e corda, acerte a puxada e enfrente um rival sorteado ou outro jogador. O projeto usa JavaScript e WebGL, sem dependências nem compilação.

## Primeiro duelo

1. Escolha um dos três conjuntos na garagem. Cada um guarda sua própria montagem.
2. Na oficina, alterne entre núcleo, anel, disco, mecanismo, eixo e ponta. Arraste o modelo para inspecioná-lo ou use **Separar peças**. Passar o mouse ou o foco por uma opção mostra a diferença de atributos antes de equipar. As mudanças ficam salvas no navegador.
3. São 91 peças nos seis encaixes. No começo, três estão liberadas em cada encaixe; as demais entram na coleção pelas vitórias. Escolha também entre quatro lançadores e quatro cordas. **Torque + Chicote** dá a maior força e exige precisão. **Mira + Longa** oferece uma janela maior e desvio pequeno.
4. Defina a **Fera Bit** no núcleo: são doze símbolos com elementos e efeitos próprios. No duelo, ela pode ser invocada uma vez, depois dos primeiros três segundos.
5. Entre na arena, escolha estádio, adversário e ângulo. Clique em **Preparar puxada** e depois em **Soltar corda** quando o marcador entrar na faixa verde. A corda acompanha a puxada e o pião cai do lançador para a arena. O botão de som guarda sua preferência para o próximo duelo. As peças do rival são sorteadas a cada duelo; Véspera, Muralha e Órbita têm perfis de IA diferentes.
6. Use **Impulso** ou Espaço (3 de giro) para investir contra o adversário, **Guarda** ou G (2 de giro) para amortecer um choque e **Esquiva** ou E (4 de giro) para cortar de lado antes do contato. A esquiva recarrega em 2,4 s. Use **Fera** ou F para invocar a Fera Bit uma vez. Nenhum comando gasta trava: ela só cai com impactos e Feras Bit. O contorno verde identifica seu pião. As aberturas em coral são saídas.
7. A rodada acaba por saída, desmonte, fim do giro ou tempo esgotado em 75 s. O replay aproxima a câmera da queda e, no desmonte, as seis peças se separam. Dois piões eliminados no mesmo passo empatam. O resultado mostra o lance decisivo, o giro gasto em comandos e os impactos. Após a vitória, escolha uma das peças oferecidas para desbloquear. Use **Jogar de novo** para outra puxada.

## Duelo online

Na arena, abra **Duelo online**, crie uma sala e compartilhe o código de seis caracteres. A sinalização usa brokers MQTT públicos; a partida segue por um canal de dados WebRTC criptografado. O anfitrião simula o duelo e o visitante envia os comandos. Usem a mesma versão do jogo, em HTTPS ou localhost; sair da arena encerra a sala.

Se a busca ou a conexão falhar, saia da sala e tente novamente. A conexão usa STUN, sem servidor TURN: algumas redes podem impedir o duelo. Não há retomada automática após uma desconexão.

## Progressão

- **Peças:** cada vitória oferece até três peças ainda bloqueadas. A escolhida entra na coleção daquele navegador.
- **Feras Bit:** doze símbolos com efeitos como recuperar giro, reforçar a guarda, empurrar o rival ou quebrar trava. A Fera equipada aparece gravada no núcleo e ilumina a arena quando invocada.
- **Registro:** vitórias, total de duelos, montagens, coleção e recompensas pendentes ficam no `localStorage` da origem, em `spin.garage.v2`. Saves antigos de `spin.garage.v1` são migrados automaticamente. Não há conta nem sincronização entre navegadores.

## Como expandir

| Arquivo | Responsabilidade |
|---|---|
| `src/catalog.js` | Peças, montagens iniciais, atributos derivados, perfis dos estádios e Feras Bit. |
| `src/launcher.js` | Lançadores, cordas e conversão do tempo de soltura em força e desvio. |
| `src/model.js` | Malha das seis peças, compartilhada pela bancada e pela arena. |
| `src/contact.js` | Contorno arredondado das peças, amostras de contato e impulso no ponto do choque. |
| `src/battle.js` | Movimento, colisões, IA, comandos, Feras Bit e condições de vitória. A simulação avança a cada 1/60 s. |
| `src/arena-gl.js` | Estádio WebGL, câmera de combate e replay, materiais, luzes de contato e destroços. |
| `src/preview-gl.js` e `src/launch-gl.js` | Bancada de inspeção em perspectiva e conjunto de lançamento articulado. |
| `src/online.js` | Salas por código, sinalização MQTT e canal WebRTC do duelo online. |
| `src/app.js` | Navegação, controles, recompensas, salvamento e ciclo da partida. |
| [Referências de design](docs/referencias.md) | Brinquedos, catálogo de jogos e decisões derivadas de críticas. |

Para acrescentar uma peça, adicione uma opção ao fim da lista do encaixe com nome, descrição, perfil, massa e modificadores. A oficina lê os seletores do catálogo e os saves v2 usam IDs estáveis; preserve os IDs existentes ao reordenar ou remover opções. Para criar um estádio circular, acrescente um perfil a `Spin.arenas`. Para criar uma Fera Bit, acrescente a entrada em `Spin.beasts`, o texto em `Spin.beastEffects` e o caso correspondente em `Spin.action`. Os custos, recargas, perfis de IA e o limite de tempo ficam em `Spin.rules` em `src/battle.js`.

## Rodar localmente

A partir da pasta que contém o diretório `Spin`, execute `python -m http.server 8000 --bind 127.0.0.1` e abra `http://127.0.0.1:8000/Spin/`. Servir em `/Spin/` reproduz os caminhos do Pages e evita diferenças entre o teste local e o site publicado.

O teste de física roda sem navegador: `node tests/contact.cjs`. A suíte completa inclui cenários reproduzíveis e uma matriz de balanceamento: `npm test` (no PowerShell, `npm.cmd test`). O teste de fumaça abre as três rotas em um Chrome/Edge headless: `node tests/smoke.cjs`.
