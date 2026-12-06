---
title: Modificare una mesh nell'area di lavoro Mesh
summary: Seleziona vertici, spigoli e facce di una mesh, spostali, ed estrudi, dividi, smussa, taglia, unisci, riempi e collega; con entrambi gli stili di tasti.
keywords: mesh, modalità modifica, area di lavoro mesh, vertice, vertici, spigolo, spigoli, faccia, facce, estrudi, dividi, smusso, taglio ad anello, coltello, bisezione, rotazione, unisci, dissolvi, riempi, riempi a griglia, ponte, suddividi, scorri, modifica proporzionale, decadimento, area di lavoro
from: 4f44e48e
---

L'area di lavoro **Mesh** modifica una [mesh](topic:meshes) punto per punto: i suoi vertici, spigoli e facce. La geometria spingi/tira resta nell'area di lavoro **Modello**.

## Aprirla

- Scegliere {{ui:Mesh}} nell'elenco {{ui:Area di lavoro}} della barra degli strumenti, dopo File, Modifica e Camera. La mesh selezionata si apre per la modifica; un gruppo o un componente selezionato viene prima trasformato in mesh (un solo passo di annullamento).
- Oppure fare doppio clic su una mesh, o, con i tasti del modellatore, selezionarla e premere {{key:Tab}}.
- Con nulla selezionato, il pannello offre mesh da aggiungere: piano, griglia, cubo, cerchio, cilindro, cono, sfera, sfera ico e toro. Una nuova mesh va dove guarda la vista e si apre per la modifica.

