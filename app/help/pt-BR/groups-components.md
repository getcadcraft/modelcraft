---
title: Grupos e componentes
summary: Impeça que os objetos grudem uns nos outros, edite uma cópia para alterá-las todas e use os painéis Estrutura e Componentes.
keywords: grupo, componente, criar grupo, criar componente, explodir, tornar único, estrutura, instâncias, cópias, bloco, aninhado, editar grupo, colocar
from: 72a6b6ce
---

A geometria solta no ModelCraft gruda: linhas que se tocam se dividem, e faces que compartilham uma aresta se movem juntas. Isso é o que faz o desenho sobre faces funcionar, mas também significa que uma caixa desenhada contra outra caixa se funde com ela. **Grupos** e **componentes** mantêm as coisas separadas.

- Um **grupo** envolve alguma geometria para que ela aja como um só objeto. Nada de fora pode grudar nele.
- Um **componente** é um grupo que pode ser colocado muitas vezes. Cada cópia compartilha o mesmo conteúdo: edite uma e todas mudam. Use componentes para tudo o que se repete: janelas, colunas, mesas, árvores.

## Criar um grupo ou um componente

1. Selecione a geometria. Um triplo clique em uma face seleciona o objeto inteiro conectado; um arraste com janela seleciona tudo dentro da caixa.
2. Pressione {{key:Shift+G}} para um grupo, ou {{key:G}} para um componente. Você também pode clicar em {{ui:Grupo}} ou {{ui:Componente}} no grupo {{ui:Organizar}} da barra de ferramentas, ou em {{ui:Criar grupo (Shift+G)}} ou {{ui:Criar componente (G)}} em {{ui:Informações da entidade}}.

   A barra de status diz "Agrupado como Group#1." ou "Componente criado Component#1.", o novo objeto fica selecionado e aparece na {{ui:Estrutura}}.

3. Para nomeá-lo, digite um nome no campo {{ui:Nome}} de {{ui:Informações da entidade}} e pressione {{key:Enter}} ou clique fora.

Selecionar uma face traz as suas arestas junto. Se nada estiver selecionado, a barra de status diz: "Selecione alguma geometria primeiro (arraste uma janela, ou dê um triplo clique para selecionar tudo o que está conectado)."

Você também pode agrupar grupos: selecione vários grupos e pressione {{key:Shift+G}}. A {{ui:Estrutura}} mostra o aninhamento.

:::note
As letras das teclas seguem os padrões do SketchUp: {{key:G}} cria um componente, {{key:Shift+G}} cria um grupo.
:::

## Editar dentro de um grupo ou componente

1. Dê um duplo clique nele (na vista ou na {{ui:Estrutura}}), ou selecione-o e clique em {{ui:Editar}} em {{ui:Informações da entidade}}.

   O restante do modelo fica esmaecido, os eixos passam para os eixos próprios do grupo, e a {{ui:Estrutura}} mostra "Editando: Modelo › Group#1". A barra de status diz "Editando Group#1. Esc ou duplo clique fora fecha."

2. Desenhe, empurre/puxe, mova e apague como de costume. Tudo o que você fizer fica dentro do grupo.
3. Feche: pressione {{key:Esc}} (duas vezes se algo estiver selecionado), dê um duplo clique em um espaço vazio, ou clique em {{ui:Fechar grupo}} na {{ui:Estrutura}}.

Enquanto um componente está aberto, cada cópia dele muda conforme você trabalha.

## Colocar mais cópias de um componente

- Copie-o com {{ui:Mover}} e {{key:Ctrl}} (veja [Mover e copiar](topic:move-copy)). Cada cópia é outra colocação do mesmo componente.
- Ou clique em {{ui:Inserir}} ao lado dele no painel {{ui:Componentes}}, depois clique onde ele deve ir. A sua origem, o canto mais baixo da caixa ao redor do que você selecionou ao criá-lo, cai onde você clicar. A ferramenta então volta para {{ui:Selecionar}}.

