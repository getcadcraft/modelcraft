---
title: Abrir, salvar, importar e exportar
summary: O arquivo do ModelCraft, o que você pode trazer e enviar, onde os arquivos ficam e o que muda off-line e entre navegadores.
keywords: tamanho do arquivo, arquivo grande, mapa de tamanho, o que deixa o arquivo grande, abrir, salvar, importar, exportar, arquivo, 3dm, skp, recuperar, salvamento automático, recentes, desktop, abrir em 3d, transferência, baixar, arquivo modelcraft, dae, collada, obj, gltf, glb, stl, step, stp, ifc, dwg, dxf, formatos, off-line, salvar como
from: 942d09b3
---

O ModelCraft lê e grava arquivos no seu computador. Nada é enviado: um arquivo que você abre é lido dentro do seu navegador, e um arquivo que você salva é um download. Veja [Onde os seus arquivos vão](common:your-files).

## Formatos de relance

| Formato | Abrir | Importar | Exportar | Para que serve |
|---|---|---|---|---|
| ModelCraft (`.modelcraft`) | sim | não | {{ui:Salvar}} | O seu arquivo de trabalho. Mantém tudo. |
| USD (`.usd`, `.usda`, `.usdc`, `.usdz`) | sim | sim | {{ui:Salvar como}}, {{ui:Exportar}} | Programas de renderização e de montagem de cenas. O USD próprio do ModelCraft mantém tudo. Veja [Salvar, abrir e exportar USD](topic:usd). |
| SketchUp (`.skp`) | não | sim | não | Trazer modelos do SketchUp. Mantém grupos, componentes, cores, texturas nas faces, etiquetas e arestas suaves. Veja [Trazer um modelo SKP](topic:import-sketchup-files). |
| Collada (`.dae`) | não | sim | sim | Trocar modelos com outros modeladores 3D. Mantém grupos, componentes e cores. |
| OBJ (`.obj`) | não | sim | sim | Programas de renderização e de visualização. |
| glTF (`.glb`, `.gltf`) | não | sim | somente `.glb` | Visualizadores web, motores de jogo, RA. |
| STL (`.stl`) | não | sim | sim | Impressão 3D (em milímetros). |
| PLY (`.ply`) | não | sim | sim | Malhas com cores: escaneamentos, impressão colorida. |
| FBX (`.fbx`) | não | sim | sim | Modelos de e para programas de animação e jogos (leitura: FBX 2011 e posteriores; gravação: FBX binário 7.4). |
| Alembic (`.abc`) | não | sim | não | Caches de geometria, na primeira amostra. |
| STEP (`.step`, `.stp`) | não | sim | não | Peças de modeladores de peças e de fornecedores, como malhas fechadas no tamanho real. Veja [Formatos de arquivo](topic:formats). |
| SolidCraft (`.sc`, `.solidcraft`) | não | sim | não | Os sólidos salvos de um projeto, cada corpo com a sua própria forma, fechado onde o corpo é fechado, pronto para a etapa de impressão. Dimensões e histórico ficam no arquivo: abra-o no PartCraft para alterá-los. Veja [Formatos de arquivo](topic:formats). |
| `.3dm` | não | sim | não | Modelos NURBS: polissuperfícies, malhas, curvas, blocos e camadas, como malhas, arestas, componentes e etiquetas. Veja [Trazer um modelo .3dm](topic:import-3dm-files). |
| 3MF (`.3mf`) | não | não | sim | Impressão 3D, com cores (em milímetros). A partir de {{ui:Verificar para impressão 3D (STL ou 3MF)…}}: veja [Preparar um modelo para impressão 3D](topic:print-3d). |
| IFC (`.ifc`) | não | não | sim | Programas BIM e o BimCraft. |
| DWG (`.dwg`) | não | sim | sim | Uma planta de implantação ou de piso para modelar sobre; enviar o modelo a um programa CAD. |
| DXF (`.dxf`) | não | sim | sim | O mesmo, para qualquer programa CAD. |

[Formatos de arquivo em detalhe](topic:formats) lista exatamente o que cada formato mantém e deixa de fora.

## O arquivo do ModelCraft

{{ui:Fechar}} no grupo {{ui:Arquivo}} fecha o modelo aberto e deixa um modelo vazio, perguntando antes quando há alterações não salvas.

