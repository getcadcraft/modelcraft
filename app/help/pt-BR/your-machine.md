---
title: Com o que sua máquina renderiza
summary: Configurações › Renderização mostra os gráficos, os núcleos do processador e a memória que este navegador permite ao aplicativo usar, e o nível que define onde a renderização começa.
keywords: sua máquina, placa de vídeo, gpu, webgpu, webgl, processador, cpu, núcleos, threads, memória, ram, memória compartilhada, isolamento, nível, velocidade, lento, velocidade de renderização, notebook, fps, taxa de quadros, medidor de velocidade, desempenho, memória de gráficos, vista lenta
from: f17b3dff
---

Abra {{ui:Configurações}} ({{key:Mod+,}}), permaneça na guia deste aplicativo e role até {{ui:Renderização}}. {{ui:Seu computador}} lista o que este navegador permite ao aplicativo usar para renderizar. Nada disso sai do seu computador.

| Linha | O que significa |
|---|---|
| {{ui:Placa de vídeo}} | A placa de gráficos que o navegador informa. "WebGPU" significa que ela consegue fazer todo o trabalho de renderização; "Somente WebGL 2" significa que a vista em tempo real e {{ui:Renderizar imagem…}} a usam (alta qualidade com o path tracer em WebGL), enquanto a renderização na vista e a fila de renderização, que precisam de WebGPU, não são oferecidas; um substituto de software significa que tudo roda no processador |
| {{ui:Processador}} | Quantos núcleos do processador o navegador informa |
| {{ui:Memória}} | Aproximadamente quanta memória o computador tem, quando o navegador informa. Alguns navegadores não informam |
| {{ui:Memória compartilhada}} | Se a página pode compartilhar memória entre seus workers. Ligada, cada núcleo pode trabalhar em uma única cópia de uma cena; desligada, cada um precisa de sua própria cópia, então uma cena grande cabe em menos núcleos ao mesmo tempo |
| {{ui:Código de processador rápido}} | Se o navegador executa o código WebAssembly mais rápido. Sem ele, usa-se um substituto mais lento |
| {{ui:Nível}} | {{ui:Placa de vídeo, alta}}, {{ui:Placa de vídeo, básica}} ou {{ui:Somente processador}}, com o motivo logo abaixo |

## O nível

O nível define onde a [vista em tempo real](topic:live-view) começa ({{ui:Para este computador}}), quantos itens dispersos ela desenha e quantas faces uma [superfície de subdivisão](topic:modifiers#subdivision-surface) pode mostrar na vista, para que um notebook com um chip gráfico integrado, ou sem placa de vídeo alguma, continue responsivo. Um chip gráfico integrado ou de celular, ou 4 GB de memória ou menos, nunca recebe {{ui:Placa de vídeo, alta}}.

:::note
Os navegadores diferem. A mesma máquina pode mostrar WebGPU em um navegador e "Somente WebGL 2" em outro. No Linux, a maioria dos navegadores ainda não tem WebGPU.
:::

## Medidor de velocidade

Quando orbitar parecer lento, escolha {{ui:Exibir}} › {{ui:Medidor de velocidade}} (ou pesquise por fps, taxa de quadros, velocidade, desempenho ou memória de gráficos). Uma pequena caixa aparece no canto inferior esquerdo da vista 3D. Ela começa desligada, e sua escolha fica guardada neste computador.

| Linha | O que significa |
|---|---|
| {{ui:Quadros por segundo}} | Quantos quadros a vista desenha por segundo enquanto você orbita, desloca ou edita. Fica na cor de aviso abaixo de 30 e na cor de erro abaixo de 15, e a dica de ferramenta diz o mesmo por extenso |
| {{ui:Quadro mais lento}} | O maior tempo que um quadro levou nos últimos cinco segundos |
| {{ui:Triângulos}}, {{ui:Draw calls}} | O que o último quadro desenhou. Menos de qualquer um dos dois torna um quadro mais barato |
| {{ui:Geometrias}}, {{ui:Texturas}} | Quantas de cada uma o lado gráfico mantém |
| {{ui:Memória de gráficos}} | Uma estimativa: o tamanho dos buffers e texturas do modelo somados. Não é o que a placa de vídeo tem ou usa, porque um navegador não informa isso a uma página |

A linha diz {{ui:Em repouso}} quando nada foi desenhado por meio segundo. A vista desenha somente quando algo muda, então, enquanto o modelo está parado, não há taxa de quadros; isso não é "0". O pequeno gráfico abaixo das linhas mostra os tempos de quadro dos últimos dez segundos. {{ui:Copiar}} coloca as linhas na área de transferência como texto, com a versão do aplicativo e o renderizador gráfico que o navegador informa, para colar em um relatório. O × fecha a caixa. A caixa nunca tira o mouse da vista, exceto nos seus dois botões.

Se a taxa estiver baixa, veja o nível acima e a linha de gráficos: um substituto de software ou {{ui:Somente processador}} é lento por natureza. Menos triângulos e chamadas de desenho (oculte o que você não usa, use componentes para peças repetidas) ajudam mais.

Ainda não implementado: o uso real de memória da placa de vídeo, o medidor nos outros aplicativos e um registro salvo em arquivo.
