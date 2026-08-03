# algoritmos_hash

Web educativa sobre funciones hash criptográficas: **SHA-1, SHA-2, SHA-3, BLAKE2 y BLAKE3**,
más un estudio de seguridad transversal sobre **efecto avalancha, colisiones, preimagen y segunda
preimagen**.

🔗 **Sitio en vivo:** https://melvinfranco99.github.io/algoritmos_hash/

## Qué incluye

Cada uno de los 5 algoritmos tiene su propia página con:

- Historia y contexto de diseño.
- Explicación progresiva, de una analogía sencilla a la estructura interna real.
- Matemáticas formales (renderizadas con KaTeX).
- Variantes del algoritmo.
- Tablas de parámetros y un gráfico de rendimiento medido con `hashlib` de Python.
- Ejemplos progresivos y una demo interactiva (calculadora de hash en vivo + minijuego de "minado").
- Un análisis honesto de si el algoritmo se puede romper hoy, y por qué (o por qué no).
- Código Python para implementarlo — ejecutable en el propio navegador vía **Pyodide**.
- Código Python para atacarlo (fuerza bruta, paradoja del cumpleaños, extensión de longitud
  cuando aplica), también ejecutable en vivo.

Las 4 páginas de seguridad transversal (avalancha, colisiones, preimagen, segunda preimagen)
comparan los 5 algoritmos con sus propias demos, calculadoras y estudios estadísticos.

## Stack técnico

Sitio 100% estático (HTML/CSS/JS sin build step), pensado para GitHub Pages:

- **Hashing en el navegador:** [hash-wasm](https://github.com/Daninet/hash-wasm) (SHA-1/2/3, BLAKE2)
  y [js-sha3](https://github.com/emn178/js-sha3) (SHAKE128/256).
- **BLAKE3:** implementación de referencia en Python puro (para Pyodide, que no puede instalar el
  paquete oficial basado en Rust) más `hash-wasm` para las demos en JavaScript.
- **Matemáticas:** [KaTeX](https://katex.org/).
- **Resaltado de código:** [highlight.js](https://highlightjs.org/).
- **Python en el navegador:** [Pyodide](https://pyodide.org/) (cargado bajo demanda desde su CDN
  oficial solo al pulsar "Ejecutar").

Todas las librerías anteriores están vendorizadas en `assets/js/vendor/` (licencias en
`assets/js/vendor/licenses/`), salvo Pyodide, que por su tamaño se carga perezosamente desde
jsDelivr — así el resto del sitio carga al instante y funciona sin conexión salvo la primera vez
que se ejecuta Python.

## Desarrollo local

No hace falta ningún build. Basta con servir la carpeta con cualquier servidor estático:

```bash
python -m http.server 8000
# abrir http://localhost:8000
```

## Licencia

Contenido educativo. Las librerías de terceros vendorizadas conservan sus licencias originales
(ver `assets/js/vendor/licenses/`).
