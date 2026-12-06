---
title: Medir e colocar linhas-guia
summary: Leia comprimentos e áreas, meça entre dois pontos com a fita e trace linhas-guia e pontos para desenhar sobre eles.
keywords: medir, fita métrica, transferidor, ângulo, linha-guia angulada, guia, linha de construção, distância, cota, comprimento, área, deslocamento, layout, ponto-guia
from: 0aa9ea92
---

## Ler dimensões sem medir

Selecione algo e olhe para {{ui:Informações da entidade}}:

- Uma aresta mostra o seu **comprimento**.
- Uma face mostra a sua **área** e quantos furos ela tem.
- Várias faces mostram a sua **área total**.
- Um grupo ou componente mostra o seu **tamanho** (largura × profundidade × altura da caixa ao redor) e, se for um sólido fechado, o seu **volume**.
- Com nada selecionado, {{ui:Informações da entidade}} mostra o tamanho do modelo inteiro.

Comprimentos e áreas usam a unidade do seletor no canto inferior direito. Um modelo em milímetros mostra áreas de 0.01 m² para cima em metros quadrados (um cômodo de 4 × 3 m aparece como "12 m²").

Enquanto você desenha, a caixa de valor mostra o comprimento, o tamanho, o raio ou a distância ao vivo, então raramente é preciso medir depois.

Para alterar um tamanho depois de desenhar, selecione uma aresta ou um grupo e digite de novo o seu comprimento ou tamanho em {{ui:Informações da entidade}}. Ou coloque uma [cota](topic:dimensions) e digite um novo comprimento nela.

## Medir entre dois pontos

1. Pressione {{key:T}} para a ferramenta {{ui:Fita métrica}}.
2. Clique em um ponto: um canto, um ponto médio, um ponto em uma face, ou o terreno. (Clicar em uma aresta faz outra coisa; veja abaixo.)
3. Mova até o segundo ponto. A ponta e a caixa de valor ({{ui:Comprimento}}) mostram a distância. Ela encaixa em pontos e nas direções vermelha, verde e azul.
4. Clique. A barra de status diz "Medido 4' 6"." e um **ponto-guia** fica no segundo ponto.

Para deixar o ponto-guia a uma distância exata, digite-a depois do primeiro clique e pressione {{key:Enter}}: ele vai na direção para a qual você está apontando.

## Colocar uma linha-guia

Uma linha-guia é uma linha tracejada sem fim, paralela a uma aresta, a uma distância que você escolhe. Use linhas-guia para marcar um recuo, uma altura de piso ou onde uma janela começa.

1. Pressione {{key:T}}.
2. Clique em uma **aresta** (não na sua extremidade). A ponta diz "Na aresta".
3. Afaste-se da aresta, para o lado em que a linha-guia deve ficar. Uma linha tracejada acompanha, paralela à aresta, e a caixa de valor ({{ui:Deslocar}}) mostra a distância.
4. Clique, ou digite o deslocamento e pressione {{key:Enter}}: `1.5m`, `5'`.

   A barra de status diz "Linha-guia a 1.5 m da aresta."

Começar sobre uma linha-guia existente cria outra guia paralela a ela, então você pode criar uma grade a partir de uma guia.

Se você digitar um deslocamento sem se afastar da aresta antes, o ModelCraft não consegue saber de que lado você quer: "Afaste-se da aresta primeiro para mostrar de que lado."

## Uma guia em ângulo: Transferidor

1. Clique em {{ui:Transferidor}} no grupo {{ui:Modificar}}.
2. Clique no centro: o ponto pelo qual a guia passa. Em uma face, o transferidor fica deitado sobre essa face; em outro lugar, fica deitado no plano. Depois desse clique, {{key:Right}}, {{key:Left}} ou {{key:Up}} o deixa em pé, em esquadro com o vermelho, o verde ou o azul (pressione de novo para desfazer).
3. Clique em um ponto que define 0°, por exemplo ao longo de uma aresta.
4. Mova até o ângulo que quiser e clique: ele encaixa em passos de 15°. Ou digite o ângulo em graus, como `22.5`, e pressione {{key:Enter}}; a guia vai para o lado onde o ponteiro está.

A linha-guia passa pelo centro nesse ângulo. Desenhe ao longo dela com {{ui:Linha}} para uma inclinação de telhado, um chanfro ou uma parede inclinada.

## Desenhar com guias

As ferramentas de desenho encaixam nas linhas-guia ("Na guia") e nos pontos-guia ("Ponto-guia"), e no ponto em que uma linha-guia cruza uma direção de eixo. Comece um retângulo onde duas guias se cruzam para posicioná-lo com exatidão.

## Remover guias

- Uma guia: clique nela com {{ui:Selecionar}} e pressione {{key:Delete}}, ou clique nela com a {{ui:Borracha}}.
- Todas as guias: com nada selecionado, clique em {{ui:Excluir todas as linhas-guia}} em {{ui:Informações da entidade}}.

As linhas-guia são salvas no arquivo `.modelcraft`. Elas não são exportadas para outros formatos.

## Imagens de referência

Para ajustar a câmera 3D a uma fotografia (para que os eixos do modelo fiquem sobre a foto), use [Ajustar foto](topic:match-photo).

{{ui:Vistas}} › {{ui:Imagens de referência...}} abre uma seção no painel lateral para imagens sobre as quais você quer desenhar: uma foto, uma planta digitalizada, um esboço. Escolha o plano primeiro ({{ui:Terreno}}, {{ui:Parede frontal}}, {{ui:Parede direita}}, ou {{ui:Face selecionada}} depois que você selecionar uma face), depois {{ui:Adicionar uma imagem...}} (PNG, JPEG ou WebP; uma imagem grande é reduzida a 2048 pixels no seu lado mais longo).

- **Mantida no arquivo, não no modelo.** A imagem é salva com o modelo, mas nunca é um sólido nem uma face, nunca encaixa nem é selecionada, e nunca aparece em uma exportação ou renderização. Uma imagem da vista (uma captura de tela que você salva) mostra o que está na tela, inclusive as imagens; então oculte-as antes se não quiser que apareçam.
- **Transparente, ocultar, bloquear.** O controle deslizante define o quanto ela é transparente; {{ui:Ocultar}} para de desenhá-la; {{ui:Bloquear}} impede {{ui:Mover}}, {{ui:Escala}}, alterações digitadas e inversões até que você a desbloqueie.
- **Largura, giro, inversão.** Digite a sua largura (na unidade do modelo) ou um ângulo, ou use {{ui:Girar 90}}, {{ui:Inverter esquerda-direita}} e {{ui:Inverter cima-baixo}}. {{ui:Colocar em:}} a move para outro plano.
- **Mover.** Clique em um ponto da imagem, depois clique onde ela deve ir.
- **Escala.** Clique em dois pontos da imagem cuja distância real você conhece, depois digite essa distância (por exemplo `12 m`). A imagem cresce ou encolhe em torno do primeiro ponto, de modo que os dois pontos fiquem exatamente nessa distância.
- **Endireitar.** Para uma foto tirada inclinada: clique nos quatro cantos de algo de tamanho conhecido na foto (superior esquerdo, superior direito, inferior direito, inferior esquerdo), depois digite o tamanho dele como `6 m x 4 m`. A imagem é redesenhada como se fosse vista de frente, com 6 m de largura, e colocada onde você clicou. Cantos que se cruzam ou estão alinhados são recusados. A foto original não é mantida: {{ui:Desfazer alteração da imagem}} a traz de volta.

O painel tem o seu próprio Desfazer e Refazer (30 etapas), separado do modelo.
