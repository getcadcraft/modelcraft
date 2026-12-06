---
title: Objetos de curva
summary: Desenhe curvas Bézier, NURBS e de segmentos retos, dê a elas espessura, largura ou afunilamento, preencha as planas, defina texto como curva e transforme-as em malhas.
keywords: curva, curvas, bezier, nurbs, spline, splines, caminho, tubo, cano, cabo, corda, chanfro, extrudar, afunilar, inclinação, raio, preencher, perfil, texto, letras, logotipo, curva para malha
from: 7b51a913
---

Um **objeto de curva** é uma curva que forma uma figura: um tubo ao longo dela (chanfro), uma faixa (extrudar), uma corneta que afunila (afunilar) ou, quando ela é plana e fechada, uma placa preenchida ou letras. A figura segue a curva: mova um ponto e o tubo se move junto. Quando a figura estiver certa, transforme-a em uma malha.

## Adicionar uma curva

Escolha {{ui:Curva}} na lista de {{ui:Área de trabalho}} e pressione {{ui:Adicionar}}:

| Tipo | O que é |
| --- | --- |
| Curva Bézier, círculo Bézier | Passa pelos seus pontos; cada ponto tem duas alças que definem a direção da curva |
| Curva NURBS, círculo NURBS, Caminho | Suave, desenhada em direção aos seus pontos (começa e termina nas suas extremidades); cada ponto tem um peso |
| Texto | O seu texto como contornos de letras planas e preenchidas |

Uma curva nova recebe um tubo fino para que possa ser vista e selecionada; defina a profundidade do chanfro como 0 para uma curva pura.

Você também pode partir de algo desenhado: selecione um arco, um círculo, um polígono ou uma curva desenhada na área de trabalho Modelo e pressione {{ui:Criar um objeto de curva}} em {{ui:Informações da entidade}}. As linhas desenhadas permanecem.

## Editar os pontos

Dê um duplo clique em um objeto de curva (ou selecione-o e escolha {{ui:Curva}}) para editá-lo.

- Clique em um ponto ou alça (Shift adiciona ou remove); arraste para mover. Arraste sobre um espaço vazio para selecionar com uma caixa.
- {{ui:Estender}} ({{key:E}}, ou {{key:Ctrl}} + clique) adiciona um ponto depois da extremidade selecionada, na posição do ponteiro.
- {{ui:Subdividir}} ({{key:W}}) coloca um ponto entre cada par de vizinhos selecionados; uma Bézier mantém a sua forma.
- {{ui:Mover}}, {{ui:Girar}} e {{ui:Escala}} movem os pontos selecionados com o ponteiro (teclas do modelador {{key:G}} {{key:R}} {{key:S}}, teclas de empurrar/puxar {{key:M}} {{key:Q}} {{key:S}}); clique para manter, {{key:Esc}} para cancelar.
- {{ui:Fechar}} ({{key:C}}) fecha uma spline aberta ou abre uma fechada; {{ui:Inverter}} ({{key:Shift+R}}) a percorre no sentido contrário.
- Alças Bézier: {{ui:Suavizar}} ({{key:V}}) as posiciona para uma curva suave, {{ui:Canto}} ({{key:Shift+V}}) as aponta para os vizinhos, {{ui:Livre}} ({{key:Alt+V}}) as deixa onde você as colocou. Arrastar uma alça a torna livre.
- {{ui:Bézier}}, {{ui:NURBS}} e {{ui:Poli}} mudam o tipo das splines selecionadas, mantendo os pontos.

Cada alteração é um único passo de desfazer.

## Forma

As configurações estão no painel (e em {{ui:Informações da entidade}} na área de trabalho Modelo):

- **Forma:** curvas 3D seguem qualquer direção; uma curva plana permanece no seu próprio plano e pode ser preenchida.
- **Preencher splines fechadas** (plana): os contornos viram uma placa; um contorno dentro de outro é um furo, então as letras mantêm os seus furos.
- **Extrudar:** metade da largura da faixa (curvas abertas ou 3D), ou metade da espessura da placa (preenchida).
- **Profundidade do chanfro** e **arredondamento:** um tubo redondo ao longo da curva (com extrudar: uma faixa arredondada); em uma forma preenchida, uma aresta arredondada.
- **Fechar as extremidades:** tampas em um tubo aberto.
- **Afunilar ao longo:** escala de modo uniforme ao longo de cada spline, por exemplo `1, 0.2` para uma corneta, `0, 1, 0` para um fuso.
- **Suavidade** e, para NURBS, **ordem**: quão fina é a curva desenhada e quão suave ela é (2 retas … 6 mais suave).
- Com pontos selecionados: **raio** (a espessura do tubo ali, multiplicada pelo chanfro), **inclinação** (gira a faixa em torno da curva) e, para NURBS, **peso**.

Modificadores funcionam sobre um objeto de curva como em uma malha: uma matriz ao longo dela, um espelhamento, uma superfície de subdivisão. Veja [Modificadores em uma malha](topic:modifiers).

## Inflar uma curva fechada

Desenhe o contorno de uma almofada, de uma folha ou de um logotipo macio e obtenha o sólido inflado em uma única etapa. Abra um objeto de curva plano e fechado na área de trabalho {{ui:Curva}} (um círculo Bézier, uma spline fechada, texto como curva) e escolha {{ui:Inflar}}; ele também está no grupo {{ui:Desenhar}} da área de trabalho Modelo quando um único objeto de curva plano e fechado está selecionado.

Um objeto novo aparece ao lado da curva enquanto um painel permanece aberto; altere-o em tempo real, depois {{ui:OK}} o mantém como uma etapa de desfazer, e {{ui:Cancelar}} não deixa nada.

- **Altura:** um comprimento, ou uma fração da parte mais larga (**Altura é** uma fração: 0.5 faz de um círculo uma bola).
- **Perfil:** Redondo (uma lente macia), Topo plano (uma almofada com um meio nivelado) ou Pontudo (uma tenda). Fica mais alto onde a forma é mais larga e baixo em uma ponta estreita.
- **Lados:** os dois lados, ou um lado com um dorso plano.
- **Detalhe:** o espaçamento dos pontos. Menor é mais suave e gera muito mais triângulos; formas mais estreitas que o espaçamento saem planas.
- **Seguir a curva:** enquanto marcado, editar a curva reconstrói a forma. Editar a própria forma nas áreas de trabalho {{ui:Malha}} ou {{ui:Esculpir}} pede confirmação antes e então encerra o vínculo (ele não pode ser vinculado de novo).

Contornos com furos (um anel, a letra O) permanecem abertos no meio. O resultado é uma malha fechada sem arestas abertas, então a verificação de impressão 3D a aceita. As faces são triângulos, inclusive na borda. Inflar recusa, com uma mensagem e sem criar nada, uma curva que está aberta, dobrada para fora do seu plano ou que se cruza.

Não implementado: alturas diferentes em pontos marcados. Não testado: contornos com mais de 5.000 pontos e textos com muitas pequenas ilhas.

## Transformar em malha

{{ui:Para malha}} (na área de trabalho Curva ou em {{ui:Informações da entidade}}, {{ui:Curva para malha}}) transforma o objeto de curva na malha que ele mostra agora; os seus modificadores permanecem por cima. Depois edite-a na área de trabalho {{ui:Malha}}. Desfazer a transforma de volta.

Para obter curvas de um sólido, corte-o em níveis com [Contornos](topic:contours-from-objects).

Veja também [Malhas](topic:meshes) e [Editar uma malha](topic:mesh-edit).
