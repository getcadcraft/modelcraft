---
title: Esculpir uma malha
summary: Molde uma malha como argila com pincéis — desenhar, argila, suavizar, pegar, inflar, vincar, pinçar, achatar — proteja partes com uma máscara, espelhe pelo eixo X e adicione detalhe onde você esculpe.
keywords: esculpir, escultura, pincel, pincéis, argila, desenhar, suavizar, pegar, inflar, vincar, pinçar, achatar, máscara, simetria, espelhar, detalhe, topologia dinâmica, caneta, pressão, mesa digitalizadora, stylus
from: 8eb8dde6
---

A área de trabalho {{ui:Esculpir}} molda uma malha com pincéis, como com argila: arraste sobre a superfície e ela sobe, afunda, suaviza ou segue o ponteiro sob um pincel redondo, mais forte no meio e desvanecendo até nada na borda.

## Começar

Selecione uma malha e escolha {{ui:Esculpir}} na lista de áreas de trabalho. Um grupo ou componente vira uma malha primeiro, como na área de trabalho {{ui:Malha}}. Os pincéis trabalham sobre os vértices da malha, então uma malha com mais vértices recebe formas mais finas: subdivida-a primeiro ({{ui:Subdividir}} na área de trabalho Malha, ou um modificador de superfície de subdivisão que você aplica), ou ative {{ui:Detalhe}}.

## Pincéis

| Pincel | Tecla | O que faz |
| --- | --- | --- |
| {{ui:Desenhar}} | {{key:D}} | Eleva a superfície sob o pincel |
| {{ui:Argila}} | {{key:C}} | Constrói camadas planas, preenchendo primeiro as depressões |
| {{ui:Suavizar}} | {{key:S}} | Alisa as protuberâncias; segure {{key:Shift}} para suavizar com qualquer pincel |
| {{ui:Pegar}} | {{key:G}} | Puxa a superfície junto com o ponteiro |
| {{ui:Inflar}} | {{key:I}} | Infla a superfície para fora na sua própria direção |
| {{ui:Vinco}} | {{key:Shift+C}} | Corta um sulco afiado |
| {{ui:Pinçar}} | {{key:P}} | Puxa a superfície em direção ao meio do pincel |
| {{ui:Achatar}} | {{key:T}} | Pressiona a superfície em direção ao seu plano médio |
| {{ui:Máscara}} | {{key:M}} | Pinta uma máscara que protege a superfície dos outros pincéis |

Segure {{key:Ctrl}} enquanto risca para trabalhar ao contrário (rebaixar em vez de elevar, uma crista em vez de um sulco, remover a máscara), ou ligue {{ui:Remover}}.

## Tamanho e força

O tamanho do pincel é em pixels na tela, então ele parece o mesmo não importa o quanto você aproxime: {{key:[}} e {{key:]}} o tornam menor e maior, e {{key:Shift+[}} e {{key:Shift+]}} alteram a sua força. O painel mostra ambos.

Com uma caneta em uma mesa digitalizadora, pressionar mais forte deixa o pincel maior e mais forte; o painel desliga qualquer um dos dois.

## Espelho, máscara e detalhe

- {{ui:Espelhar X}} ({{key:X}}) esculpe os dois lados através do vermelho ao mesmo tempo, para faces e figuras.
- A máscara fica mais escura enquanto você esculpe. {{ui:Limpar máscara}} ({{key:Alt+M}}) a tira; {{ui:Inverter máscara}} ({{key:Ctrl+I}}) mascara o que estava livre e libera o que estava mascarado. A máscara é guardada com a malha.
- {{ui:Detalhe}} acrescenta triângulos onde você esculpe: arestas mais longas que o tamanho definido no painel (pixels na tela) são divididas sob o pincel. Precisa de uma malha de triângulos, e pede para criar uma primeiro.

Cada traço é uma etapa de desfazer.

:::note
Detalhe apenas acrescenta triângulos; não remove os que ficaram minúsculos. Um {{ui:Refazer malha}} (na área de trabalho Malha) uniformiza a malha inteira de novo.
:::

Veja também [Editar uma malha](topic:mesh-edit), [Malhas](topic:meshes) e [Modificadores em uma malha](topic:modifiers).

Uma forma feita com Inflar (veja [Curvas](topic:curves)) fica vinculada à sua curva; esculpi-la pede confirmação antes, e então encerra o vínculo.
