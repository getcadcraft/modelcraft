---
title: Suportes, espessura de parede, esvaziamento e reparo
summary: Veja onde uma impressão precisa de suportes e aproximadamente quanto, encontre paredes finas demais para imprimir, esvazie uma peça até uma espessura de parede com furos de drenagem e repare uma malha com cada correção listada.
keywords: impressão 3d, nervura de suporte, suporte de quebra, impressão inclinada, imprimir de lado, suportes, visualização de suportes, balanço, suportes em árvore, espessura de parede, paredes finas, bico, esvaziar, casca, furo de drenagem, resina, reparar, corrigir malha, não variedade, faces invertidas, furos, pequenas partes, autointerseção, sobreposição, unir
from: f9845e00
---

Quatro ferramentas para deixar um modelo pronto para uma impressora 3D. Abra {{ui:Exportar}} › {{ui:Verificar para impressão 3D (STL ou 3MF)…}}; a linha **Ferramentas de impressão** da caixa de diálogo tem {{ui:Visualização de suportes}}, {{ui:Espessura de parede}}, {{ui:Esvaziar}} e {{ui:Reparar}}. Cada uma abre como um cartão sobre a vista; {{ui:Fechar}} (a cruz) o fecha e tira também as suas marcas. Um cartão aparece por vez.

Cada ferramenta trabalha sobre o que será impresso: a seleção, ou tudo o que está visível quando nada está selecionado. {{ui:Esvaziar}} e {{ui:Reparar}} precisam de um grupo, componente ou malha selecionado, porque mudam a peça.

## Visualização de suportes

As faces que se inclinam para fora mais que o **ângulo de balanço** a partir da vertical são sombreadas em vermelho, e suportes simples são desenhados a partir delas (em laranja) até a mesa, ou até a parte do modelo abaixo delas.

- **Ângulo de balanço**: 45° é o que a maioria das impressoras consegue sem suporte. Aumente-o para uma impressora que faz pontes bem.
- **Colunas**: uma coluna reta a cada 3 mm sob cada balanço. A estimativa as conta como um padrão de suporte de 15%.
- **Árvore**: pontos próximos se unem em um tronco sob o seu meio; nenhum ramo se inclina mais de 45°. As árvores costumam gastar menos material e tocam a mesa em menos pontos.

O cartão diz quanta superfície precisa de suporte, quantos pontos de suporte há e aproximadamente quanto material eles gastam. Suportes que se apoiam no modelo (e não na mesa) são contados: deixam marcas ali. Com uma mesa de impressora escolhida em {{ui:Configurações}}, a mesa é desenhada sob o modelo.

:::note
Isto é uma visualização, não um fatiador: o seu fatiador decide os suportes reais. Em um balanço muito grande, os pontos de suporte são espalhados mais amplamente para que a visualização continue rápida; o cartão informa isso.
:::

## Nervura de suporte

Uma peça que se inclina, como um letreiro plano impresso em pé sobre a sua borda longa e inclinado para trás 30°, pode ser impresso sem os suportes do fatiador se uma parede fina ficar sob ela. A **nervura de suporte** é essa parede: fica em pé sobre a mesa, para a uma pequena **folga** abaixo da peça, e toca a peça só em uma fileira de pequenos dentes, então sai depois da impressão.

Selecione um sólido e escolha {{ui:Sólidos}} › {{ui:Nervura de suporte…}} (ou pesquise por suporte, nervura, quebra, inclinado ou inclinação). A linha na janela dá o comprimento da nervura, a altura máxima, o volume e o número de dentes, e é recalculada a cada alteração.

- **Direção**: ao longo do lado mais longo da peça vista de cima, ou ao longo de X ou Y. Para um letreiro inclinado, escolha a direção através da inclinação: o topo da parede então acompanha a face.
- **Deslocamento**: move a nervura de lado a partir do meio. **Nervuras** e **Espaçamento** criam várias, espaçadas igualmente em torno do deslocamento.
- **Espessura** e **Pé**: a parede é fina para que quebre; o pé é uma faixa mais larga e baixa sobre a mesa, para que a parede fique em pé durante a impressão.
- **Folga** e **Dentes**: a parede para uma folga abaixo da peça; um dente a cada tantos milímetros faz a ponte sobre essa folga e chega 0.05 mm para dentro da peça. Se a nervura grudar com força demais, aumente a folga ou espace os dentes mais ou menos. Se ela soltar, diminua a folga ou acrescente dentes.
- **Apoiar no plano do chão**: desligado, a mesa é o ponto mais baixo do sólido; ligado, as nervuras descem até o plano do chão.

A nervura é recusada quando a peça já se apoia na mesa ao longo da linha, quando mais de uma coisa está selecionada, ou quando a seleção não é um sólido fechado.

:::note
Os números são valores iniciais: ajuste-os na sua impressora. A nervura é um sólido próprio, em um grupo novo ao lado da peça; imprima-a junto com a peça. Ela não segue a peça se você a mover ou girar depois: faça-a de novo. A própria peça não é alterada.
:::

## Espessura de parede

