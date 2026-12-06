---
title: Tag: mostrare e nascondere insiemi di elementi
summary: Assegna a gruppi e componenti un tag, come Arredo o Muri, e nascondi o mostra tutto ciò che ha quel tag in una volta sola.
keywords: tag, layer, mostra, nascondi, visibilità, organizza, arredo, muri, senza tag, rinomina tag, elimina tag
from: 88066aac
---

Un tag è un nome che assegni a gruppi e componenti, come **Arredo**, **Muri** o **Sito**, in modo da poter nascondere o mostrare tutto ciò che ha quel tag in una volta sola. I tag sono ciò che i programmi CAD chiamano layer. Per nascondere un elemento alla volta, vedi [Nascondi, isola e mostra di nuovo](topic:hide-isolate).

## Creare un tag

1. In {{ui:Tag}} a destra, fare clic su {{ui:Aggiungi tag}}.
2. Digitare il nome e premere {{key:Enter}}.

Per rinominare un tag, fare clic sul suo nome in {{ui:Tag}}, digitare il nuovo nome e premere {{key:Enter}}. Due tag non possono avere lo stesso nome.

## Assegnare un tag a gruppi e componenti

1. Selezionare uno o più gruppi o componenti.
2. In {{ui:Informazioni sull'entità}}, scegliere il tag in {{ui:Tag}}. {{ui:Nuovo tag…}} crea un nuovo tag e lo assegna alla selezione.

{{ui:Senza tag}} rimuove il tag. Il numero accanto a ogni tag in {{ui:Tag}} indica quanti gruppi e componenti lo hanno.

Assegnare i tag a gruppi e componenti, non a facce e spigoli isolati: prima disegnare come gruppi gli elementi da etichettare (selezionarli, poi {{key:Shift+G}}).

## Nascondere e mostrare

Fare clic sull'occhio accanto a un tag. Tutto ciò che ha quel tag esce dalla vista, ovunque si trovi nel modello (anche dentro altri gruppi), e i clic e gli snap lo ignorano. Fare clic di nuovo sull'occhio per mostrarlo. Gli elementi {{ui:Senza tag}} sono sempre visibili.

Se si sta modificando dentro un gruppo il cui tag è nascosto, il gruppo si chiude.

## Ordinare l'albero per tag

La {{ui:Struttura}} ha sopra il proprio elenco una scelta di ordinamento: {{ui:Come costruito}}, {{ui:Nome}} o {{ui:Tag}}. Con {{ui:Tag}} l'elenco si legge come intestazioni, una per ogni tag nell'ordine del pannello {{ui:Tag}}, ciascuna con il proprio conteggio e gli oggetti sotto di essa per nome (Sedia 2 prima di Sedia 10). {{ui:Senza tag}} viene per ultimo. Un tag senza oggetti a quel livello non ha un'intestazione.

- L'intestazione di un tag nascosto è grigia, i suoi oggetti restano elencati. Il suo occhio lo mostra di nuovo.
- Fare clic su un'intestazione, o premere {{key:Enter}} su di essa, per selezionare tutti i suoi oggetti a quel livello. I tasti freccia scorrono tra intestazioni e righe.
- Trascinare un oggetto su un'intestazione gli assegna quel tag. Rilasciarlo su {{ui:Senza tag}} cancella il tag. Ogni rilascio è un unico passo di annullamento.
- Dentro un gruppo aperto, quel livello è raggruppato allo stesso modo. I gruppi annidati sotto una riga restano come costruiti.

La scelta viene mantenuta solo in questo browser, non nel file: un file si apre con {{ui:Come costruito}} su un altro computer. L'ordinamento non cambia il modello né l'ordine in cui gli oggetti sono stati creati.

## Eliminare un tag

Fare clic sul cestino accanto al tag. Ciò che aveva il tag diventa {{ui:Senza tag}} e torna visibile.

## Cose da sapere

- I tag, i loro nomi e quali sono nascosti vengono salvati nel file di ModelCraft. Copiando un gruppo con tag in un altro modello, il tag viene portato con sé.
- Mostrare e nascondere un tag, e ogni altra modifica ai tag, è un unico passo di annullamento.
- Le esportazioni includono tutto, anche i tag nascosti, come accade per gli elementi nascosti.
- I layer delle planimetrie di sito in DWG e DXF non vengono ancora importati come tag: l'intero disegno entra come un unico gruppo.
