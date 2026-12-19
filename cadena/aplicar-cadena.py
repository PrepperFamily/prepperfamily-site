#!/usr/bin/env python3
"""Cadena circular de artículos PrepperFamily.org.

Lee cadena.json (la única lista ordenada) e inserta/actualiza la tarjeta
«Sigue con esto» / «Continue with this» al final de cada artículo ES/EN,
justo antes de <div id="pf-article-nav-bottom"></div> (donde va Guardar).
El último artículo enlaza al primero: el círculo se cierra solo.

Idempotente: la tarjeta va entre marcadores
<!-- pf-cadena:inicio --> ... <!-- pf-cadena:fin -->
y re-ejecutar reemplaza ese bloque, nunca duplica.

Uso:
  python3 aplicar-cadena.py --dry-run     # reporta sin escribir
  python3 aplicar-cadena.py               # aplica en el repo
  python3 aplicar-cadena.py --repo RUTA   # otro repo
  python3 aplicar-cadena.py --preview tinturas-herbales
      # copia ese artículo a vista-previa-<slug>.html con la tarjeta puesta

Añadir un artículo nuevo (3 pasos):
  1. Publica el artículo ES/EN como siempre.
  2. Insértalo en cadena.json en el lugar que le toca en la cadena.
  3. Corre este script (sin --dry-run) y commitea los cambios que reporte.
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
INICIO = "<!-- pf-cadena:inicio -->"
FIN = "<!-- pf-cadena:fin -->"
ANCLA = '<div id="pf-article-nav-bottom"></div>'

CSS = """
<style>
.pf-cadena{max-width:760px;margin:2.5rem auto 1.5rem;padding:0 1rem;box-sizing:border-box}
.pf-cadena-card{display:flex;gap:1rem;align-items:center;background:#17351d;border:1px solid #c9a84c;border-radius:16px;padding:1rem 1.1rem;text-decoration:none;box-shadow:0 6px 20px rgba(23,53,29,.25);transition:transform .15s ease}
.pf-cadena-card:hover{transform:translateY(-2px)}
.pf-cadena-img{width:92px;height:92px;object-fit:cover;border-radius:12px;flex:0 0 auto;background:#274828}
.pf-cadena-txt{min-width:0}
.pf-cadena-kicker{display:block;color:#e8cf8a;font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:.25rem}
.pf-cadena-title{display:block;color:#fbf6ec;font-size:1.12rem;font-weight:700;line-height:1.3}
.pf-cadena-hook{display:block;color:#d8e2d0;font-size:.95rem;line-height:1.45;margin-top:.3rem}
.pf-cadena-arrow{margin-left:auto;color:#c9a84c;font-size:1.6rem;flex:0 0 auto}
@media(max-width:560px){.pf-cadena-img{width:68px;height:68px}.pf-cadena-title{font-size:1rem}.pf-cadena-arrow{display:none}}
</style>""".strip()


def tarjeta(actual, siguiente, idioma):
    es = idioma == "es"
    kicker = "Sigue con esto" if es else "Continue with this"
    titulo = siguiente["titulo_es"] if es else siguiente["titulo_en"]
    # El gancho vive en el artículo actual: es la frase de transición al siguiente.
    gancho = actual.get("gancho_es" if es else "gancho_en", "")
    url = siguiente["url_es"] if es else siguiente["url_en"]
    img = siguiente.get("imagen", "")
    img_html = (
        f'<img class="pf-cadena-img" src="{html.escape(img, quote=True)}" '
        f'alt="" loading="lazy" width="92" height="92">'
        if img else ""
    )
    hook_html = f'<span class="pf-cadena-hook">{html.escape(gancho)}</span>' if gancho else ""
    return (
        f"{INICIO}\n{CSS}\n"
        f'<nav class="pf-cadena" aria-label="{kicker}">'
        f'<a class="pf-cadena-card" href="{html.escape(url, quote=True)}">'
        f"{img_html}"
        f'<span class="pf-cadena-txt">'
        f'<span class="pf-cadena-kicker">{kicker}</span>'
        f'<span class="pf-cadena-title">{html.escape(titulo)}</span>'
        f"{hook_html}</span>"
        f'<span class="pf-cadena-arrow" aria-hidden="true">→</span>'
        f"</a></nav>\n{FIN}"
    )


def aplicar_a_texto(texto, bloque):
    """Devuelve (texto_nuevo, accion). accion: insertada|actualizada|sin-cambio|sin-ancla"""
    patron = re.compile(re.escape(INICIO) + r".*?" + re.escape(FIN), re.S)
    if patron.search(texto):
        nuevo = patron.sub(lambda _: bloque, texto, count=1)
        return nuevo, ("sin-cambio" if nuevo == texto else "actualizada")
    if ANCLA not in texto:
        return texto, "sin-ancla"
    return texto.replace(ANCLA, bloque + "\n" + ANCLA, 1), "insertada"


def ruta_articulo(repo, url):
    return repo / url.strip("/") / "index.html"


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--repo", default=str(Path.home() / "workspace/prepperfamily-site"))
    ap.add_argument("--lista", default=str(AQUI / "cadena.json"))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--preview", metavar="SLUG_ES",
                    help="genera vista-previa-<slug>.html sin tocar el repo")
    args = ap.parse_args()

    repo = Path(args.repo)
    articulos = json.loads(Path(args.lista).read_text())["articulos"]
    n = len(articulos)
    if n < 2:
        sys.exit("La cadena necesita al menos 2 artículos.")

    if args.preview:
        idx = next((i for i, a in enumerate(articulos)
                    if a["slug_es"] == args.preview), None)
        if idx is None:
            sys.exit(f"No existe {args.preview} en la cadena.")
        origen = ruta_articulo(repo, articulos[idx]["url_es"])
        texto = origen.read_text()
        nuevo, accion = aplicar_a_texto(
            texto, tarjeta(articulos[idx], articulos[(idx + 1) % n], "es"))
        # La copia vive fuera del repo: rutas relativas de assets a absolutas.
        nuevo = nuevo.replace("../../../../assets/", "/assets/")
        destino = AQUI / f"vista-previa-{args.preview}.html"
        destino.write_text(nuevo)
        print(f"Vista previa ({accion}): {destino}")
        print(f"Enlaza a: {articulos[(idx + 1) % n]['url_es']}")
        return

    resumen = {"insertada": 0, "actualizada": 0, "sin-cambio": 0, "sin-ancla": 0}
    for i, art in enumerate(articulos):
        siguiente = articulos[(i + 1) % n]
        for idioma in ("es", "en"):
            ruta = ruta_articulo(repo, art[f"url_{idioma}"])
            if not ruta.exists():
                print(f"  FALTA archivo: {ruta}")
                resumen["sin-ancla"] += 1
                continue
            texto = ruta.read_text()
            nuevo, accion = aplicar_a_texto(texto, tarjeta(art, siguiente, idioma))
            resumen[accion] += 1
            if accion != "sin-cambio":
                print(f"  {accion:12s} {art[f'url_{idioma}']} -> {siguiente[f'url_{idioma}']}")
            if accion in ("insertada", "actualizada") and not args.dry_run:
                ruta.write_text(nuevo)
    modo = "DRY-RUN (no se escribió nada)" if args.dry_run else "APLICADO"
    print(f"\n{modo}: {n} artículos x2 idiomas = {2*n} tarjetas | "
          + " · ".join(f"{k}: {v}" for k, v in resumen.items()))


if __name__ == "__main__":
    main()