Cada face é medida em linha reta através do sólido até o outro lado. Paredes abaixo da **espessura mínima a permitir** ficam vermelhas, e paredes abaixo de uma vez e meia essa medida ficam laranja: imprimem, mas podem sair fracas.

As áreas finas são listadas, a mais fina primeiro, com a sua espessura e o seu tamanho. {{ui:Mostrar}} gira a câmera para ela.

Uma impressora não consegue fazer uma parede mais fina que cerca de duas larguras do seu bico: 0.8 mm para o bico comum de 0.4 mm (o início). Impressoras de resina conseguem menos; confira o guia da sua impressora.

Em um modelo muito grande, só algumas faces lançam um raio, e as outras assumem a espessura dos vizinhos; o cartão diz quantas foram medidas.

## Esvaziar

Esvaziar mantém o exterior como está e retira o interior, deixando as paredes tão espessas quanto você pedir. Impressões em resina gastam menos resina e puxam menos a placa de construção; impressões em filamento gastam menos plástico do que um preenchimento faria.

1. Selecione o grupo, componente ou malha, depois abra {{ui:Esvaziar}}.
2. Defina a **parede** (2 mm para começar) e a largura dos **furos de drenagem**.
3. Para uma impressão em resina, clique em {{ui:Posicionar furo de drenagem}}, depois clique no exterior do modelo onde ele deve ir: embaixo, perto da placa de construção, para que a resina líquida escorra. Coloque quantos precisar; cada um aparece como um círculo azul e é listado com {{ui:Remover}}.
4. {{ui:Visualizar}} diz quanto o esvaziamento tira.
5. {{ui:Esvaziar}} faz a alteração: uma etapa que {{key:Mod+Z}} desfaz.

O resultado é um sólido fechado que a verificação de impressão 3D aceita: o ModelCraft confere antes e não muda nada se ele não passar. Onde o modelo é mais fino que duas paredes, ele fica sólido. O resultado é um grupo cujas faces planas são faces únicas, então você pode continuar modelando com {{ui:Empurrar/puxar}}; uma peça curva esvaziada na grade fina geralmente tem faces demais para isso e vira uma malha, e a linha de status diz qual.

:::tip
Para a maioria das formas, o interior é o exterior deslocado para dentro exatamente pela parede. Onde cantos ou partes finas tornam isso impossível, o ModelCraft segue o exterior à distância da parede em uma grade fina; o cartão então informa quão perto está (dentro de uma fração de milímetro).
:::

## Reparar

{{ui:Reparar}} examina a peça selecionada do jeito que o fatiador de uma impressora a verá, corrige o que pode ser corrigido com segurança e lista cada correção:

| Corrige | O que isso significa |
|---|---|
| Triângulos sem área | removidos |
| Um triângulo desenhado duas vezes | uma cópia mantida; uma face desenhada costas com costas consigo mesma (sem espessura) é removida |
| Pedaços soltos abaixo de 0.5 mm | removidos |
| Triângulos voltados para o sentido errado | virados para combinar com os vizinhos |
| Furos, planos ou não | fechados com um leque de novos triângulos a partir do meio de cada furo |
| Uma peça do avesso | virada para fora (um oco dentro de outra peça é deixado como está: ele deve apontar para dentro) |

{{ui:Corrigir as seguras}} faz todas elas em uma única etapa que {{key:Mod+Z}} desfaz, e a linha de status lista cada correção. A peça corrigida vira um grupo cujas faces planas são faces únicas. Se ainda não fechar (algo em **Deixado para você** permanece), ou se tiver faces demais para um grupo, vira uma malha: as faces continuam triângulos, e as faces planas ainda parecem planas. A linha de status diz qual. {{ui:Unir partes sobrepostas}} funciona do mesmo jeito.

O que não pode ser corrigido com segurança fica listado em **Deixado para você** e marcado em roxo na vista, com {{ui:Mostrar}}:

- **Arestas onde três ou mais faces se encontram**: decida qual face pertence e apague as outras.
- **Uma peça que atravessa a si mesma**: mova ou refaça essa parte. Veja [Interseccionar faces](topic:intersect).
- **Furos grandes ou emaranhados demais para fechar**: desenhe faces atravessando-os.
- **Peças separadas que se sobrepõem**: os fatiadores as fundem de qualquer forma. {{ui:Unir partes sobrepostas}} as torna um único corpo fechado (refaz as faces onde se encontram, por isso é um botão separado, nunca feito por você).

Para grupos de empurrar/puxar você também pode corrigir um de cada vez em {{ui:Informações da entidade}} › {{ui:Mostrar problemas}} / {{ui:Corrigir}}, o que mantém as faces que você desenhou. Veja [Ferramentas de sólidos](topic:solids).

Relacionados: [Preparar um modelo para impressão 3D](topic:print-3d) · [Vaso e vaso de planta](topic:vase-and-pot) · [Grade de caixa e base](topic:grid-bin-and-baseplate) · [Estilo Iniciante](topic:beginner) · [Ainda não implementado](topic:not-built-yet#3d-printing)
