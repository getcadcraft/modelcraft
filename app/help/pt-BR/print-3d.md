---
title: Preparar um modelo para impressão 3D
summary: Verifique se um modelo está fechado e com as faces voltadas para o lado certo, veja o seu tamanho, a base e os balanços, corrija o que estiver errado e baixe-o como STL ou 3MF para o seu fatiador.
keywords: impressão 3d, impressão, impressora, fatiador, stl, 3mf, estanque, fechado, variedade, sólido, furos, do avesso, balanço, suportes, base, mesa, milímetros, exportar, corrigir, reparar, esvaziar, tamanho da mesa, iniciante, espessura de parede, ferramentas de impressão
from: c03f59b2
---

Um fatiador de impressora 3D precisa de uma forma fechada: sem furos, com cada face voltada para fora e nada atravessando a si mesmo. {{ui:Exportar}} › {{ui:Verificar para impressão 3D (STL ou 3MF)…}} procura exatamente isso antes de você baixar o arquivo.

## Verificar e baixar

1. Selecione o que quer imprimir: um ou mais grupos ou componentes, ou algumas faces. Com nada selecionado, tudo o que está visível é impresso.
2. Clique em {{ui:Exportar}} no grupo {{ui:Arquivo}}, depois em {{ui:Verificar para impressão 3D (STL ou 3MF)…}}.

   A caixa de diálogo começa com uma linha: "Pronto para impressão", quantos problemas corrigir antes de imprimir, ou quantos olhar primeiro. Cada problema tem três partes: o que está errado, por que isso importa e o que fazer. Depois vêm o tamanho em milímetros, o volume, o número de triângulos e a mesa da sua impressora.

3. Se a caixa de diálogo listar coisas para corrigir, clique em {{ui:Corrigir o que for possível}} (veja abaixo). A verificação roda de novo sozinha.
4. Clique em {{ui:Baixar 3MF}} ou {{ui:Baixar STL}}.

O que é impresso é o que você vê: faces ocultas, grupos e componentes ocultos e qualquer coisa em uma etiqueta oculta ficam de fora. Os tamanhos são sempre em milímetros, a unidade que os fatiadores esperam, qualquer que seja a unidade que o modelo mostra.

:::tip
Prefira 3MF quando o seu fatiador o lê: ele mantém as cores e as unidades. O STL não tem nenhum dos dois, e os fatiadores assumem milímetros.
:::

## O que a verificação procura

Estes itens impedem uma impressão ou a estragam, e fazem a caixa de diálogo dizer "Não pronto para impressão":

| Problema | O que significa | O que fazer |
|---|---|---|
| Uma face de um lado só | Um furo: uma aresta tem uma face de um lado e nada do outro | Desenhe a face que falta (uma linha atravessando o vão muitas vezes a fecha), ou use {{ui:Corrigir}} (abaixo) |
| Compartilhada por três ou mais faces | Faces se encontram em uma aleta ou parede dentro de um sólido | Apague a face interna |
| Faces voltadas para sentidos opostos | Algumas faces apontam para dentro, outras para fora | Selecione as faces que apontam para dentro e clique em {{ui:Inverter face}} em {{ui:Informações da entidade}} |
| Do avesso | Uma peça fechada inteira aponta para dentro | Selecione as suas faces e inverta-as |
| Atravessa a si mesma | Uma peça se dobra através de si mesma | {{ui:Editar}} › {{ui:Mais}} › {{ui:Interseccionar com o modelo}}, depois apague o que está dentro. Veja [Interseccionar faces](topic:intersect) |

Estes são avisos: o modelo imprime, mas dê uma olhada antes.

