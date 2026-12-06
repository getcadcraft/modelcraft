---
title: Usar o ModelCraft com um assistente de IA
summary: Deixe seu próprio assistente de IA ou script examinar o modelo e criar sólidos simples: permissões, conexão pelo CadCraft Studio e o registro de atividade.
keywords: ia, assistente, agente, mcp, model context protocol, script, automação, modelagem, caixa, cilindro, renderizar, fila de renderização, permissões, desconectar, atividade
from: 43fdc62f
---

## O que você vai aprender

Como permitir que um assistente de IA (ou um script que você escreveu) trabalhe com o ModelCraft, e como decidir o que ele pode alterar.

O ModelCraft **não tem IA própria** e não envia nada para lugar nenhum. Você traz o assistente: qualquer programa que use o Model Context Protocol (MCP). O ModelCraft apenas oferece ferramentas a ele, e você escolhe quais.

## Ativar

1. Abra {{ui:Configurações}} (a engrenagem na barra do aplicativo, ou {{key:Mod+,}}) e vá para a guia {{ui:ModelCraft}}.
2. Em {{ui:Assistentes}}, marque **Permitir que assistentes de IA e scripts usem o ModelCraft**. Ele fica desligado até você fazer isso.
3. Escolha o que ele pode fazer: **Leitura** vem marcada por padrão; marque **Edição**, **Salvar** ou **Exportar** somente quando precisar delas.

Ferramentas fora das permissões que você marcou não são oferecidas ao assistente. Se ele pedir uma mesmo assim, o ModelCraft recusa e registra o pedido no registro de atividade. Desligar a chave encerra todas as conexões de uma vez; {{ui:Redefinir configurações do ModelCraft}} também a desliga.

## Conectar seu assistente

Os assistentes se conectam pelo **CadCraft Studio** no seu computador: o Studio executa um pequeno servidor que somente este computador consegue acessar, protegido por um token que ele gera a cada vez que é iniciado. No Studio, escolha {{ui:Conectar um assistente}} e copie o endereço e o token para o seu assistente (o Studio mostra as configurações exatas para colar). Nunca compartilhe o token.

:::note
Uma guia do navegador não consegue abrir uma conexão para um assistente: nos aplicativos de navegador, a chave não tem efeito até você usar o CadCraft Studio no seu computador.
:::

## Você continua no controle

- **Cada alteração é um passo de desfazer**, identificada com o nome do assistente (por exemplo, "Assistente: caixa"). {{key:Mod+Z}} desfaz a última alteração do assistente por inteiro.
- **Você sabe quando há um conectado.** Um botão na barra do aplicativo mostra o nome do assistente enquanto ele está conectado; clique nele para ver o que ele pode fazer ou para **Desconectar**.
- **Atividade.** {{ui:Configurações}} › {{ui:ModelCraft}} › {{ui:Assistentes}} › {{ui:Atividade}} lista cada chamada: quando, qual ferramenta, concluída ou recusada. {{ui:Salvar o registro}} guarda uma cópia.

## O que um assistente pode pedir