Um arquivo `.modelcraft` mantém o modelo inteiro: geometria, grupos, componentes, linhas-guia, cenas, as unidades e a câmera e o estilo que você usava quando salvou. Ele não mantém o histórico de desfazer.

### Abrir um modelo

1. Clique em {{ui:Abrir}} no grupo {{ui:Arquivo}}, ou pressione {{key:Mod+O}}.
2. Se o modelo na tela tiver alterações não salvas, o ModelCraft pergunta: "Este modelo tem alterações que não foram salvas. Salvar uma cópia antes?" Escolha {{ui:Salvar uma cópia}}, {{ui:Descartar alterações}} ou {{ui:Cancelar}}.
3. Escolha o arquivo `.modelcraft`.

O modelo abre nas unidades em que foi salvo, com a câmera com que foi salvo. Você também pode soltar um arquivo `.modelcraft` na vista 3D, ou clicar em um da lista de arquivos recentes no cartão inicial (em navegadores que podem reabrir um arquivo, e no aplicativo de desktop).

:::desktop
No aplicativo de desktop, dar um duplo clique em um arquivo `.modelcraft` o abre no ModelCraft, e o mesmo vale para **Abrir com** em um arquivo Collada, OBJ, glTF, DWG ou DXF (ele é importado para um modelo novo).
:::

### Salvar um modelo

Clique em {{ui:Salvar}} ou pressione {{key:Mod+S}}. O navegador baixa `<nome>.modelcraft`, onde o nome é o do arquivo que você abriu, ou "Sem título" para um modelo novo.

:::desktop
No aplicativo de desktop, {{ui:Salvar}} grava o arquivo que você abriu no mesmo lugar. Um modelo novo pergunta onde salvá-lo.
:::

- {{ui:Salvar como}} ({{key:Mod+Shift+S}}) salva uma cópia como arquivo `.modelcraft` ou como [USD](topic:usd); quando o navegador permite, ele pede o nome e o local. Caso contrário, renomeie o arquivo baixado: o próximo salvamento, depois que você abrir o arquivo renomeado, usa o novo nome.
- Cada salvamento é um novo download. Dependendo das configurações do navegador, ele vai direto para a pasta de downloads ou pergunta onde salvar. Se um arquivo com esse nome já estiver lá, a maioria dos navegadores acrescenta um número, como `Sem título (1).modelcraft`.

:::chromium
Para escolher a pasta toda vez, abra as configurações do navegador, pesquise por "downloads" e ative "Perguntar onde salvar cada arquivo antes de fazer o download".
:::

:::firefox
Para escolher a pasta toda vez, abra **Configurações**, depois **Geral**, e em "Downloads" escolha "Sempre perguntar onde salvar os arquivos".
:::

:::safari
Para mudar para onde os downloads vão, abra **Safari**, depois **Ajustes**, depois **Geral**, e defina "Local de download de arquivos".
:::

### Começar um modelo novo

Clique em {{ui:Novo}}. Se houver alterações não salvas, o ModelCraft pergunta antes. Um modelo novo começa vazio, na unidade do seu idioma (pés e polegadas nos Estados Unidos, milímetros em outros lugares), sem cenas.

### Se o navegador fechar antes de você salvar

O ModelCraft guarda uma cópia do trabalho não salvo no seu navegador alguns segundos depois de cada alteração. A cópia é gravada em segundo plano, então um modelo grande não faz você esperar enquanto ela é guardada. Se a aba ou o navegador fecharem antes de você salvar, na próxima vez que abrir o ModelCraft ele pergunta "Recuperar seu trabalho?". Recuperar abre o modelo como estava, ainda não salvo em um arquivo: salve-o para mantê-lo. Veja [Recuperar seu trabalho](common:recover).

### Do CadCraft: Abrir no ModelCraft

No aplicativo de desenho CadCraft, **Exibir**, depois **Mais**, depois **Abrir no ModelCraft** passa o desenho aberto para o ModelCraft em uma nova aba, como DWG. Ele chega como um DWG importado: linhas no terreno, em um grupo, prontas para modelar sobre elas. Nada é enviado; o arquivo passa pelo armazenamento do próprio navegador.

### O que deixa o arquivo grande

