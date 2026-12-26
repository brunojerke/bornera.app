# Bornera

Editor y simulador de automatismos eléctricos, liviano y de código abierto. Permite dibujar circuitos de mando y potencia con símbolos IEC 60617 y simularlos: pulsadores, contactores, relés térmicos, lámparas y motores. Está pensado para correr fluido en equipos de bajos recursos, como las netbooks escolares.

## Estado

**Versión 0.1.11**: editor de circuitos con copiar y pegar, etiquetado, referencias cruzadas y validaciones (fases 3 y 3b), guardar y abrir completo (fase 4): autoguardado con recuperación después de un corte, archivos recientes, doble clic en un `.brn` en Windows y exportación sin comprimir (`.brn.json`), y simulación del mando (fase 5): con F5 o el botón Play se entra a Simular, los pulsadores se accionan manteniendo el botón del mouse (Mayús+clic los deja apretados), los contactores y las lámparas responden y los cables se pintan según su potencial; si el circuito oscila, la simulación se detiene y avisa.

La biblioteca tiene **58 símbolos**, con mando y potencia, en el panel Componentes: carpetas plegables (Fuentes, Protección, Maniobra, Cargas, Sensores y Otros) con una miniatura de cada símbolo, un buscador por nombre o etiqueta y un filtro Todos, Mando o Potencia. Desde la 0.1.6 están la red trifásica con neutro, contactores principales, termomagnéticas, diferenciales, guardamotor, seccionador, fusibles, relé térmico, motores, selector, seta de emergencia, final de carrera y bocina. Los contactores, térmicos y protecciones de varios polos se cablean polo por polo y las referencias cruzadas los muestran (por ejemplo «NA 1-2, 3-4, 5-6»). Ya se puede dibujar una inversión de giro completa, con mando y potencia. La 0.1.7 suma fuentes de continua, variable y conmutada, transformadores y variac, el diferencial de 3 polos, sensores inductivo, capacitivo y fotoeléctrico, presostato y termostato, electroválvulas, motor de continua (biblioteca 2), relé de control de fases, relé de sobrecorriente y sus contactos (fase 6b). La 0.1.9 suma el final de carrera conmutado, y la 0.1.10, la bobina y el contacto del relé temporizador a la conexión y a la desconexión.

En Simular, la red trifásica da potencial a cada fase, los contactos principales siguen a su bobina, el selector, la seta y los sensores cambian de posición con un clic (los sensores inductivo, capacitivo y fotoeléctrico, solo si están alimentados), el final de carrera, el presostato y el termostato se accionan como un pulsador y la bocina se activa igual que la lámpara.

La 0.1.7 (fase 6b) simula la potencia. El motor trifásico gira con sus tres fases y una flecha muestra el sentido; si le falta una fase, se para y avisa. Las termomagnéticas, los diferenciales, el guardamotor, el seccionador y los fusibles se abren, disparan o funden con un clic, y el térmico y el relé de sobrecorriente disparan con un clic y se rearman con otro. Un corto dispara la protección que lo corta (termomagnética, guardamotor o fusible) y la simulación sigue; si ninguna lo corta, se detiene y avisa. El relé de control de fases detecta la falta de fase y la secuencia invertida. Desde la 0.1.10, el térmico y el guardamotor también disparan solos por falta de fase, a los 10 s.

La 0.1.8 (fase Interfaz) renueva la ventana. Un menú dentro de la app (Archivo, Editar, Ver, Insertar, Proyecto, Simulación y Herramientas) y una barra de íconos con Play, Pausa, Paso y Detener: en Pausa se avanza un paso por vez y se ve qué cambió. Lo que dispara (protecciones, térmicos, fusibles) queda con un contorno propio y parpadea al disparar. El panel Propiedades muestra los contactos de cada bobina y, en Simular, el estado de lo que elegís. Un documento puede tener varias hojas, con pestañas: la misma etiqueta es la misma red, bobina o térmico en todas, se simulan juntas y las referencias cruzadas indican la hoja (por ejemplo «(2: 10, 11)»). Suma reglas en milímetros, una barra de estado con la posición, la cuadrícula y el zoom, la letra IBM Plex Sans y una ventana de configuración (Herramientas › Configuración… o Ctrl+,): tema oscuro (por defecto) o claro, letra y tamaño, cuadrícula, reglas, copia de recuperación y etiquetado automático, que ahora se puede apagar. «Renumerar todo» vuelve a numerar las etiquetas desde 1, por hoja y de izquierda a derecha, y se deshace de una vez.

