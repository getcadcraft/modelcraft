---
title: "Planos de corte: abra o modelo"
summary: Coloque um plano de corte para ver o interior do modelo, deslize-o pelo modelo, inverta-o ou desligue o corte.
keywords: seção, plano de seção, corte de seção, corte, recorte, interior, planta baixa, fatia, corte transversal
from: 46935400
---

Um plano de corte abre o modelo, para que você veja e trabalhe dentro dele: uma planta baixa de uma casa, o interior de um armário. O modelo não é alterado; o corte é apenas uma vista.

## Colocar um

1. Clique em {{ui:Corte}} no grupo {{ui:Câmera}}.
2. Clique em uma face. O plano é colocado sobre essa face, com quatro setas apontando para você.

   Clique longe de qualquer face para um plano em esquadro com a direção para a qual você olha com mais frequência. Pressione uma tecla de seta primeiro para deixá-lo em esquadro com o vermelho ({{key:Right}}), o verde ({{key:Left}}) ou o azul ({{key:Up}}) em vez disso.

O lado para onde as setas apontam é **cortado e removido**. Um plano colocado sobre uma face ainda não corta nada: deslize-o para dentro do modelo.

## Deslizar, inverter, desligar

Clique no contorno do plano para selecioná-lo. Em {{ui:Informações da entidade}}:

- {{ui:Ao longo das setas}} diz onde ele está. Digite uma nova distância e pressione {{key:Enter}} para deslizá-lo pelo modelo; digitar `-1m` em um plano colocado sobre uma face frontal o move 1 m para dentro do modelo.
- {{ui:Inverter}} vira as setas, para que o outro lado seja cortado e removido.
- {{ui:Ativo (corta o modelo)}}: um plano corta por vez. Marque a caixa de outro plano, ou coloque um novo, e esse é o que corta.
- Renomeie-o em {{ui:Nome}}; apague-o com {{key:Delete}} ou com a {{ui:Borracha}}.

Onde o plano atravessa um sólido fechado, o corte é preenchido com uma cor escura. Geometria que não é fechada (uma face isolada, uma caixa aberta) é cortada mas não preenchida.

## Mostrar e ocultar

Em {{ui:Vistas}}:

- {{ui:Mostrar planos de corte}} oculta os contornos e as setas dos planos (o corte permanece).
- {{ui:Mostrar cortes}} desliga o corte e mostra o modelo inteiro, sem apagar os planos.

A [vista de apresentação](topic:styles-shadows#presentation-view) também oculta os contornos.

## Coisas a saber

- O que é cortado e removido não pode ser clicado nem encaixado, então você pode desenhar sobre o que o corte mostra.
- Planos de corte, qual deles está ativo e as duas chaves são salvos no arquivo do ModelCraft. Cada alteração é uma etapa de desfazer.
- As exportações sempre contêm o modelo inteiro: um corte é uma vista, não uma edição.
- Para manter o corte como curvas, use [Contornos](topic:contours-from-objects).
