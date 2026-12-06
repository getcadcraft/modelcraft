---
title: Editar uma malha na área de trabalho Malha
summary: Selecione vértices, arestas e faces de uma malha, mova-os, e extrude, recue, chanfre, corte, mescle, preencha e faça pontes entre eles, com qualquer um dos estilos de teclas.
keywords: malha, modo de edição, área de trabalho malha, vértice, vértices, aresta, arestas, face, faces, extrudar, recuar, chanfrar, cortar laço, faca, bissetar, rodar, mesclar, dissolver, preencher, preenchimento em grade, ponte, subdividir, deslizar, edição proporcional, queda, área de trabalho
from: 4f44e48e
---

A área de trabalho **Malha** edita uma [malha](topic:meshes) ponto a ponto: seus vértices, arestas e faces. A geometria de empurrar/puxar continua na área de trabalho **Modelo**.

## Abrir

- Escolha {{ui:Malha}} na lista {{ui:Área de trabalho}} da barra de ferramentas, depois de Arquivo, Editar e Câmera. A malha selecionada abre para edição; um grupo ou componente selecionado é convertido em malha antes (uma etapa de desfazer).
- Ou clique duas vezes em uma malha, ou, com as teclas de modelagem, selecione-a e pressione {{key:Tab}}.
- Sem nada selecionado, o painel oferece malhas para adicionar: plano, grade, cubo, círculo, cilindro, cone, esfera, esfera icosaédrica e toro. Uma nova vai para onde a vista está olhando e abre para edição.

{{ui:Voltar ao Modelo}} (ou a lista, {{key:Tab}} com as teclas de modelagem, {{key:Esc}} com nada selecionado nas teclas de empurrar/puxar) volta ao Modelo com a malha selecionada. Enquanto a área de trabalho Malha está aberta, o restante do modelo fica esmaecido e as ferramentas de desenho do Modelo ficam recolhidas.

## Selecionar

| Faça | Para |
|---|---|
| {{key:1}} {{key:2}} {{key:3}} | Selecionar vértices, arestas ou faces |
| Clique | Seleciona um; {{key:Shift}}+clique adiciona ou remove |
| Arrastar uma caixa | Seleciona o que está dentro e visível; {{key:Shift}} adiciona, {{key:Ctrl}} remove |
| {{key:Alt}}+clique em uma aresta, ou clique duplo nela | Seu laço de arestas (um laço de faces no modo de faces; a borda inteira em uma aresta aberta) |
| {{key:Ctrl}}+{{key:Alt}}+clique em uma aresta | Seu anel de arestas |
| Clique triplo | Tudo unido a ele |

O grupo {{ui:Selecionar}} também tem {{ui:Todos}}, {{ui:Conectados}}, {{ui:Laço}}, {{ui:Anel}}, {{ui:Mais}} e {{ui:Menos}}.

## Mover, girar, escalar