{{ui:Torna al modello}} (oppure l'elenco, {{key:Tab}} con i tasti del modellatore, {{key:Esc}} con nulla selezionato con i tasti spingi/tira) torna a Modello con la mesh selezionata. Mentre l'area di lavoro Mesh è aperta, il resto del modello sbiadisce e gli strumenti di disegno di Modello vengono riposti.

## Selezionare

| Azione | Per |
|---|---|
| {{key:1}} {{key:2}} {{key:3}} | Selezionare vertici, spigoli o facce |
| Clic | Selezionarne uno; {{key:Shift}}+clic aggiunge o rimuove |
| Trascinare un riquadro | Selezionare ciò che è dentro e visibile; {{key:Shift}} aggiunge, {{key:Ctrl}} rimuove |
| {{key:Alt}}+clic su uno spigolo, oppure doppio clic | Il suo anello di spigoli (un anello di facce in modalità faccia; l'intero bordo su uno spigolo aperto) |
| {{key:Ctrl}}+{{key:Alt}}+clic su uno spigolo | La sua corona di spigoli |
| Triplo clic | Tutto ciò che è unito ad esso |

Il gruppo {{ui:Seleziona}} ha anche {{ui:Tutti}}, {{ui:Collegati}}, {{ui:Anello}}, {{ui:Ciclo}}, {{ui:Altro}} e {{ui:Meno}}.

## Spostare, ruotare, scalare

{{ui:Sposta}}, {{ui:Ruota}} e {{ui:Scala}} partono dal puntatore: spostarlo, poi fare clic o premere {{key:Enter}} per posare la selezione, oppure {{key:Esc}} per annullare. {{key:X}}, {{key:Y}} o {{key:Z}} (oppure i tasti freccia) bloccano un asse. Digitare una distanza, un angolo o un fattore per averne uno esatto — anche i [calcoli](topic:value-box#calculations) funzionano.

**Modifica proporzionale** ({{ui:Proporzionale}}, oppure dal pannello): i vertici vicini alla selezione seguono uno spostamento, di meno quanto più sono lontani, fino alla portata impostata, con il decadimento scelto. Attivare {{ui:Solo lungo la mesh}} per misurare lungo gli spigoli anziché in linea retta.

{{ui:Scorri}} sposta un anello di spigoli selezionato lungo gli spigoli accanto ad esso.

## Cambiare la forma

| Strumento | Fa |
|---|---|
| {{ui:Estrudi}} | Tira le facce selezionate lungo la loro normale, con nuove facce laterali (oppure crea facce dai bordi aperti). Digitare la distanza |
| {{ui:Inserto}} | Una fascia all'interno del contorno delle facce selezionate; premere di nuovo {{key:I}} per ogni faccia da sola |
| {{ui:Smusso}} | Taglia gli spigoli selezionati (oppure, {{key:Ctrl}}+{{key:Shift}}+{{key:B}}, i vertici) a una larghezza; la rotella o i tasti più e meno aggiungono segmenti per uno spigolo arrotondato |
| {{ui:Taglio ad anello}} | Puntare uno spigolo: nuovi anelli attraverso la corona di facce a quattro lati; la rotella imposta quanti; fare clic per tagliare |
| {{ui:Coltello}} | Fare clic su punti di spigoli o angoli; {{key:Enter}} taglia dritto attraverso le facce tra di essi, come si vedono |
| {{ui:Bisezione}} | Disegnare una linea sullo schermo: le facce selezionate (oppure tutte) vengono tagliate lungo di essa |
| {{ui:Rotazione a passi}} | Ruota le facce selezionate o gli spigoli aperti attorno all'asse blu a passi (la rotella li imposta); un giro completo chiude |
| {{ui:Suddividi}} | Divide in due gli spigoli selezionati; le facce intere diventano una griglia |
| {{ui:Unisci}} | I vertici selezionati diventano uno solo, al loro centro |
| {{ui:Dissolvi}} | Toglie la selezione ma mantiene la superficie: le facce si uniscono |
| {{ui:Riempi}} | Una faccia attraverso un bordo aperto selezionato (oppure tra due spigoli aperti) |
| {{ui:Riempi a griglia}} | Riempie un bordo aperto con un numero pari di spigoli con una griglia di quadrilateri |
| {{ui:Ponte}} | Unisce due anelli di spigoli aperti selezionati con facce |
| {{ui:Piega}} | Quanto restano netti gli spigoli selezionati quando la mesh viene levigata da una superficie di suddivisione: allontanarsi dal centro, usare la rotella (passi di 0,1) oppure digitare da 0 a 1. Il pannello mostra la piega degli spigoli selezionati e accetta anche un valore digitato. Gli spigoli piegati sono disegnati in magenta |
| {{ui:Ribalta}}, {{ui:Leviga}}, {{ui:Elimina}} | Ribaltano le facce; livellano i vertici verso i loro vicini; eliminano secondo la modalità di selezione |

Ognuno è un solo passo di annullamento. Le coordinate di texture, i colori e i pesi seguono sulle nuove facce e sui nuovi vertici.

## Ricostruire

{{ui:Ricostruisci mesh}} rifà l'intera mesh come triangoli uniformi di una sola dimensione, da indicare quando la si preme (più piccolo significa più fine e più lento). Chiude i fori, unisce i pezzi che si sovrappongono, e uniforma una mesh che la scultura ha stirato. Gli spigoli netti risultano leggermente arrotondati. UV, pittura e pieghe ricominciano. Un solo passo di annullamento.

## Retopologia

Per costruire una mesh nuova e più pulita su una dettagliata (una scultura, una scansione), scegliere quella dettagliata sotto {{ui:Retopologia}} › **Costruisci su** nel pannello, poi:

- **Aggancia i punti spostati alla superficie:** i punti che si spostano, e gli spigoli che si estrudono, cadono sulla sua superficie.
- **Porta i punti selezionati su di essa** sposta ora i punti selezionati sulla sua superficie (un solo passo di annullamento).
- **Mostra gli spigoli di questa mesh davanti** disegna la mesh che si sta costruendo sopra la superficie, così si vede.

## Regolare l'ultima operazione

Dopo {{ui:Inserto}}, {{ui:Smusso}}, {{ui:Taglio ad anello}}, {{ui:Suddividi}}, {{ui:Leviga}}, {{ui:Riempi a griglia}} oppure {{ui:Rotazione a passi}}, il pannello mostra le sue impostazioni (larghezza, segmenti, profilo, tagli …). Cambiarne una e l'operazione viene rifatta da dove era partita, sempre come un solo passo di annullamento.

## Tasti

| | Tasti spingi/tira | Tasti del modellatore |
|---|---|---|
| Sposta, ruota, scala | {{key:M}} {{key:Q}} {{key:S}} | {{key:G}} {{key:R}} {{key:S}} ({{key:G}} due volte fa scorrere) |
| Estrudi, inserto | {{key:P}}, {{key:F}} | {{key:E}}, {{key:I}} |
| Elimina | {{key:E}} oppure {{key:Delete}} | {{key:X}} oppure {{key:Delete}} |
| Piega | {{key:Shift+C}} | {{key:Shift+E}} |
| Seleziona tutto, niente, inverti | {{key:Ctrl+A}}, {{key:Esc}}, {{key:Ctrl+I}} | {{key:A}}, {{key:Alt+A}}, {{key:Ctrl+I}} |
| Entrambi | {{key:Ctrl+B}} smusso, {{key:Ctrl+R}} taglio ad anello, {{key:K}} coltello | lo stesso, e {{key:F}} riempi, {{key:M}} unisci, {{key:Ctrl+X}} dissolvi, {{key:L}} / {{key:Ctrl+L}} collegati, {{key:Alt+N}} ribalta, {{key:O}} proporzionale, {{key:Shift+V}} scorrimento vertici |

Vedere anche [Mesh](topic:meshes), [Modificatori su una mesh](topic:modifiers) e [Non ancora implementato](topic:not-built-yet).