La 0.1.9 (fase 6c) simula de dónde sale la tensión. La red, cada fuente y cada transformador son circuitos separados: una lámpara entre el + de una fuente y el neutro de la red no enciende, y un cable entre los dos los une en ese punto sin hacer corto. El secundario de un transformador y la salida de la fuente conmutada tienen tensión solo con su entrada alimentada; el transformador trifásico pide sus tres fases y su secundario sigue el orden de las fases del primario. Distingue alterna de continua: lo que no anda con la que le llega queda apagado y avisa. Los sensores inductivo, capacitivo y fotoeléctrico son PNP y conmutan solo con el marrón (BN) en el + y el azul (BU) en el −. El final de carrera conmutado tiene un común (11), un contacto cerrado (11-12) y uno abierto (11-14).

Un `.brn` de la 0.1.8 abre en la 0.1.9 sin cambios, pero estos circuitos simulan distinto:

- **Sensor inductivo, capacitivo o fotoeléctrico** sin el cable azul (BU), conectado al revés o alimentado con alterna: antes conmutaba igual; ahora no conmuta y avisa.
- **Motor de continua** conectado a alterna, o **transformador monofásico o variac** alimentado con continua: antes andaban; ahora quedan apagados y avisan.
- **Transformador o fuente conmutada sin alimentar:** antes su salida tenía tensión siempre; ahora, solo con la entrada alimentada.
- **Transformador trifásico** con una fase de menos: ahora queda apagado y avisa. Con dos fases cruzadas en la entrada, el motor del secundario gira al revés.
- **Carga entre dos fuentes distintas:** antes encendía; ahora no, salvo que un cable una las dos fuentes.
- **Cable entre dos fuentes distintas** (por ejemplo, un borne del secundario al neutro): antes era un cortocircuito; ahora las une. Un segundo cable entre otros dos puntos sí es un cortocircuito.
- **Motor trifásico o relé de control de fases** con fases de fuentes distintas: antes podía andar; ahora no y avisa falta de fase.

Al revés, un `.brn` con el final de carrera conmutado cableado no abre en la 0.1.8; si está suelto, abre con un aviso y se dibuja con «?».

La 0.1.10 (fase Temporizadores) simula el tiempo. Los relés temporizadores (KT) a la conexión y a la desconexión tienen bobina A1-A2 y un contacto conmutado 15-16-18; el de desconexión no lleva alimentación auxiliar. El tiempo se cambia en Propiedades, de 0,1 a 3600 s (5 s al colocarlo), con coma o punto. En Simular, la cuenta regresiva se ve junto a la bobina del KT, en segundos enteros (desde un minuto, como «1:05»); Pausa la congela y Paso salta al próximo vencimiento y lo dice en la barra («Paso 1: venció KT1»). Un motor en falta de fase dispara a los 10 s la protección de su camino más cercana al motor (térmico, guardamotor o relé de sobrecorriente) y avisa «F1 disparó: falta de fase en M1»; Pausa también congela esa cuenta.

Un `.brn` de la 0.1.9 abre en la 0.1.10 sin cambios y simula igual, salvo un **motor en falta de fase con un térmico, guardamotor o relé de sobrecorriente en su camino**: en la 0.1.9 solo avisaba; ahora lo dispara a los 10 s. Al revés, un `.brn` con un KT o sus contactos cableados no abre en la 0.1.9 («no está en la biblioteca y tiene cables en sus bornes»); si están sueltos, abre con un aviso y se dibujan con «?» (probado con la 0.1.9 instalada).

