---
title: Scolpire una mesh
summary: Modella una mesh come argilla con i pennelli — disegna, argilla, leviga, afferra, gonfia, piega, pizzica, appiattisci — proteggi parti con una maschera, specchia lungo X, e aggiungi dettaglio dove scolpisci.
keywords: scultura, scolpire, pennello, pennelli, argilla, disegna, leviga, afferra, gonfia, piega, pizzica, appiattisci, maschera, simmetria, specchio, dettaglio, topologia dinamica, penna, pressione, tavoletta, stilo
from: 8eb8dde6
---

L'area di lavoro Scultura modella una mesh con i pennelli, come con l'argilla: trascinando sulla superficie questa si alza, si abbassa, si leviga o segue il puntatore sotto un pennello tondo, più forte al centro e che svanisce del tutto sul bordo.

## Iniziare

Selezionare una mesh e scegliere {{ui:Scultura}} nell'elenco {{ui:Area di lavoro}}. Un gruppo o un componente diventa prima una mesh, come nell'area di lavoro Mesh. I pennelli lavorano sui vertici della mesh, quindi una mesh con più vertici permette forme più fini: suddividerla prima ({{ui:Suddividi}} nell'area di lavoro Mesh, oppure un modificatore di Superficie di suddivisione che si applica), oppure attivare {{ui:Dettaglio}}.

## Pennelli

| Pennello | Tasto | Cosa fa |
| --- | --- | --- |
| {{ui:Disegna}} | {{key:D}} | Alza la superficie sotto il pennello |
| {{ui:Argilla}} | {{key:C}} | Costruisce strati piatti, riempiendo prima gli avvallamenti |
| {{ui:Leviga}} | {{key:S}} | Appiana i rilievi; tenere premuto {{key:Shift}} per levigare con qualsiasi pennello |
| {{ui:Afferra}} | {{key:G}} | Tira la superficie insieme al puntatore |
| {{ui:Gonfia}} | {{key:I}} | Rigonfia la superficie lungo la sua direzione propria |
| {{ui:Piega}} | {{key:Shift+C}} | Taglia una scanalatura netta |
| {{ui:Pizzica}} | {{key:P}} | Tira la superficie verso il centro del pennello |
| {{ui:Appiattisci}} | {{key:T}} | Preme la superficie verso il suo piano medio |
| {{ui:Maschera}} | {{key:M}} | Dipinge una maschera che protegge la superficie dagli altri pennelli |

Tenere premuto {{key:Ctrl}} mentre si traccia per lavorare al contrario (abbassare invece di alzare, una cresta invece di una scanalatura, rimuovere la maschera), oppure attivare {{ui:Sottrai}}.

## Dimensione e intensità

La dimensione del pennello è in pixel sullo schermo, quindi appare la stessa qualunque sia lo zoom: {{key:[}} e {{key:]}} lo rendono più piccolo e più grande, {{key:Shift+[}} e {{key:Shift+]}} cambiano la sua intensità. Il pannello mostra entrambe.

Con una penna su una tavoletta, premere più forte rende il pennello più grande e più forte; il pannello disattiva l'una o l'altra cosa.

## Specchio, maschera e dettaglio

- {{ui:Specchio X}} ({{key:X}}) scolpisce entrambi i lati lungo il rosso insieme, per volti e figure.
- La maschera appare più scura mentre si scolpisce. {{ui:Cancella maschera}} ({{key:Alt+M}}) la toglie, {{ui:Inverti maschera}} ({{key:Ctrl+I}}) maschera ciò che era libero e libera ciò che era mascherato. La maschera viene conservata con la mesh.
- {{ui:Dettaglio}} aggiunge triangoli dove si scolpisce: gli spigoli più lunghi della dimensione impostata nel pannello (in pixel sullo schermo) vengono divisi sotto il pennello. Richiede una mesh di triangoli, e chiede di crearne una prima.

Ogni tratto è un passo di annullamento.

:::note
Dettaglio aggiunge solo triangoli; non elimina quelli diventati minuscoli. Una Ricostruzione (nell'area di lavoro Mesh) uniforma di nuovo l'intera mesh.
:::

Vedere anche [Modificare una mesh](topic:mesh-edit), [Mesh](topic:meshes) e [Modificatori su una mesh](topic:modifiers).

Una forma realizzata con Gonfia (vedere [Curve](topic:curves)) è collegata alla sua curva; scolpirla chiede prima conferma, poi interrompe il collegamento.
