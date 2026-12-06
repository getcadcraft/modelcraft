---
title: A tela do ModelCraft
summary: Um tour pela barra de ferramentas, pelos painéis de cada lado, pela vista 3D e pela barra de status, pelos nomes que aparecem na tela.
keywords: tela, layout, barra de ferramentas, painéis, estrutura, informações da entidade, estilo, cenas, barra de status, caixa de valor, unidades, interface, tour
from: a4012c9c
---

De cima para baixo: a barra do aplicativo, a barra de ferramentas, as três colunas (painéis da esquerda, vista 3D, painéis da direita) e a barra de status.

## A barra do aplicativo

A barra fina no topo pertence a todos os aplicativos CadCraft. Ela tem o nome e a versão do aplicativo, {{ui:Sobre o ModelCraft}}, o botão de modo de tela e a chave {{ui:Papel}} / {{ui:Modelo}}.

- {{ui:Papel}} é o tema claro e {{ui:Modelo}} o escuro. A vista 3D muda suas cores para combinar; seu modelo não muda.
- O botão de modo de tela (que mostra {{ui:Tela cheia}} no início) e {{key:Ctrl+Shift+F}} alternam entre três modos: normal, tela cheia e tela cheia com as barras ocultas. Com as barras ocultas, aponte para a borda superior da tela (ou toque nela) para trazê-las de volta. {{key:Esc}} sai da tela cheia.

:::note
{{key:Ctrl+Shift+F}} usa a tecla Control em qualquer computador, inclusive Mac. No iPhone, onde os navegadores não têm tela cheia, o botão apenas oculta e mostra as barras.
:::

## A barra de ferramentas

A barra de ferramentas é dividida em grupos rotulados. Aponte para um botão para ver seu nome e sua tecla.