La 0.1.11 (fase Dibujo y documentación) suma el dibujo libre y los datos del plano. Las herramientas Línea (L), Rectángulo (E) y Texto (T) dibujan debajo de los cables; no son eléctricas: no tienen bornes ni cambian la simulación. Se eligen, mueven, copian y borran como los símbolos; una línea se estira por la punta y un rectángulo por la esquina, con trazo continuo o a rayas, y un texto lleva hasta 10 líneas en tres tamaños. Con nada elegido, Propiedades muestra los datos del documento (título, autor, fecha, cliente, plano n.º y revisión), el nombre de la hoja y el marco: A4 o A3, horizontal o vertical, con un rótulo fijo abajo a la derecha que lleva esos datos y «Hoja N de M». El tiempo de cada KT se ve junto a su bobina («5 s»). Ctrl+A selecciona toda la hoja, y nada puede quedar fuera del área de dibujo (25 m para cada lado).

Un `.brn` de la 0.1.10 abre en la 0.1.11 sin cambios y simula igual. Al revés, un `.brn` con **dibujos, marco, cliente, plano n.º o revisión** no abre en la 0.1.10 o anterior («El archivo está hecho con una versión más nueva de Bornera»); el título, el autor y la fecha solos no lo cambian, y sin nada de lo anterior vuelve a abrir (probado con la 0.1.10 instalada). La primera vez que se guarda un archivo así, Bornera avisa «Este archivo ya no abre en Bornera 0.1.10 o anterior»; Exportar sin comprimir no avisa, pero esa copia tampoco abre.

Un `.brn` de la 0.1.8 con varias hojas abre en la 0.1.7 con el aviso «Tiene N hojas: solo se ve la primera»: se edita y se simula solo la primera, y al guardar conserva las demás. Un `.brn` de la 0.1.7 con símbolos nuevos cableados no abre en la 0.1.6. El plan completo está en [docs/arquitectura.md](docs/arquitectura.md).

[Descargas](https://github.com/brunojerke/bornera.app/releases) · [Instalar en Windows](#instalar-en-windows)

## Cómo correrlo

Requisitos: [Node.js](https://nodejs.org/) LTS, [Rust](https://rustup.rs/) y los [requisitos de Tauri](https://v2.tauri.app/start/prerequisites/) para tu sistema (en Windows, Microsoft C++ Build Tools y WebView2; en Linux, los paquetes de desarrollo de WebKitGTK).

```sh
npm install
npm run tauri dev   # abre la app de escritorio
```

Otros comandos:

```sh
npm test            # tests
npm run check       # chequeo de tipos
npm run bench       # tiempos de dibujado con 100, 500 y 2000 símbolos (necesita Chrome, Chromium o Edge)
npm run tauri build # genera el instalador
```

## Instalar en Windows

Los instaladores de Windows (`.msi`) todavía no están firmados, así que Windows SmartScreen puede mostrar "Windows protegió su PC". Para instalar, hacé clic en "Más información" y después en "Ejecutar de todas formas".

Para actualizar, instalá el `.msi` nuevo encima, sin desinstalar la versión anterior: queda una sola Bornera. El instalador asocia los archivos `.brn`, así que se abren con doble clic.

Los instaladores los compila GitHub Actions desde este repositorio al publicar un tag `v*` ([`.github/workflows/release.yml`](.github/workflows/release.yml)).

## Privacidad

Bornera no envía datos por red: no tiene telemetría, cuentas ni actualizaciones automáticas. Los circuitos se guardan en los archivos .brn que elegís en tu computadora. Mientras trabajás, Bornera guarda además una copia de recuperación y la lista de archivos recientes en su carpeta de datos, también en tu computadora; la copia se borra al guardar o al cerrar bien.

## Licencia

Bornera es software libre bajo la [Licencia Pública General de GNU, versión 3](LICENSE) (GPL-3.0).

Fuentes de terceros: la letra de la interfaz es [IBM Plex Sans](https://github.com/IBM/plex) (© IBM Corp.), bajo la [SIL Open Font License 1.1](static/fuentes/OFL.txt); va dentro de la app, sin modificar.
