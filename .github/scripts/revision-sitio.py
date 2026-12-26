#!/usr/bin/env python3
"""Revisión automática de PrepperFamily.org.

Se ejecuta en GitHub Actions cada vez que se sube un cambio al sitio.
Revisa, sin salir del repositorio (sin internet):

1. Que todos los enlaces internos apunten a un archivo que existe.
2. Que todas las imágenes locales existan.
3. Que cada página completa tenga título y descripción.
4. Que cada dirección del mapa del sitio (sitemap.xml) exista.
5. Que la versión en el otro idioma de cada página (el enlace
   hreflang del <head>, el que usa el botón de idioma) exista.
6. Que cada página tenga vista previa al compartir (og:image y
   twitter:card), para que el enlace salga con imagen en redes.

No publica nada ni cambia nada: solo avisa si algo falla.
"""

import os
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlparse

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# El script vive en .github/scripts/, la raíz del sitio es dos niveles arriba.

PROBLEMAS = []


def problema(archivo, detalle):
    PROBLEMAS.append(f"{archivo}: {detalle}")


class Enlaces(HTMLParser):
    """Recoge href, src y srcset de un archivo HTML."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.enlaces = []
        self.titulo = ""
        self.descripcion = ""
        self.es_redireccion = False
        self.og_image = ""
        self.twitter_card = ""
        self._en_titulo = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("a", "link", "area") and a.get("href"):
            if tag == "link" and a.get("rel") == "alternate" and a.get("hreflang") in ("en", "es", "x-default"):
                self.enlaces.append(("alternate", a["href"]))
            else:
                self.enlaces.append(("href", a["href"]))
        if tag in ("img", "script", "source", "video", "iframe") and a.get("src"):
            self.enlaces.append(("src", a["src"]))
        if tag in ("img", "source") and a.get("srcset"):
            for parte in a["srcset"].split(","):
                url = parte.strip().split(" ")[0]
                if url:
                    self.enlaces.append(("srcset", url))
        if tag == "meta" and a.get("name") == "description":
            self.descripcion = a.get("content", "").strip()
        if tag == "meta" and a.get("property") == "og:image":
            self.og_image = a.get("content", "").strip()
        if tag == "meta" and a.get("name") == "twitter:card":
            self.twitter_card = a.get("content", "").strip()
        if tag == "meta" and a.get("http-equiv", "").lower() == "refresh":
            self.es_redireccion = True
            contenido = a.get("content", "")
            if "url=" in contenido.lower():
                url = contenido.split("url=", 1)[1].strip().strip("'\"")
                if url:
                    self.enlaces.append(("refresh", url))
        if tag == "title":
            self._en_titulo = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._en_titulo = False

    def handle_data(self, data):
        if self._en_titulo:
            self.titulo += data.strip()


def es_externo(url):
    """URLs que no se revisan: externas, correo, teléfono, datos y plantillas."""
    if url.startswith(("http://prepperfamily.org", "https://prepperfamily.org")):
        return False
    return (
        url.startswith(("http://", "https://", "//", "mailto:", "tel:",
                        "javascript:", "data:"))
        or "${" in url
        or "{{" in url
    )


def resolver(url, archivo):
    """Convierte un enlace en una ruta local. Devuelve None si no se revisa."""
    if not url or url.startswith("#"):
        return None
    if es_externo(url):
        return None
    ruta = urlparse(url).path
    if not ruta:
        return None
    if ruta.startswith("/"):
        local = os.path.join(RAIZ, ruta.lstrip("/"))
    else:
        local = os.path.join(os.path.dirname(archivo), ruta)
    return os.path.normpath(local)


def existe(local):
    """True si la ruta es un archivo, o una carpeta con su index.html."""
    if os.path.isfile(local):
        return True
    if os.path.isdir(local):
        return os.path.isfile(os.path.join(local, "index.html"))
    if os.path.isfile(local + "/index.html"):
        return True
    return False


def revisar_archivo(archivo):
    with open(archivo, encoding="utf-8", errors="ignore") as f:
        contenido = f.read()
    es_pagina = "<!doctype html" in contenido[:500].lower()
    parser = Enlaces()
    parser.feed(contenido)

    if es_pagina and not parser.es_redireccion:
        if not parser.titulo:
            problema(archivo, "la página no tiene título")
        # Las páginas de error y la de sin conexión no llevan descripción.
        if not parser.descripcion and os.path.basename(archivo) not in (
                "404.html", "offline.html"):
            problema(archivo, "la página no tiene descripción")
        if os.path.basename(archivo) not in ("404.html", "offline.html"):
            if not parser.og_image:
                problema(archivo, "sin vista previa al compartir (og:image)")
            if not parser.twitter_card:
                problema(archivo, "sin tarjeta de Twitter (twitter:card)")

    n_enlaces = 0
    for tipo, url in parser.enlaces:
        local = resolver(url, archivo)
        if local is None:
            continue
        n_enlaces += 1
        if not existe(local):
            if tipo == "alternate":
                problema(archivo, f"la versión en el otro idioma no existe: {url}")
            else:
                problema(archivo, f"{tipo} roto: {url}")
    return es_pagina, n_enlaces


def revisar_sitemap():
    ruta = os.path.join(RAIZ, "sitemap.xml")
    if not os.path.isfile(ruta):
        problema("sitemap.xml", "no existe el archivo")
        return 0
    try:
        arbol = ET.parse(ruta)
    except ET.ParseError as e:
        problema("sitemap.xml", f"no es XML válido: {e}")
        return 0
    espacio = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    urls = arbol.getroot().findall(".//s:loc", espacio)
    if not urls:
        urls = arbol.getroot().findall(".//loc")
    n = 0
    for elemento in urls:
        loc = (elemento.text or "").strip()
        if not loc:
            continue
        n += 1
        ruta_url = urlparse(loc).path
        local = os.path.join(RAIZ, ruta_url.lstrip("/"))
        if not existe(os.path.normpath(local)):
            problema("sitemap.xml", f"dirección sin página: {loc}")
    return n


def main():
    paginas = 0
    enlaces = 0
    for carpeta, _, archivos in os.walk(RAIZ):
        if ".git" in carpeta or ".github" in carpeta:
            continue
        for nombre in sorted(archivos):
            if not nombre.endswith(".html"):
                continue
            archivo = os.path.join(carpeta, nombre)
            es_pagina, n = revisar_archivo(archivo)
            paginas += 1 if es_pagina else 0
            enlaces += n
    urls_mapa = revisar_sitemap()

    print(f"Páginas revisadas: {paginas}")
    print(f"Enlaces e imágenes internos revisados: {enlaces}")
    print(f"Direcciones del mapa del sitio revisadas: {urls_mapa}")
    if PROBLEMAS:
        print(f"\n{len(PROBLEMAS)} problema(s):")
        for p in PROBLEMAS:
            print(f"  - {p}")
        sys.exit(1)
    print("\nTodo bien: sin enlaces rotos, sin imágenes que falten, "
          "con título y descripción en cada página, con el mapa del "
          "sitio correcto y con la versión en el otro idioma de cada "
          "página existiendo.")


if __name__ == "__main__":
    main()
