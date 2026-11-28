# PAS 97 · Genera apps-script/gestio_db/Rebuts.gs a partir de l'Apps Script de l'aplicació de rebuts (projecte-rebuts).
# Ús: python3 lib/gestio/rebuts_gs.py ..\\projecte-rebuts\\apps-script\\Code.gs
import sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
dest = pathlib.Path(__file__).resolve().parents[2] / 'apps-script' / 'gestio_db' / 'Rebuts.gs'
actual = dest.read_text(encoding='utf-8')
cap = actual[:actual.index("// ---- Codi de l'aplicació de rebuts")]
peu = actual[actual.index("\n  return { resum_: resum_"):]
cos = src.replace('SpreadsheetApp.getActiveSpreadsheet()', 'ssRebuts_()')
dest.write_text(cap + "// ---- Codi de l'aplicació de rebuts (versió 7) ----\n" + cos + peu, encoding='utf-8')
print('Fet:', dest)