Um modelo grande demora para salvar, e ajuda saber o motivo. **Informações do modelo**, depois **Tamanho**, desenha o arquivo como caixas: quanto maior a caixa, maior a parte do arquivo salvo que ela ocupa. Imagens, componentes, grupos, malhas, materiais, cenas e a geometria solta no nível superior recebem cada um uma cor, e uma legenda fica sob o mapa. Um componente colocado cinquenta vezes é uma única caixa, marcada como "colocado 50 vezes", porque o arquivo o guarda uma vez.

- **Clique em uma caixa** para selecioná-la. Para um grupo ou componente, as suas colocações também são selecionadas no modelo e mostradas na {{ui:Estrutura}}. A janela Tamanho não bloqueia o modelo enquanto esta aba estiver aberta, então você pode continuar trabalhando ao lado dela.
- **Dê um duplo clique em uma caixa**, ou pressione {{key:Enter}}, para entrar nela e ver as suas partes. A linha acima do mapa mostra onde você está; clique em uma etapa anterior, ou pressione {{key:Backspace}}, para voltar.
- **As teclas de seta** movem entre as caixas. Cada caixa tem um nome falado com o seu tamanho e a sua parcela da parte ao redor.
- **Maiores coisas** lista as vinte maiores coisas, com nome, tipo, tamanho e parcela. Clique em um cabeçalho para ordenar por tamanho, nome ou tipo; clique em uma linha para marcar a sua caixa no mapa.
- **Onde é usado** seleciona as colocações do grupo ou componente escolhido. **Purgar não usados** remove grupos e componentes que não estão colocados em lugar nenhum; **Desfazer** os traz de volta.

Os tamanhos são os do texto que {{ui:Salvar}} grava, que não é comprimido, então o total é o tamanho do arquivo salvo (a seção Arquivo mostra o mesmo número). Partes muito pequenas, abaixo de 0.2% da caixa em que estão, são reunidas em uma única caixa **Outros**. O ModelCraft ainda não redimensiona imagens, então uma imagem grande não pode ser reduzida daqui; substitua-a por uma menor.

## Importar

Importar adiciona um arquivo ao modelo aberto; ele não substitui o modelo.

1. Clique em {{ui:Importar}} no grupo {{ui:Arquivo}}, ou solte o arquivo na vista 3D.
2. Escolha um arquivo SketchUp, Collada, OBJ, glTF, FBX, PLY, STL, Alembic, STEP, `.3dm`, USD, DWG ou DXF.

   O arquivo chega como **um grupo**, selecionado, e a vista dá zoom para mostrá-lo. A barra de status diz o que entrou e lista o que não pôde ser importado, como "Não importado: 2 texturas".

3. Para trabalhar diretamente na geometria dele, dê um duplo clique no grupo para editar dentro dele, ou clique em {{ui:Explodir}}.

Algumas coisas para saber:

- **Tamanho e direção para cima:** arquivos Collada informam a sua unidade e qual eixo é para cima, e o ModelCraft os converte. glTF está sempre em metros. Arquivos OBJ não trazem unidade: o ModelCraft os lê como metros, com Y para cima. Se um OBJ entrar 1000 vezes maior ou menor, use [Escala](topic:rotate-scale) com um fator como `0.001` ou `1000`.
- **DWG e DXF** entram como linhas (arestas) no terreno, não como faces. Se o desenho não informar a sua unidade, uma caixa de diálogo intitulada "Unidades do desenho" pergunta qual é uma unidade do desenho. Veja [Modelar sobre uma planta de implantação](topic:site-plan).
- **Limites:** arquivos com mais de 300 MB são recusados para importação, e com mais de 200 MB para abertura. Arquivos com mais de 2 milhões de vértices ou faces são recusados por serem grandes demais. Um OBJ com mais de 64 MB é recusado antes de ser lido. Arquivos de texto (Collada, OBJ, STL ASCII, USD em texto) são lidos em partes de cerca de 4 MB, então nenhum bloco de texto contém o arquivo inteiro; um OBJ de 16 MB usou cerca de 0.5 GB de memória enquanto abria no nosso teste.

## Exportar