- **Peças separadas se sobrepõem**, ou **se encontram face a face**: os fatiadores normalmente as fundem em uma só. Para um arquivo mais limpo, una-as com {{ui:Sólidos}} › {{ui:União}}. Veja [Ferramentas de sólidos](topic:solids).
- **Nada fica plano embaixo**: gire o modelo para que uma face repouse sobre a mesa, senão o fatiador acrescentará suportes ou um raft.
- **Inclina-se mais de 45° da vertical**: essas faces precisam de suporte. A caixa de diálogo diz quanto da superfície precisa.
- **Menos de 1 mm de largura**: provavelmente modelado na unidade errada. Confira a unidade na barra de status.

Uma peça oca (um sólido fechado dentro de outro) está bem: as suas faces apontam para o oco, e o seu volume é descontado.

## Corrigir os problemas

Em **Onde estão os problemas**, a caixa de diálogo indica cada grupo ou componente que tem algo errado (faces soltas que não estão em um grupo aparecem como "Faces fora de um grupo"), com o que está errado nele. Um componente colocado várias vezes aparece uma só vez: corrigi-lo corrige todas as cópias.

- {{ui:Mostrar}} abre esse grupo e seleciona as arestas e faces com problema, para que fiquem destacadas.
- {{ui:Corrigir o que for possível}} corrige todos de uma vez: fecha furos cujas arestas estão planas, remove faces dentro da forma e arestas soltas, e vira as faces para o lado certo. É uma única etapa: {{key:Mod+Z}} a desfaz. Depois a verificação roda de novo e mostra o que sobrou.

O que não pode ser corrigido (um furo cujas arestas não estão planas, uma peça que atravessa a si mesma) fica na lista com o que fazer à mão. {{ui:Reparar}} em **Ferramentas de impressão** vai mais longe: fecha furos que não são planos, remove pedaços soltos e faces duplicadas, e lista cada correção. Veja [Visualização de suportes, espessura de parede, esvaziamento e reparo](topic:print-tools#repair). Você também pode corrigir um grupo de cada vez: selecione-o e use {{ui:Mostrar problemas}} e {{ui:Corrigir}} em {{ui:Informações da entidade}}. Veja [Ferramentas de sólidos](topic:solids).

## Uma peça oca

{{ui:Esvaziar}} em **Ferramentas de impressão** esvazia uma peça até a espessura de parede que você der, com furos de drenagem onde você clicar. Veja [Esvaziar](topic:print-tools#hollow).

Você também pode desenhar o oco à mão: um grupo fechado dentro da peça, sem tocá-la, com todas as suas faces invertidas para que apontem para o oco. A verificação o conta como oco e desconta o seu volume; ele não é listado como algo a corrigir.

## A mesa da sua impressora

Escolha o tamanho da mesa da sua impressora em {{ui:Configurações}} › {{ui:ModelCraft}} › {{ui:Mesa da impressora 3D}}. A verificação então avisa quando o modelo é maior que a mesa, girado de qualquer maneira. Veja [Configurações](topic:settings#3d-printer-bed).

## Ferramentas de impressão

Abaixo das conclusões da caixa de diálogo, **Ferramentas de impressão** abre {{ui:Visualização de suportes}} (onde os suportes vão e aproximadamente quanto), {{ui:Espessura de parede}} (paredes finas demais para imprimir), {{ui:Esvaziar}} e {{ui:Reparar}}. Veja [Visualização de suportes, espessura de parede, esvaziamento e reparo](topic:print-tools). {{ui:Dividir para impressão}} corta um modelo grande demais para a mesa em peças com conectores e juntas numeradas: veja [Dividir um modelo grande para impressão](topic:print-split). {{ui:Imagem para imprimir…}} transforma uma foto em uma placa fina para uma impressora: veja [Imagem para imprimir](topic:picture-to-print). {{ui:Vaso e vaso de planta…}} cria um vaso ou vaso de planta imprimível, com um pires e uma tampa: veja [Vaso e vaso de planta](topic:vase-and-pot).

## Não verificado

A verificação não fatia: detalhes minúsculos que o seu bico não consegue desenhar e os suportes reais são do seu fatiador. Veja [Ainda não implementado](topic:not-built-yet#3d-printing).
