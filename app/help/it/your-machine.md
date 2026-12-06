---
title: Hardware usato per il rendering
summary: Impostazioni › Rendering mostra la grafica, i core del processore e la memoria che questo browser consente all'app, e il livello che stabilisce da dove inizia il rendering.
keywords: il tuo computer, scheda grafica, gpu, webgpu, webgl, processore, cpu, core, thread, memoria, ram, memoria condivisa, isolamento, livello, velocità, lento, velocità di rendering, portatile, fps, frequenza dei fotogrammi, misuratore di velocità, prestazioni, memoria grafica, vista lenta
from: f17b3dff
---

Aprire {{ui:Impostazioni}} ({{key:Mod+,}}), restare sulla scheda di questa app e scorrere fino a {{ui:Rendering}}. {{ui:Il tuo computer}} elenca ciò che questo browser consente all'app per il rendering. Nulla di ciò lascia questo computer.

| Riga | Significato |
|---|---|
| {{ui:Grafica}} | La scheda grafica che il browser riporta. "WebGPU" significa che può svolgere tutto il lavoro di rendering; "solo WebGL 2" significa che la vista live e {{ui:Render di un'immagine…}} la usano (alta qualità con il path tracer WebGL), mentre il rendering nella vista e la coda di render, che richiedono WebGPU, non sono offerti; uno stand-in software significa che tutto gira sul processore |
| {{ui:Processore}} | Quanti core del processore riporta il browser |
| {{ui:Memoria}} | Circa quanta memoria ha il computer, quando il browser lo dice. Alcuni browser non lo fanno |
| {{ui:Memoria condivisa}} | Se la pagina può condividere la memoria tra i suoi worker. Attiva, ogni core può lavorare su un'unica copia di una scena; disattiva, ognuno ne richiede una propria, quindi una scena grande entra in meno core contemporaneamente |
| {{ui:Codice del processore veloce}} | Se il browser esegue il codice WebAssembly più veloce. Senza, si usa un ripiego più lento |
| {{ui:Livello}} | {{ui:Scheda grafica, alta}}, {{ui:Scheda grafica, base}} o {{ui:Solo processore}}, con il motivo sotto |

## Il livello

Il livello stabilisce da dove inizia la [vista live](topic:live-view) ({{ui:Per questo computer}}), quanti elementi di scatter disegna, e quante facce una [superficie di suddivisione](topic:modifiers#subdivision-surface) può mostrare nella vista, così che un portatile con una grafica integrata o senza scheda grafica resti reattivo. Un chip grafico integrato o di un telefono, oppure 4 GB di memoria o meno, non ottiene mai {{ui:Scheda grafica, alta}}.

:::note
I browser differiscono. Lo stesso computer può mostrare WebGPU in un browser e "solo WebGL 2" in un altro. Su Linux la maggior parte dei browser non ha ancora WebGPU.
:::

## Misuratore di velocità

Quando la rotazione sembra lenta, scegliere {{ui:Vista}} › {{ui:Misuratore di velocità}} (oppure cercare fps, frequenza dei fotogrammi, velocità, prestazioni o memoria grafica). Compare una piccola casella in basso a sinistra della vista 3D. All'inizio è disattivata, e la scelta resta salvata su questo computer.

| Riga | Significato |
|---|---|
| {{ui:Fotogrammi al secondo}} | Quanti fotogrammi la vista disegna ogni secondo mentre si ruota, si sposta o si modifica. Diventa del colore di avviso sotto 30 e del colore di errore sotto 15, e la sua descrizione lo dice a parole |
| {{ui:Fotogramma più lento}} | Il tempo più lungo che un fotogramma ha impiegato negli ultimi cinque secondi |
| {{ui:Triangoli}}, {{ui:Chiamate di disegno}} | Ciò che ha disegnato l'ultimo fotogramma. Meno di uno dei due rende un fotogramma più leggero |
| {{ui:Geometrie}}, {{ui:Texture}} | Quante ne tiene il lato grafico di ciascuna |
| {{ui:Memoria grafica}} | Una stima: la dimensione dei buffer e delle texture del modello sommati. Non è ciò che la scheda grafica ha o usa, perché un browser non lo dice a una pagina |

La riga dice {{ui:In attesa}} quando non è stato disegnato nulla per mezzo secondo. La vista disegna solo quando qualcosa cambia, quindi mentre il modello è fermo non c'è una frequenza di fotogrammi; non è "0". Il piccolo grafico sotto le righe mostra i tempi dei fotogrammi degli ultimi dieci secondi. {{ui:Copia}} mette le righe negli Appunti come testo, con la versione dell'app e il renderer grafico riportato dal browser, da incollare in una segnalazione. La croce chiude la casella. La casella non sottrae mai il mouse alla vista, eccetto sui suoi due pulsanti.

Se la frequenza è bassa, guardare il livello sopra e la riga della grafica: uno stand-in software o {{ui:Solo processore}} è lento per natura. Meno triangoli e chiamate di disegno (nascondere ciò che non serve, usare componenti per le parti ripetute) aiutano di più.

Non ancora implementato: l'uso reale della memoria della scheda, il misuratore nelle altre app, un registro salvato su file.