1. Clique em {{ui:Exportar}} no grupo {{ui:Arquivo}}.
2. Escolha um formato: {{ui:glTF binário (.glb)}}, {{ui:Collada (.dae)}}, {{ui:OBJ (.obj)}}, {{ui:STL para impressão (.stl, milímetros)}}, {{ui:PLY com cores (.ply)}}, {{ui:USD (.usda, .usdc, .usdz)…}}, {{ui:IFC para o BimCraft (.ifc)}}, {{ui:DWG para CAD (.dwg, 2004)}} ou {{ui:DXF para CAD (.dxf, R12)}}.

O navegador baixa o arquivo, com o nome do modelo. O modelo inteiro é exportado, não apenas a seleção. Arquivos glTF, Collada e OBJ são gravados em segundo plano, então o ModelCraft continua funcionando enquanto um modelo grande é exportado; o download começa quando o arquivo está pronto. Um modelo vazio não é exportado: "O modelo está vazio: desenhe algo primeiro." Veja [Exportar um modelo para outros programas](topic:export-model).

## Online e off-line

Tudo no ModelCraft roda no seu computador, então modelar, abrir, salvar, importar e exportar funcionam sem conexão depois que o aplicativo é carregado.

Para abrir o ModelCraft sem nenhuma conexão, salve-o para uso off-line enquanto estiver online:

1. Clique em {{ui:Salvar para uso off-line}} na barra de aplicativo no topo.
2. O botão conta enquanto salva ("Salvando 40 de 212"). O ModelCraft salva os seus próprios arquivos (entre eles o leitor DWG), esta ajuda e a biblioteca 3D, então pode levar algum tempo.
3. Quando o botão mostrar {{ui:Pronto para uso off-line}}, o ModelCraft abre a partir do mesmo endereço sem conexão, e a importação de DWG também funciona off-line.

Clique em {{ui:Pronto para uso off-line}} depois para {{ui:Salvar de novo (obter a versão mais nova)}} ou {{ui:Remover a cópia off-line}}. Se o botão mostrar {{ui:Não foi possível salvar}}, alguns arquivos não foram baixados: confira a conexão e clique nele para tentar de novo. {{ui:Uso off-line indisponível}} significa que esta janela do navegador não consegue manter uma cópia (janelas privadas e alguns computadores gerenciados). Veja [Trabalhar off-line](common:offline).

O salvamento na nuvem ainda não está disponível. Cada modelo fica onde você o salvar.

:::offline
Você está off-line. Você pode continuar modelando e salvando. A menos que a barra de aplicativo mostre {{ui:Pronto para uso off-line}}, não recarregue esta aba até estar online de novo.
:::

## Aplicativo de desktop

:::desktop
Você está usando o ModelCraft no CadCraft Studio, o aplicativo de desktop com os oito aplicativos. Os arquivos são abertos e salvos onde você escolher.
:::

## Pontos de restauração, Reverter e Repetir

- {{ui:Salvar um ponto de restauração...}} (menu Editar) mantém uma cópia nomeada de todo o modelo dentro do arquivo aberto. {{ui:Pontos de restauração...}} os lista com a data, a hora e o seu fuso horário; {{ui:Restaurar}} recoloca um como uma única etapa, então {{ui:Desfazer}} volta ao ponto em que você estava. Você pode renomear ou excluir um ponto. Um arquivo guarda até 20 pontos e cerca de 6 MB deles; quando um ponto novo não cabe, você é avisado e nada é descartado. Os pontos são salvos com o arquivo (salve-o para mantê-los) e não fazem parte de desfazer nem das exportações.
- {{ui:Reverter para o arquivo salvo}} coloca o modelo de volta como estava quando você o salvou ou abriu pela última vez. Também é uma etapa, então Desfazer traz as suas edições de volta. Um modelo que nunca foi salvo não tem para onde voltar. Restaura o modelo; a vista e as configurações permanecem como estão.
- {{ui:Repetir o último comando}} (menu Editar, Ctrl+Shift+Y) executa de novo o último comando da barra de ferramentas ou do menu. Desfazer, Refazer, Selecionar tudo, Cancelar e os comandos de restauração não são repetidos.

:::web
O ModelCraft roda no navegador em Mac, Windows e Linux, e no CadCraft Studio, o aplicativo de desktop com os oito aplicativos em uma só instalação, em getcadcraft.com/download.
:::