| Ferramenta | Permissão | O que faz |
|---|---|---|
| `app_info`, `model_describe` | Leitura | A unidade do modelo, o tamanho, e cada grupo e componente com sua posição, se é um sólido fechado e o seu volume |
| `view_screenshot` | Leitura | Uma imagem da vista 3D como ela aparece |
| `box_add`, `cylinder_add` | Edição | Uma caixa ou um cilindro como um novo grupo, em um lugar e com um tamanho que você ou ele informar ("3m", "10'" ou um número na unidade do modelo) |
| `instance_move`, `instances_erase` | Edição | Move ou apaga grupos e componentes |
| `faces_list`, `materials_list` | Leitura | As faces de um grupo ou da geometria solta (a direção, a área e o centro de cada uma); os materiais e as cores com que ele pode pintar |
| `push_pull` | Edição | Empurra ou puxa uma face, como faz o {{ui:Empurrar/Puxar}} |
| `paint` | Edição | Pinta faces ou um grupo inteiro com uma cor ou um material |
| `group_make` | Edição | Cria um grupo ou um componente a partir de faces e grupos soltos |
| `scene_add`, `scene_show` | Edição | Salva a vista como uma cena; vai para uma cena salva |
| `mesh_add` | Edição | Um objeto de malha para começar (cubo, esfera, cilindro…), como a área de trabalho {{ui:Malha}} o adiciona |
| `modifiers_list`, `modifier_add`, `modifier_set`, `modifier_remove` | Leitura / Edição | A pilha de modificadores de uma malha: espelhamento, matriz, subdivisão, chanfro e os demais; nada é aplicado em definitivo |
| `usd_export` | Exportar | O modelo como OpenUSD (.usda, .usdc ou .usdz), como o salvamento do modelo em USD o grava ([USD](topic:usd)); para uma pasta que você permitiu no Studio, senão um download |
| `render_still` | Exportar | Uma imagem renderizada da vista ou de uma cena salva, como faz o botão {{ui:Renderizar}} da caixa de diálogo {{ui:Renderizar}}, com as suas configurações de renderização, a menos que peça outras (uma predefinição de cena: exterior, interior, corte, noite ou automática; rápida ou de alta qualidade, tamanho, amostras, céu); um PNG que ele pode analisar, ou um arquivo PNG, EXR ou de renderização em uma pasta que você permitiu no Studio ([Renderizar uma imagem](topic:render)) |
| `render_queue` | Exportar | Adiciona imagens de alta qualidade à fila da caixa de diálogo Renderizar (a vista, ou cenas salvas) e executa a fila; as imagens prontas vão para uma pasta que você permitiu, ou ficam na {{ui:Fila de renderização}} da caixa de diálogo para você. Precisa de WebGPU |
| `link_push` | Edição | Atualiza um modelo vinculado de outro programa (veja [Manter um modelo .3dm ao vivo](topic:live-3dm-link)) |
| `link_status` | Leitura | Informa se um modelo vinculado ainda está aqui e quando foi atualizado pela última vez |
| `undo` | Edição | Desfaz os próprios passos |

Os sólidos que um assistente cria entram como grupos, então nunca se fundem ao que você desenhou. Não há ferramenta que salve o modelo: salvar continua com você, e exportar ou renderizar exige que **Exportar** esteja marcado. Uma renderização não altera nada no modelo; renderizar uma cena salva move a vista até ela, como faz {{ui:Cenas}}.

## Se algo não funcionar

- **O assistente não vê as ferramentas do ModelCraft:** verifique se a chave está ativada nesta janela e se a janela está aberta no Studio.
- **"precisa da permissão de edição":** marque **Edição** em {{ui:Assistentes}} e peça de novo.
- **Erros "401" ou "token":** o token mudou (o Studio foi reiniciado, ou usou {{ui:Novo token}}). Copie o novo token para as configurações do assistente.

## Comece com o que ele pode fazer, e tarefas longas

Antes de começar, um assistente conectado pelo Studio pode pedir uma visão geral: quais aplicativos estão abertos e aceitam assistentes, o que você permitiu em cada um, o que as ferramentas de cada aplicativo podem ler, alterar, salvar ou exportar (uma linha para cada), quais delas apenas verificam, as unidades com que o aplicativo trabalha, os fluxos prontos que o acompanham e quais ferramentas funcionam juntas (por exemplo: testar uma alteração com uma prévia antes e depois executar uma verificação). Ela é feita a partir do que os aplicativos e os complementos permitidos oferecem agora, por isso nunca fica desatualizada.

O assistente também fica sabendo quando essa lista muda. Quando você abre um aplicativo, liga ou desliga assistentes, altera o que é permitido, ou permite ou retira as ferramentas de um complemento, um assistente conectado com o comando de conexão do Studio é avisado em poucos segundos e pede a nova lista sozinho. Um que se conecta por endereço e token vê a mudança na próxima vez que pedir.

Tarefas longas informam o andamento e podem ser interrompidas. Quando um assistente desiste de esperar por uma chamada longa, o Studio também para de esperar e manda o aplicativo parar. Uma alteração que já está sendo feita é concluída, nunca fica pela metade, então continua sendo um único passo que você pode desfazer. As notas de andamento chegam aos assistentes que usam o servidor de linha de comando; pelo Studio, ainda não.

## Veja também

- [Receitas para assistentes de IA](common:assistants-recipes): exemplos práticos, cada um com as ferramentas que chama.
