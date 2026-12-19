# Cadena circular de artículos — PrepperFamily.org

Sistema aprobado por Jesús el 2026-12-18 («Perfecto. Pues entonces agrégalo»)
y publicado ese mismo día en los 36 artículos ES/EN.

## Cómo funciona
- `cadena.json` es la única lista ordenada (36 artículos ES/EN emparejados).
  El orden de la lista ES el sistema: cada artículo enlaza al siguiente y el
  último (Peticiones cristianas) enlaza al primero (Mochila de 72 horas).
- `aplicar-cadena.py` inserta/actualiza la tarjeta «Sigue con esto» /
  «Continue with this» al final de cada artículo, antes de
  `<div id="pf-article-nav-bottom"></div>` (donde va Guardar).
- Idempotente: la tarjeta vive entre `<!-- pf-cadena:inicio -->` y
  `<!-- pf-cadena:fin -->`; re-ejecutar reemplaza, nunca duplica.
- CSS propio con prefijo `pf-cadena-`, verde bosque/dorado, responsive;
  no toca el diseño único de cada artículo.

## Criterio del orden propuesto
1. Orden como camina una familia: primero salir de la emergencia (mochila),
   luego comer, cocinar, conservar y curar en casa.
2. Después el agua y producir comida (huerto y tilapias), porque sin eso
   la despensa se acaba.
3. Con el sustento cubierto, la cadena pasa a Resistencia: proteger la
   casa, los roles y educar a los hijos.
4. Al final Fortaleza: la Biblia en orden histórico y los conceptos que
   sostienen todo lo demás.
5. El círculo se cierra volviendo a la mochila: fe y práctica se alimentan
   mutuamente.

## Uso
```bash
python3 cadena/aplicar-cadena.py --dry-run            # reporta sin escribir
python3 cadena/aplicar-cadena.py                      # aplica en el repo
python3 cadena/aplicar-cadena.py --preview <slug-es>  # vista previa de un artículo
```

## Añadir un artículo nuevo (3 pasos)
1. Publica el artículo ES/EN como siempre.
2. Insértalo en `cadena.json` en el lugar que le toca en la cadena.
3. Corre `python3 cadena/aplicar-cadena.py`, sube la versión del Service
   Worker (`sw.js`) y commitea los cambios que reporte (solo cambian el
   artículo nuevo y su vecino anterior).
