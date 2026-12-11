#!/usr/bin/env python3
"""Caratteri per la carta: istanze statiche di Literata, senza contorni sovrapposti.

Perché: Chrome mette nel PDF i caratteri variabili come disegni (Type 3) e alcune stampanti
(la Pantum di casa, 5/12/2026) li riempiono con un'altra regola e lasciano le lettere vuote.
Un carattere statico entra nel PDF come TrueType; togliere le sovrapposizioni è una sicurezza in più.

Uso, dalla cartella nuova/:  python3 strumenti/caratteri-carta.py
Scrive fonts/b-literata-carta-{tondo,corsivo}-{400,700}.woff2 dai due file variabili del brand book.
Serve fontTools con skia-pathops (pip install fonttools brotli skia-pathops)."""
import pathlib, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

QUI = pathlib.Path(__file__).resolve().parent.parent
FONTI = {"tondo": QUI / "fonts/b-literata-tondo.woff2", "corsivo": QUI / "fonts/b-literata-corsivo.woff2"}
PESI = (400, 700)
OTTICA = 12   # la misura ottica del testo corrente (11 pt sulla carta)

def main():
    for stile, fonte in FONTI.items():
        for peso in PESI:
            f = TTFont(fonte)
            statico = instancer.instantiateVariableFont(
                f, {"wght": peso, "opsz": OTTICA}, overlap=instancer.OverlapMode.REMOVE)
            nome = f"B Literata Carta"
            for rec in statico["name"].names:
                if rec.nameID in (1, 16):
                    rec.string = nome
                elif rec.nameID in (4,):
                    rec.string = f"{nome} {stile} {peso}"
                elif rec.nameID == 6:
                    rec.string = f"BLiterataCarta-{stile}{peso}"
            out = QUI / f"fonts/b-literata-carta-{stile}-{peso}.woff2"
            statico.flavor = "woff2"
            statico.save(out)
            assert "fvar" not in TTFont(out), out
            print(out.relative_to(QUI), out.stat().st_size, "byte")

if __name__ == "__main__":
    sys.exit(main())