{{ui:Arquivo}}, {{ui:Editar}} e {{ui:Câmera}} vêm primeiro, depois a lista {{ui:Área de trabalho}}, depois as ferramentas da área de trabalho em que você está; a tabela abaixo é a do Modelo. Em um layout com linhas de ferramentas, uma caixa de ferramentas ou conjuntos de ferramentas, o grupo {{ui:Área de trabalho}} tem um botão para cada área de trabalho. A lista {{ui:Área de trabalho}} alterna para que servem a barra de ferramentas e o painel da direita: {{ui:Modelo}} (modelagem com empurrar/puxar, o tour abaixo), {{ui:Malha}} ([editar uma malha](topic:mesh-edit)), {{ui:Curva}} ([objetos de curva](topic:curves)), {{ui:UV}} ([organizar UVs](topic:uv)), {{ui:Esculpir}} ([esculpir](topic:sculpt)), {{ui:Sombreamento}} ([materiais feitos com nós](topic:shading)), {{ui:Animar}} ([animar](topic:animate)) e {{ui:Renderizar}} ([renderizar na vista](topic:render#render-in-the-view)).

| Grupo | Botões |
|---|---|
| Arquivo | {{ui:Novo}}, {{ui:Abrir}}, {{ui:Salvar}}, {{ui:Importar}}, {{ui:Exportar}} (um menu de formatos) |
| Desenhar | {{ui:Linha}} ({{key:L}}), {{ui:Retângulo}} ({{key:R}}), {{ui:Círculo}} ({{key:C}}), {{ui:Polígono}} ({{key:N}}) |
| Modificar | {{ui:Selecionar}} ({{key:Space}}), {{ui:Empurrar/puxar}} ({{key:P}}), {{ui:Mover}} ({{key:M}}), {{ui:Girar}} ({{key:Q}}), {{ui:Escala}} ({{key:S}}), {{ui:Borracha}} ({{key:E}}), {{ui:Fita métrica}} ({{key:T}}) |
| Organizar | {{ui:Componente}} ({{key:G}}), {{ui:Grupo}} ({{key:Shift+G}}), {{ui:Explodir}} |
| Editar | {{ui:Desfazer}} ({{key:Mod+Z}}), {{ui:Refazer}} ({{key:Mod+Y}}), {{ui:Copiar}} ({{key:Mod+C}}), {{ui:Colar}} ({{key:Mod+V}}), {{ui:Mais}} (um menu: recortar, copiar, colar, colar no mesmo local {{key:Mod+Shift+V}}, duplicar {{key:Mod+D}}, excluir, selecionar tudo, limpar seleção, e o estilo de teclas) |
| Câmera | {{ui:Órbita}} ({{key:O}}), {{ui:Pan}} ({{key:H}}), {{ui:Zoom}} ({{key:Z}}), {{ui:Extensão}} ({{key:Shift+Z}}), {{ui:Vistas}} (um menu) |

As teclas mostradas são as de empurrar/puxar; com o estilo {{ui:Modelagem}} escolhido em [Configurações do ModelCraft](topic:settings), as dicas mostram essas teclas no lugar. A ferramenta em uso fica destacada como pressionada. Em uma tela estreita, a barra de ferramentas rola para o lado.

O menu {{ui:Vistas}} tem {{ui:Iso}}, {{ui:Superior}}, {{ui:Frontal}}, {{ui:Direita}}, {{ui:Posterior}}, {{ui:Esquerda}} e {{ui:Inferior}}, cada um ajustado ao modelo, e {{ui:Perspectiva}}, que alterna entre perspectiva e projeção paralela.

## A vista 3D

O centro da tela. As linhas vermelha, verde e azul são os eixos: vermelho e verde ficam no chão, azul aponta para cima, e **o norte é o eixo verde**. Onde se encontram fica a origem.

- Ao começar, um cartão intitulado "Começar a modelar" lista as primeiras teclas. Ele some quando você escolhe uma ferramenta de desenho ou clica na vista.
- Enquanto uma ferramenta está em uso, a vista mostra **marcadores de inferência**: pequenas formas coloridas onde o ponteiro faz snap (um círculo verde em uma extremidade, um ciano em um ponto médio, um quadrado vermelho em uma aresta, um losango azul em uma face). Veja [Inferência e snap](topic:inference).
- Coisas selecionadas ficam azuis. Uma face vista por trás fica cinza-azulada.
- Quando você abre um grupo para editá-lo, tudo fora dele fica esmaecido, e os eixos passam para os eixos próprios do grupo.
- Quando um modelo tem cenas, uma linha de abas de cena aparece no topo da vista.
- Solte um arquivo em qualquer lugar da vista para abri-lo ou importá-lo.

## Os painéis da esquerda

**{{ui:Estrutura}}** lista os grupos e componentes do modelo, aninhados da mesma forma como estão no modelo. Um componente usado mais de uma vez mostra quantas vezes, como "Janela (4)".

- Clique em um nome para selecioná-lo. Clique duplo para abri-lo para edição.
- **Buscar por nome** (aparece quando há dois ou mais grupos) mantém apenas as linhas cujo nome corresponde, com os grupos em que estão. {{key:Esc}} limpa a busca.
- O **olho** no fim de uma linha oculta ou mostra esse grupo ou componente (como faz {{ui:Editar}} › {{ui:Mais}} › {{ui:Ocultar}}). Um ícone de etiqueta indica que ele está oculto pela sua [etiqueta](topic:tags).
- **Renomear no lugar:** clique em uma linha, depois pressione {{key:F2}}, digite e pressione {{key:Enter}} ({{key:Esc}} mantém o nome antigo).
- **Arraste uma linha** para o meio da linha de outro grupo para movê-la para dentro desse grupo, para a borda superior ou inferior de uma linha para colocá-la logo antes ou depois dela, ou para o cabeçalho {{ui:Estrutura}} para movê-la ao nível superior. Ela continua onde está no modelo, e mantém sua cor, etiqueta e nome. Um grupo não pode ir para dentro de si mesmo. Cada movimento é uma etapa de desfazer. Veja [Reorganizar na Estrutura](topic:groups-components#rearrange-in-the-outliner).
- Enquanto você edita dentro de um grupo, uma linha mostra "Editando: Modelo › …", e aparece um botão {{ui:Fechar grupo}}. Ele fecha todos os níveis abertos de uma vez.

**{{ui:Componentes}}** lista cada definição de componente com quantas cópias estão colocadas ("3×") e um botão {{ui:Inserir}} que adiciona outra cópia onde você clicar.

## Os painéis da direita

**{{ui:Informações da entidade}}** descreve o que está selecionado. Seu cabeçalho muda para dizer o que é:

| Cabeçalho | Mostra | Botões |
|---|---|---|
| Modelo (nada selecionado) | Faces, arestas, grupos, componentes e quantos estão colocados, linhas-guia, tamanho total | {{ui:Excluir todas as linhas-guia}} (quando há linhas-guia) |
| Face | Área, número de furos | {{ui:Inverter face}} |
| Aresta | Comprimento | nenhum |
| Grupo ou Componente | Nome (digite para renomear), quantas vezes está colocado, se é um sólido fechado, seu volume, seu tamanho | {{ui:Editar}}, {{ui:Explodir}}, {{ui:Tornar único}} (um componente colocado mais de uma vez), {{ui:Criar componente}} (um grupo) |
| Ponto-guia ou linha-guia | nada | {{ui:Excluir}} |
| Várias coisas | Quantas faces, arestas, grupos e linhas-guia, a área total das faces | {{ui:Criar componente (G)}}, {{ui:Criar grupo (Shift+G)}} |

**{{ui:Estilo}}** define como o modelo é desenhado: {{ui:Faces}} ({{ui:Sombreado}}, {{ui:Linhas ocultas}}, {{ui:Estrutura de arame}}, {{ui:Raio X}}), {{ui:Mostrar arestas}}, e {{ui:Sombras do sol}} com a data, a hora e o local do sol. Veja [Estilos e sombras do sol](topic:styles-shadows).

**{{ui:Cenas}}** salva vistas: {{ui:Adicionar cena}}, a lista de cenas, e {{ui:Anterior}}, {{ui:Reproduzir}} e {{ui:Próxima}}. Veja [Salvar vistas como cenas](topic:scenes).

## A barra de status

Ao longo da parte de baixo, da esquerda para a direita:

1. **A dica**: o que a ferramenta quer em seguida, ou em que o ponteiro está fazendo snap ("Extremidade", "No eixo vermelho").
2. **Mensagens**: o que acabou de acontecer ("Empurrar/puxar desfeito.", "site.dxf importado: 1697 arestas no chão, em um grupo.") ou por que algo não funcionou.
3. **A caixa de valor**: seu rótulo muda com a ferramenta ({{ui:Comprimento}}, {{ui:Cotas}}, {{ui:Raio}}, {{ui:Lados}}, {{ui:Distância}}, {{ui:Ângulo}}, {{ui:Escala}}, {{ui:Deslocar}}). Ela mostra o tamanho ao vivo enquanto você trabalha, e aceita o que você digitar. Veja [Digite medidas exatas na caixa de valor](topic:value-box).
4. **O estilo de teclas**: {{ui:Teclas: empurrar/puxar}} ou {{ui:Teclas: modelagem}} alterna os atalhos de teclado e os botões do mouse de uma vez (o mesmo que em [Configurações do ModelCraft](topic:settings)).
5. **{{ui:Snap}} e {{ui:Colisão}}**: o snap em pontos, arestas e eixos, e sólidos parando onde se tocam. Riscado = desligado. Clique para alternar. Veja [Configurações do ModelCraft](topic:settings).
6. **O seletor de unidades**: a unidade em que os comprimentos são mostrados. Veja [Primeiros passos](topic:getting-started#check-the-units-first).

## Em uma tela estreita

Abaixo de cerca de 760 pixels de largura (um celular, ou uma janela estreita), a vista 3D ocupa a tela. A barra de ferramentas é uma linha que rola para o lado, e os painéis abrem como painéis deslizantes a partir da barra na parte de baixo da tela.