{{ui:Componentes}} mostra quantas cópias estão colocadas ("4×"), e a {{ui:Estrutura}} mostra a contagem depois do nome.

## Encontrar cada cópia

Para ver quantas vezes um componente está colocado, e selecionar cada cópia, abra **Informações do modelo**, depois **Tamanho**, escolha a caixa do componente e pressione **Onde é usado**. As cópias são selecionadas no modelo, e a linha de status informa a contagem.

## Reorganizar na Estrutura

Arraste uma linha na {{ui:Estrutura}} para mudar a qual grupo ela pertence. Nada se move na vista: um grupo mantém o seu lugar no modelo.

- **Para dentro de um grupo:** solte-a no meio da linha de um grupo (a linha ganha um contorno tracejado). Ela entra dentro, por último.
- **Em outra ordem:** solte-a na borda superior ou inferior de uma linha (uma linha aparece ali). Ela vai logo antes ou depois dessa linha, dentro do mesmo grupo da linha, então isso também a coloca em um grupo, em um lugar escolhido.
- **Para o nível superior:** solte-a no cabeçalho da {{ui:Estrutura}}. Ela vai por último.

Cada soltura é uma etapa: {{key:Mod+Z}} a desfaz. {{key:Esc}} durante um arraste não solta nada. Um grupo não pode entrar em si mesmo nem em um grupo que ele contém. Arrastar fica desligado enquanto {{ui:Localizar pelo nome}} tiver texto.

A opção de ordenação acima da lista pode agrupar um nível por etiqueta, com um cabeçalho para cada etiqueta; veja [Etiquetas](topic:tags).

:::touch
Mantenha um dedo sobre uma linha por um instante, depois arraste-a. Um deslize rápido rola a lista.
:::

## Tornar uma cópia diferente

Selecione a cópia e clique em {{ui:Tornar único}} em {{ui:Informações da entidade}} (mostrado quando o componente está colocado mais de uma vez). Essa cópia recebe a sua própria definição, com o nome do original e um número novo. Edite-a sem tocar nas outras.

## Transformar um grupo em componente

Selecione o grupo e clique em {{ui:Criar componente}} em {{ui:Informações da entidade}}. Ele recebe um nome novo, como Component#2, mesmo que você tenha dado um nome ao grupo; digite o nome de novo em {{ui:Nome}}.

## Explodir

Selecione um grupo ou componente e clique em {{ui:Explodir}} (na barra de ferramentas ou em {{ui:Informações da entidade}}). O conteúdo dele vira geometria solta no lugar em que estava, e gruda no que tocar. Grupos dentro dele continuam grupos.

## Sólido e volume

Ao selecionar um grupo ou componente, {{ui:Informações da entidade}} mostra **Sólido: Sim** se as suas faces se fecham sem vãos (cada aresta é compartilhada por exatamente duas faces) e não há grupos aninhados dentro dele. Então também mostra o **volume**. Uma caixa, uma parede com uma janela recortada e um cilindro puxado são sólidos; uma caixa com o seu topo apagado não é.

## Quando a última cópia some

Apagar a última cópia de um componente também o remove do painel {{ui:Componentes}}. {{key:Mod+Z}} o traz de volta.

## Coisas a saber

- Cópias de um **grupo** feitas com Mover compartilham o seu conteúdo nesta versão, como as cópias de componentes: editar uma muda as outras. Para tornar uma independente, clique em {{ui:Criar componente}}, depois em {{ui:Tornar único}}. Veja [Solução de problemas](topic:troubleshooting#editing-one-group-changed-another).
- Componentes não fazem aberturas em paredes nem se prendem a faces, e não há biblioteca de componentes prontos. Você cria os seus, ou os importa.
- Arquivos importados chegam como um grupo. Arquivos Collada mantêm os seus próprios grupos e componentes dentro dele.
