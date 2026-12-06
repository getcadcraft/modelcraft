---
title: Inviare la volumetria a BimCraft
summary: Passa le masse push/pull a BimCraft come opzioni di volumetria, con piani, impronta, superficie lorda di piano e volume calcolati da ogni solido.
keywords: volumetria, massa, concetto, opzioni, bimcraft, ifc, bim, spingi tira, piani, livelli, superficie lorda di piano, impronta, volume, invia, consegna, massa dell'edificio, fase 2
from: c36777e2
---

## Cosa si farà

Trasformare i blocchi modellati con spingi/tira in opzioni di volumetria che BimCraft comprende, così il concetto prosegue come modello di edificio.

## Prima di iniziare

Rendere ogni massa un **gruppo** o un **componente** e dargli un nome. Ognuno diventa un'opzione. La geometria sciolta non viene inviata.

## Inviarla

1. Selezionare i gruppi da inviare. Con nulla selezionato, vanno tutti i gruppi e i componenti di primo livello.
2. Scegliere {{ui:Esporta}}, poi {{ui:Volumetria verso BimCraft…}}.
3. Digitare il {{ui:Nome del set di opzioni}} e l'{{ui:Altezza di piano}}.
4. Controllare l'elenco: piani, impronta, superficie lorda di piano e volume di ogni opzione.
   Scegliere la {{ui:Versione IFC}} per il file: {{ui:IFC 4.3 (ADD2)}} oppure {{ui:IFC4 (ADD2 TC1)}}. Vale per Invia e per Salva.
5. Scegliere **Invia a BimCraft** per aprire BimCraft in una nuova scheda con le opzioni, oppure {{ui:Salva come IFC}} per scaricare il file e aprirlo lì da sé.

In BimCraft le opzioni sono elencate sotto "Opzioni di volumetria nel modello", dove una può diventare l'opzione corrente e trasformarsi in pareti e solai.

## Come un solido diventa una massa

- **I piani** sono l'altezza del solido divisa per l'altezza di piano, arrotondata, e almeno uno. I piani dividono poi equamente l'altezza del solido, quindi un blocco di 10 m con piani di 3 m ha 3 piani di 3,33 m.
- **La superficie di un piano** è l'area della sezione orizzontale propria del solido al livello di quel piano. Un blocco che arretra ha piani superiori più piccoli, e la superficie lorda di piano è la loro somma.
- **L'impronta** è il contorno della sezione appena sopra la base del solido.
- **Il volume** è quello proprio del solido.

Nel file IFC ogni opzione è un proxy di elemento edilizio (l'impronta sollevata all'altezza del solido) con uno spazio per piano che porta la superficie lorda di quel piano. Tutte le opzioni condividono un solo edificio, con tanti piani quanti ne ha l'opzione più alta.

## Forme semplificate

Un blocco semplice dritto viene inviato esattamente come modellato. Tutto il resto viene comunque inviato, e l'elenco spiega perché la sua forma è semplificata:

- **I suoi piani non sono tutti della dimensione della base** (arretra o è inclinato): la massa in BimCraft è il contorno di base sollevato all'altezza piena, ma le superfici di piano e il volume sono quelli propri del solido.
- **Il solido non è chiuso**: i piani la cui sezione non può essere chiusa non vengono misurati e contano come nulla. Chiudere il solido ({{ui:Informazioni sull'entità}} dice "Solido: Sì") per cifre complete.
- **La sua base ha più di un contorno**: viene usato il più grande come impronta.

## Da sapere

- {{ui:IFC per BimCraft (.ifc)}} è un'esportazione diversa: invia solo forme e nomi, senza piani né superfici.
- Non si carica nulla. Il file viene consegnato alla scheda di BimCraft su questo computer.
