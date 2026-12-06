---
title: Exportar um modelo para outros programas
summary: Escolha a exportação certa para renderização, a web, impressão 3D, BIM e BimCraft, e confira o que cada uma mantém.
keywords: imprimir, 3mf, pdf, papel, imagem, png, figura, captura de tela, renderizar, salvar vista, exportar, compartilhar, renderização, gltf, glb, collada, dae, obj, stl, impressão 3d, ifc, bim, bimcraft, enviar, outro software
from: 34f0a656
---

Exportar faz uma cópia do modelo em outro formato. Mantenha também o seu arquivo `.modelcraft`: ele é o único que guarda tudo, e o único que o ModelCraft abre diretamente.

## Exportar

1. Salve primeiro ({{key:Mod+S}}), para que o seu arquivo de trabalho fique seguro.
2. Clique em {{ui:Exportar}} no grupo {{ui:Arquivo}}.
3. Escolha o formato. O navegador baixa o arquivo, com o nome do modelo.

O modelo inteiro é exportado. Para exportar uma peça, salve, apague o restante, exporte e depois desfaça ou reabra.

## Qual formato

| Você quer | Escolha | Observações |
|---|---|---|
| Abri-lo em outro modelador 3D | {{ui:Collada (.dae)}} | Mantém grupos, grupos aninhados, componentes (compartilhados, não copiados), nomes e cores. Z para cima, metros. |
| Usá-lo em um programa de animação ou jogo | {{ui:FBX com cores (.fbx)}} | Nomes, aninhamento, componentes compartilhados, normais, coordenadas de textura e uma cor por pintura, na unidade do modelo, Y para cima. As imagens não são gravadas. |
| Renderizá-lo, ou usá-lo em um programa de visualização | {{ui:OBJ (.obj)}} ou {{ui:glTF binário (.glb)}} | OBJ é o mais amplamente lido; ele grava a posição de cada grupo como um objeto separado, mas não tem cores nem componentes compartilhados. glTF mantém componentes e cores. |
| Colocá-lo na web, em um motor de jogo ou em RA | {{ui:glTF binário (.glb)}} | Um único arquivo com tudo dentro. |
| Imprimi-lo em 3D | {{ui:Verificar para impressão 3D (STL ou 3MF)…}} | Verifica se o modelo está fechado e com as faces voltadas para o lado certo, depois grava STL ou 3MF em milímetros. Veja [Preparar um modelo para impressão 3D](topic:print-3d). {{ui:STL para impressão (.stl, milímetros)}} grava o modelo inteiro sem a verificação. |
| Abri-lo no BimCraft ou em outro programa BIM | {{ui:IFC para o BimCraft (.ifc)}} ou {{ui:IFC 4.3 para BimCraft (.ifc)}} | Cada grupo ou componente de nível superior vira um elemento de construção. O primeiro grava IFC4; o segundo grava o mesmo arquivo como IFC 4.3: ele é gravado como IFC4 e depois convertido para 4.3, com cada valor verificado contra o esquema 4.3, e a barra de status informa quantas observações a conversão gerou. |

A barra de status confirma cada exportação, por exemplo "Exportado House.stl (milímetros)." ou "Exportado House.dae (Collada 1.4.1, Z para cima, metros; componentes permanecem compartilhados)."

## Antes de exportar

- **Agrupe os seus objetos.** Collada, glTF e IFC mantêm grupos e componentes como objetos separados. A geometria solta sai como um bloco único; no IFC ela vira um elemento chamado "Geometria solta".
- **Dê nomes a eles.** Os nomes de grupos e componentes entram no Collada e no IFC, então uma parede chamada "Parede norte" chega como "Parede norte".
- **Confira o sentido das faces.** Faces que aparecem em azul-acinzentado por fora ficarão voltadas para dentro na exportação. Corrija-as com {{ui:Inverter face}} (veja [Apagar e limpar](topic:erase#a-face-facing-the-wrong-way)).
- **Para impressão,** faça das peças sólidos fechados: selecione cada grupo e confira se {{ui:Informações da entidade}} diz "Sólido: Sim". Depois, escale o modelo para o tamanho impresso, ou escale-o no software da impressora.

## Enviar um modelo ao BimCraft

1. Faça de cada parte do edifício um grupo ou componente e dê um nome a ele.
2. Escolha {{ui:Exportar}}, depois {{ui:IFC para o BimCraft (.ifc)}} (IFC4) ou {{ui:IFC 4.3 para BimCraft (.ifc)}}.
3. Abra o arquivo `.ifc` baixado no BimCraft.

Para estudos de volumetria conceitual, use {{ui:Exportar}} › {{ui:Volumetria para BimCraft…}} em vez disso: cada grupo vai como uma opção de volumetria, com pavimentos, áreas de piso e volume. Veja [Enviar volumetria ao BimCraft](topic:massing-to-bimcraft).

A exportação IFC simples não tem ligação direta entre os dois aplicativos. O IFC tem um pavimento, e cada elemento é um proxy de elemento de construção genérico, sem tipo nem propriedades: ele carrega apenas forma e nome. Grupos fechados viram formas sólidas; os abertos viram superfícies.

## Linhas sem faces

Arestas que não fazem parte de nenhuma face (linhas tipo guia, uma planta de implantação importada) vão para OBJ e Collada como linhas. glTF e STL não têm lugar para elas e as deixam de fora. Linhas-guia e {{ui:Cenas}} não são exportadas para nenhum formato.

## Salvar a vista como imagem

{{ui:Exportar}} › {{ui:Imagem da vista (.png)}} salva exatamente o que a vista 3D mostra, no tamanho que aparece na tela. {{ui:Imagem em tamanho dobrado (.png)}} a salva com o dobro da largura e o dobro da altura (para impressão ou um slide nítido), com as cotas e as marcas redesenhadas nesse tamanho, em vez de esticadas.

Para uma imagem que pareça luz do dia (céu, sol, sombras suaves, vidro), use {{ui:Exportar}} › {{ui:Renderizar imagem…}} em vez disso: veja [Renderizar uma imagem](topic:render).

Para uma imagem limpa, ative a [vista de apresentação](topic:styles-shadows#presentation-view) ({{key:Shift+P}}) antes: os eixos, as linhas-guia, os contornos de corte e a seleção ficam de fora. Ajuste a câmera, o estilo e as sombras como quiser, ou vá para uma [cena](topic:scenes); para salvar um filme em movimento das suas cenas, use {{ui:Exportar animação}} no painel {{ui:Cenas}}.

## Imprimir a vista, ou salvá-la como PDF

- {{ui:Exportar}} › {{ui:PDF da vista (.pdf)}} salva um PDF de uma página: a vista com o dobro do tamanho da tela, com as suas cotas, em uma página A4 (Letter quando o modelo está em pés e polegadas), em paisagem, com uma linha embaixo mostrando o nome do arquivo, a data e a unidade.
- {{ui:Exportar}} › {{ui:Imprimir a vista…}} coloca a mesma página na caixa de diálogo de impressão do seu navegador. Escolha uma impressora ou "Salvar como PDF".

A página mostra a vista como ela é: não há escala em uma vista em {{ui:Perspectiva}}. Para um desenho em escala, desative {{ui:Perspectiva}} e olhe de {{ui:Superior}} ou {{ui:Frontal}}, e adicione [cotas](topic:dimensions) para as medidas que importam. A [vista de apresentação](topic:styles-shadows#presentation-view) deixa de fora os eixos, as linhas-guia e a seleção; as cotas permanecem.
