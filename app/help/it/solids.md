---
title: Strumenti solidi: unione, sottrazione, intersezione
summary: Unisci gruppi e componenti chiusi in uno solo, tagliane uno da un altro, oppure mantieni solo ciò che condividono.
keywords: solido, solidi, ispettore solidi, non solido, correggi solido, foro, spigolo vagante, rovesciato, unione, unisci, combina, fondi, sottrai, differenza, taglia, intersezione, interseca, booleana, guscio esterno, punzona, timbra, taglia attraverso, formina, blocchi, mattoncini, cubi, voxel, perni, mattoncini giocattolo
from: 8b6d3e8b
---

Gli strumenti solidi combinano **solidi**: gruppi e componenti le cui facce chiudono un volume, con ogni spigolo che unisce esattamente due facce. {{ui:Informazioni sull'entità}} dice {{ui:Solido}}: {{ui:Sì}} per uno, e mostra il suo volume.

Si trovano nel menu {{ui:Solidi}} nel gruppo {{ui:Organizza}}.

## Quando qualcosa non è un solido

Selezionare il gruppo o il componente. Quando non è un solido, {{ui:Informazioni sull'entità}} dice perché, per esempio "Non solido: 4 spigoli delimitano un foro · 1 spigolo vagante":

| Problema | Cosa significa |
|---|---|
| Spigoli che delimitano un foro | Manca una faccia |
| Spigoli condivisi da tre facce o più | Una faccia divide l'interno, oppure due forme si toccano lungo uno spigolo |
| Facce dentro la forma | Un muro lasciato all'interno del volume |
| Spigoli vaganti | Linee che non delimitano alcuna faccia |
| Facce rovesciate | Le loro facce anteriori rivolte verso l'interno, contro i vicini |

{{ui:Mostra problemi}} lo apre con quegli spigoli e quelle facce selezionati, così si possono vedere. {{ui:Correggi}} sistema i casi semplici in un passo di annullamento: rimuove gli spigoli vaganti e le facce dentro la forma, gira le facce nel verso giusto verso l'esterno, e chiude i fori il cui bordo giace piatto. Tutto ciò che non può essere sistemato in sicurezza (un foro che non è piatto, uno spigolo condiviso da molte facce) viene lasciato a sé, e la finestra dice cosa resta.

## Unione

1. Selezionare due o più solidi (clic su uno, {{key:Ctrl}}+clic sugli altri).
2. {{ui:Solidi}} › {{ui:Unione}}.

Diventano un unico solido, in un unico gruppo. Dove si sovrapponevano, le facce interne sono scomparse.

## Sottrazione

1. {{ui:Solidi}} › {{ui:Sottrazione}}.
2. Fare clic sul solido da **togliere** (la fresa).
3. Fare clic sul solido da **tagliare**.

Ciò che resta del secondo solido rimane; la fresa viene consumata. Per esempio, per fare un foro attraverso un blocco, disegnare un palo che lo attraversa, renderlo un gruppo, poi sottrarre il palo dal blocco.

## Punzonatura

Selezionare due o più solidi: il **primo** su cui si fa clic è il punzone, gli altri vengono tagliati. Poi {{ui:Solidi}} › {{ui:Punzona…}}.

L'**ombra** del punzone è il contorno che si vede guardandolo dritto lungo un asse. Un anello ha un'ombra ad anello, quindi taglia un anello e lascia il tappo centrale come pezzo vagante nello stesso gruppo. Scegliere la {{ui:Direzione}} (lungo X, Y o Z), e l'ombra viene tagliata attraverso ciascuno degli altri solidi da un capo all'altro, dovunque il punzone stia davanti ad esso: sopra, sotto, di lato o a metà dentro.

- {{ui:Gioco}} allarga il contorno tutt'intorno (angoli arrotondati), per un foro un po' più grande del punzone.
- {{ui:Mantieni il punzone}} (attivo) lascia il punzone dov'è, così lo si può spostare e punzonare di nuovo. Disattivato, viene rimosso.
- La finestra dice quanti solidi vengono tagliati e quanto volume viene tolto, e nomina i solidi che il contorno non tocca. Quelli restano come sono.
- Ogni solido tagliato mantiene il proprio gruppo, nome, colore, tag e posto. L'intero punzone è un solo passo di annullamento.

Si differenzia da Sottrazione in una frase: Sottrazione toglie solo la sovrapposizione e consuma la fresa, Punzona taglia il contorno da parte a parte e mantiene il punzone.

I fori non ricordano il punzone: spostarlo in seguito lascia i vecchi fori. Punzonare di nuovo per uno nuovo. La selezione mantiene l'ordine in cui si è fatto clic, quindi fare clic sul punzone per primo.

## Costruisci da blocchi

Selezionare uno o più solidi, poi {{ui:Altro}} › {{ui:Costruisci da blocchi…}} (oppure cercare blocchi, mattoncini, cubi, voxel, pixel o perni). Rifà il solido come **copia** composta da piccoli pezzi, in un nuovo gruppo chiamato come l'originale con ", blocchi" o ", mattoncini" dopo. Scegliere il {{ui:Tipo}}:

- **Blocchi**: una pila di cubi uguali. {{ui:Dimensione}} è lo spigolo di un cubo; parte dalla lunghezza più grande divisa per 40.
- **Mattoncini**: mattoncini con perni disposti in file, ogni fila girata di un quarto di giro rispetto a quella sotto, con un elenco: quanti mattoncini di ogni dimensione. {{ui:Passo dei perni}}, {{ui:Altezza del corso}}, {{ui:Diametro del perno}} e {{ui:Altezza del perno}} partono da 8 mm, 9,6 mm, 4,8 mm e 1,7 mm; sono dimensioni di partenza, cambiarle in base ai propri mattoncini. {{ui:Scala}} moltiplica tutte e quattro. I perni stanno solo dove non c'è nulla sopra un mattoncino.

La finestra mostra le celle lungo X, Y e Z, quanti blocchi o mattoncini, e quanti triangoli, e li ricalcola 300 ms dopo che si smette di digitare. {{ui:Copia l'elenco}} mette le righe negli Appunti; {{ui:Salva l'elenco come CSV}} salva un file con le colonne larghezza, lunghezza e conteggio.

- Una cella è piena quando il suo **centro** è dentro il solido. Una parete più sottile di una cella può quindi risultare con dei vuoti, e una lastra sottile può sparire. Usare una dimensione più piccola.
- Più di 200 celle lungo il lato più lungo viene rifiutato; la finestra dice la dimensione minima da digitare. Così come un risultato troppo grande per essere mantenuto come solido.
- {{ui:Un solido per ogni mattoncino}} rende ogni mattoncino un solido proprio (mattoncini con la stessa forma condividono una sola forma). Oltre 2000 mattoncini è disattivato e grigio: ogni fila diventa allora un solido con i suoi perni. In quella forma i perni sono prismi chiusi separati che sporgono di un nulla nella lastra, non una mesh unica con essa.
- I cubi che si toccano solo lungo uno spigolo o in un angolo non si stamperebbero come un solo pezzo: vengono creati come solidi separati, e la finestra lo dice.
- {{ui:Nascondi l'originale}} nasconde l'originale nello stesso passo, così un solo Annulla lo riporta e rimuove la copia.

La copia non segue l'originale: se si cambia l'originale, bisogna costruire di nuovo. Non vengono fatti: pendii, lastre sottili e altri mattoncini speciali, colori dell'originale, passi di edificio, un controllo che i mattoncini tengano insieme.

## Intersezione

Selezionare due o più solidi, poi {{ui:Solidi}} › {{ui:Intersezione}}. Viene mantenuta solo la parte che hanno tutti in comune.

## Giunti in legno

Due assi che si incontrano possono essere uniti con un tenone e la sua mortasa, un incastro o una battuta: vedere [Giunto in legno](topic:wood-joints).

## Da sapere

- Il risultato è un nuovo gruppo. Mantiene il nome, il colore e il tag del primo solido (per Sottrazione: quello che si è tagliato). I colori dipinti sulle sue facce non vengono mantenuti.
- Le facce piane del risultato sono facce singole. Le facce tonde diventano le sfaccettature piatte con cui erano state disegnate.
- Se un gruppo o un componente non è un solido, lo strumento dice quale e non cambia nulla. Cercare una faccia mancante o una faccia vagante dentro di esso.
- All'interno di un gruppo aperto, gli strumenti lavorano sui gruppi e componenti di quel gruppo.
- Ogni strumento è un passo di annullamento.
- La prima volta che si usa uno strumento solido, il suo motore (manifold-3d) si carica, il che può richiedere un momento.