{{ui:Mover}}, {{ui:Girar}} e {{ui:Escala}} começam a partir do ponteiro: mova-o, depois clique ou pressione {{key:Enter}} para soltar a seleção, ou {{key:Esc}} para cancelar. {{key:X}}, {{key:Y}} ou {{key:Z}} (ou as setas) travam um eixo. Digite uma distância, um ângulo ou um fator para um valor exato — [cálculos](topic:value-box#calculations) também funcionam.

**Edição proporcional** ({{ui:Proporcional}}, ou o painel): vértices próximos da seleção acompanham um movimento, cada vez menos quanto mais distantes estiverem, até o alcance que você definir, com a queda escolhida. Ative {{ui:Somente ao longo da malha}} para medir ao longo das arestas, e não em linha reta.

{{ui:Deslizar}} move um laço de arestas selecionado ao longo das arestas ao lado dele.

## Alterar a forma

| Ferramenta | Faz |
|---|---|
| {{ui:Extrudar}} | Puxa as faces selecionadas ao longo da sua normal, com novas faces laterais (ou cria faces a partir de arestas de borda abertas). Digite a distância |
| {{ui:Recuar}} | Uma faixa dentro do contorno das faces selecionadas; pressione {{key:I}} de novo para cada face separadamente |
| {{ui:Chanfrar}} | Corta as arestas selecionadas (ou, com {{key:Ctrl}}+{{key:Shift}}+{{key:B}}, os vértices) com uma largura; a roda ou as teclas de mais e menos adicionam segmentos para uma aresta arredondada |
| {{ui:Cortar laço}} | Aponte para uma aresta: novos laços atravessam o anel de faces de quatro lados; a roda define quantos; clique para cortar |
| {{ui:Faca}} | Clique em pontos de arestas ou cantos; {{key:Enter}} corta em linha reta pelas faces entre eles, como você os vê |
| {{ui:Bissetar}} | Desenhe uma linha na tela: as faces selecionadas (ou todas) são cortadas ao longo dela |
| {{ui:Rodar}} | Gira as faces selecionadas ou arestas abertas em torno do eixo azul, em passos (a roda os define); uma volta completa fecha |
| {{ui:Subdividir}} | Corta as arestas selecionadas ao meio; faces inteiras viram uma grade |
| {{ui:Mesclar}} | Os vértices selecionados viram um só, no seu centro |
| {{ui:Dissolver}} | Tira a seleção, mas mantém a superfície: as faces se unem |
| {{ui:Preencher}} | Uma face atravessando uma borda aberta selecionada (ou entre duas arestas abertas) |
| {{ui:Preenchimento em grade}} | Preenche uma borda aberta com um número par de arestas com uma grade de quadriláteros |
| {{ui:Ponte}} | Une dois laços de arestas abertos selecionados com faces |
| {{ui:Vinco}} | Quão nítidas as arestas selecionadas permanecem quando a malha é suavizada por uma superfície de subdivisão: afaste-se do centro, use a roda (passos de 0.1) ou digite de 0 a 1. O painel mostra o vinco das arestas selecionadas e também aceita um valor digitado. Arestas com vinco são desenhadas em magenta |
| {{ui:Espelhar}}, {{ui:Suavizar}}, {{ui:Excluir}} | Inverte faces; suaviza vértices em direção aos vizinhos; apaga conforme o modo de seleção |

Cada uma é uma etapa de desfazer. Coordenadas de textura, cores e pesos passam para as novas faces e vértices.

## Refazer malha

{{ui:Refazer malha}} refaz a malha inteira como triângulos iguais de um só tamanho, definido quando você a pressiona (menor é mais fino e mais lento). Ela fecha furos, une peças que se sobrepõem e iguala uma malha que a escultura esticou. Arestas vivas saem levemente arredondadas. UVs, pintura e vincos recomeçam. Uma etapa de desfazer.

## Retopologia

Para criar uma malha nova e mais limpa sobre uma detalhada (uma escultura, um escaneamento), escolha a detalhada em {{ui:Retopologia}} › **Construir sobre** no painel, depois:

- **Fazer snap dos pontos movidos sobre ela:** os pontos que você move e as arestas que você extrudar caem sobre a superfície dela.
- **Colocar os pontos selecionados sobre ela** move agora os pontos selecionados para cima dela (uma etapa de desfazer).
- **Mostrar as arestas desta malha na frente** desenha a malha que você está construindo sobre a superfície, para que você a veja.

## Ajustar a última operação

Depois de {{ui:Recuar}}, {{ui:Chanfrar}}, {{ui:Cortar laço}}, {{ui:Subdividir}}, {{ui:Suavizar}}, {{ui:Preenchimento em grade}} ou {{ui:Rodar}}, o painel mostra as suas configurações (largura, segmentos, perfil, cortes …). Altere uma delas e a operação é refeita desde o início, ainda como uma etapa de desfazer.

## Teclas

| | Teclas de empurrar/puxar | Teclas de modelagem |
|---|---|---|
| Mover, girar, escalar | {{key:M}} {{key:Q}} {{key:S}} | {{key:G}} {{key:R}} {{key:S}} ({{key:G}} duas vezes desliza) |
| Extrudar, recuar | {{key:P}}, {{key:F}} | {{key:E}}, {{key:I}} |
| Apagar | {{key:E}} ou {{key:Delete}} | {{key:X}} ou {{key:Delete}} |
| Vinco | {{key:Shift+C}} | {{key:Shift+E}} |
| Selecionar tudo, nada, inverter | {{key:Ctrl+A}}, {{key:Esc}}, {{key:Ctrl+I}} | {{key:A}}, {{key:Alt+A}}, {{key:Ctrl+I}} |
| Ambos | {{key:Ctrl+B}} chanfrar, {{key:Ctrl+R}} cortar laço, {{key:K}} faca | o mesmo, e {{key:F}} preencher, {{key:M}} mesclar, {{key:Ctrl+X}} dissolver, {{key:L}} / {{key:Ctrl+L}} conectados, {{key:Alt+N}} espelhar, {{key:O}} proporcional, {{key:Shift+V}} deslizar vértice |

Veja também [Malhas](topic:meshes), [Modificadores em uma malha](topic:modifiers) e [Ainda não implementado](topic:not-built-yet).
