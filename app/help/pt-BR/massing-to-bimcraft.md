---
title: Enviar volumetria para o BimCraft
summary: Envie volumetrias de empurrar/puxar para o BimCraft como opções de volumetria, com pavimentos, área de projeção, área bruta de piso e volume calculados a partir de cada sólido.
keywords: volumetria, massa, conceito, opções, bimcraft, ifc, bim, empurrar puxar, pavimentos, andares, área bruta de piso, área de projeção, volume, enviar, entregar, massa do edifício, etapa 2
from: 5f62a7d1
---

## O que você vai fazer

Transforme os blocos que você modelou com empurrar/puxar em opções de volumetria que o BimCraft entende, para que o conceito siga adiante como um modelo de construção.

## Antes de começar

Transforme cada massa em um **grupo** ou **componente** e dê um nome a ele. Cada um vira uma opção. A geometria solta não é enviada.

## Enviar

1. Selecione os grupos a enviar. Sem nada selecionado, todo grupo e componente de primeiro nível é enviado.
2. Escolha {{ui:Exportar}}, depois {{ui:Volumetria para BimCraft…}}.
3. Digite o {{ui:Nome do conjunto de opções}} e a {{ui:Altura do pavimento}}.
4. Confira a lista: os pavimentos, a área de projeção, a área bruta de piso e o volume de cada opção. Escolha a {{ui:Versão do IFC}} do arquivo: {{ui:IFC 4.3 (ADD2)}} ou {{ui:IFC4 (ADD2 TC1)}}. Ela vale para Enviar e para Salvar.
5. Escolha **Enviar para o BimCraft** para abrir o BimCraft em uma nova aba com as opções, ou {{ui:Salvar como IFC}} para baixar o arquivo e abri-lo lá você mesmo.

No BimCraft, as opções aparecem em "Opções de volumetria no modelo", onde uma delas pode virar a opção atual e ser desenvolvida em paredes e lajes.

## Como um sólido vira uma massa

- **Pavimentos** são a altura do sólido dividida pela altura do pavimento, arredondada e com no mínimo um. Os pavimentos então dividem a altura do sólido igualmente, então um bloco de 10 m com pavimentos de 3 m tem 3 pavimentos de 3.33 m.
- **A área de um pavimento** é a área da seção horizontal do próprio sólido na altura desse pavimento. Um bloco que recua tem pavimentos superiores menores, e a área bruta de piso é a soma deles.
- **A área de projeção** é o contorno da seção logo acima da base do sólido.
- **O volume** é o do próprio sólido.

No arquivo IFC, cada opção é um proxy de elemento de construção (a área de projeção elevada até a altura do sólido) com um espaço por pavimento, levando a área bruta desse pavimento. Todas as opções compartilham um único edifício, com tantos pavimentos quanto a opção mais alta.

## Formas simplificadas

Um bloco reto simples vai exatamente como foi modelado. Qualquer outra coisa ainda é enviada, e a lista diz por que a forma foi simplificada:

- **Seus pavimentos não têm todos o tamanho da base** (ele recua ou tem inclinação): a massa no BimCraft é o contorno da base elevado até a altura total, mas as áreas dos pavimentos e o volume são os do próprio sólido.
- **O sólido não está fechado**: pavimentos cuja seção não pode ser fechada não são medidos e contam como zero. Feche o sólido ({{ui:Informações da entidade}} mostra "Solid: Yes") para ter valores completos.
- **Sua base tem mais de um contorno**: o maior é usado como área de projeção.

## Bom saber

- {{ui:IFC para o BimCraft (.ifc)}} é uma exportação diferente: envia apenas formas e nomes, sem pavimentos nem áreas.
- Nada é enviado a um servidor. O arquivo é entregue à aba do BimCraft neste computador.
