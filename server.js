const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const Groq = require("groq-sdk");
const fs = require("fs");
const path = require("path");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

/* =========================================================
   API KEY
========================================================= */

const API_KEY = process.env.GROQ_API_KEY;

if (!API_KEY) {
    console.error("");
    console.error("========================================");
    console.error(" ERROR: FALTA GROQ_API_KEY");
    console.error("========================================");
    console.error("");
    console.error("Comprueba tu archivo .env");
    console.error("");
    process.exit(1);
}

const groq = new Groq({
    apiKey: API_KEY
});


/* =========================================================
   ARCHIVO DE MEMORIA
========================================================= */

const MEMORY_FILE = path.join(
    __dirname,
    "stich-memory.json"
);


/* =========================================================
   CREAR MEMORIA SI NO EXISTE
========================================================= */

function crearMemoriaSiNoExiste() {

    if (!fs.existsSync(MEMORY_FILE)) {

        fs.writeFileSync(
            MEMORY_FILE,
            JSON.stringify([], null, 2),
            "utf8"
        );

        console.log(
            "Memoria de Stich creada."
        );
    }
}


/* =========================================================
   LEER MEMORIA
========================================================= */

function leerMemoria() {

    try {

        crearMemoriaSiNoExiste();

        const contenido =
            fs.readFileSync(
                MEMORY_FILE,
                "utf8"
            );

        const memoria =
            JSON.parse(contenido);

        if (!Array.isArray(memoria)) {
            return [];
        }

        return memoria;

    }

    catch (error) {

        console.error(
            "Error leyendo memoria:",
            error
        );

        return [];
    }
}


/* =========================================================
   GUARDAR MEMORIA
========================================================= */

function escribirMemoria(memoria) {

    try {

        fs.writeFileSync(
            MEMORY_FILE,
            JSON.stringify(
                memoria,
                null,
                2
            ),
            "utf8"
        );

        return true;

    }

    catch (error) {

        console.error(
            "Error guardando memoria:",
            error
        );

        return false;
    }
}


/* =========================================================
   AGREGAR DATO
========================================================= */

function guardarDato(texto) {

    const memoria =
        leerMemoria();

    const nuevoDato = {

        id:
            Date.now(),

        texto:
            texto
                .trim()
                .slice(0, 5000),

        fecha:
            new Date()
                .toLocaleString(
                    "es-MX"
                ),

        timestamp:
            new Date()
                .toISOString()
    };

    memoria.push(
        nuevoDato
    );

    /*
       Conservamos los últimos 1000
       registros para evitar que el
       archivo crezca indefinidamente.
    */

    const memoriaLimitada =
        memoria.slice(-1000);

    escribirMemoria(
        memoriaLimitada
    );

    return nuevoDato;
}


/* =========================================================
   BORRAR MEMORIA
========================================================= */

function borrarTodaLaMemoria() {

    escribirMemoria([]);

}


/* =========================================================
   DETECTAR PETICIÓN DE GUARDADO
========================================================= */

function extraerDatoParaGuardar(texto) {

    const original =
        texto.trim();

    const minuscula =
        original.toLowerCase();


    const patrones = [

        "guardar ",
        "guarda ",
        "anota ",
        "anotar ",
        "registra ",
        "registrar ",
        "memoriza ",
        "memorizar "

    ];


    for (
        const patron of patrones
    ) {

        if (
            minuscula.startsWith(
                patron
            )
        ) {

            const dato =
                original
                    .slice(
                        patron.length
                    )
                    .trim();

            if (dato.length > 0) {

                return dato;
            }
        }
    }


    return null;
}


/* =========================================================
   LIMPIAR MENSAJES
========================================================= */

function limpiarMensajes(messages) {

    if (!Array.isArray(messages)) {
        return [];
    }

    return messages
        .filter((message) => {

            return (

                message &&

                typeof message ===
                    "object" &&

                (
                    message.role ===
                        "user" ||

                    message.role ===
                        "assistant"
                ) &&

                typeof message.content ===
                    "string" &&

                message.content
                    .trim()
                    .length > 0

            );

        })

        .slice(-30)

        .map((message) => {

            return {

                role:
                    message.role,

                content:
                    message.content
                        .trim()
                        .slice(0, 12000)

            };

        });
}


/* =========================================================
   CREAR CONTEXTO DE MEMORIA
========================================================= */

function crearContextoMemoria() {

    const memoria =
        leerMemoria();


    if (
        memoria.length === 0
    ) {

        return "No hay datos guardados todavía.";
    }


    return memoria
        .slice(-300)
        .map(
            (dato, index) => {

                return (

                    `${index + 1}. ` +

                    `Fecha de registro: ` +

                    `${dato.fecha} | ` +

                    `Dato: ${dato.texto}`

                );

            }
        )
        .join("\n");
}


/* =========================================================
   MIDDLEWARE
========================================================= */

app.use(
    cors()
);

app.use(
    express.json({
        limit: "2mb"
    })
);

app.use(
    express.static(__dirname)
);


/* =========================================================
   ESTADO DEL SERVIDOR
========================================================= */

app.get(
    "/api/health",
    (req, res) => {

        res.json({

            ok: true,

            servicio:
                "Stich",

            groq:
                Boolean(API_KEY),

            memoria:
                true,

            registros:
                leerMemoria().length,

            timestamp:
                new Date()
                    .toISOString()

        });

    }
);


/* =========================================================
   OBTENER MEMORIA
========================================================= */

app.get(
    "/api/memory",
    (req, res) => {

        const memoria =
            leerMemoria();

        res.json({
            ok: true,
            memory: memoria
        });

    }
);


/* =========================================================
   GUARDAR DATO MANUALMENTE
========================================================= */

app.post(
    "/api/memory",
    (req, res) => {

        try {

            const {
                text
            } = req.body;


            if (
                typeof text !==
                "string" ||

                !text.trim()
            ) {

                return res.status(400)
                    .json({

                        error:
                            "No se recibió ningún dato."

                    });

            }


            const dato =
                guardarDato(
                    text
                );


            res.json({

                ok: true,

                memory:
                    dato

            });

        }

        catch (error) {

            console.error(
                error
            );

            res.status(500)
                .json({

                    error:
                        "No se pudo guardar el dato."

                });

        }

    }
);


/* =========================================================
   BORRAR MEMORIA
========================================================= */

app.delete(
    "/api/memory",
    (req, res) => {

        try {

            borrarTodaLaMemoria();

            res.json({

                ok: true,

                message:
                    "Memoria borrada."

            });

        }

        catch (error) {

            console.error(
                error
            );

            res.status(500)
                .json({

                    error:
                        "No se pudo borrar la memoria."

                });

        }

    }
);


/* =========================================================
   CHAT
========================================================= */

app.post(
    "/api/chat",
    async (req, res) => {

        try {

            const {
                messages
            } = req.body;


            const mensajesLimpios =
                limpiarMensajes(
                    messages
                );


            if (
                mensajesLimpios.length ===
                0
            ) {

                return res.status(400)
                    .json({

                        error:
                            "No se recibió ningún mensaje válido."

                    });

            }


            /*
               Miramos el último mensaje
               del usuario.
            */

            const ultimoMensaje =
                [...mensajesLimpios]
                    .reverse()
                    .find(
                        message =>
                            message.role ===
                            "user"
                    );


            let datoGuardado =
                null;


            /*
               Si el usuario dice
               "guarda", "anota", etc.,
               lo guardamos automáticamente.
            */

            if (ultimoMensaje) {

                const dato =
                    extraerDatoParaGuardar(
                        ultimoMensaje.content
                    );


                if (dato) {

                    datoGuardado =
                        guardarDato(
                            dato
                        );

                }

            }


            /*
               Obtenemos la memoria ACTUAL
               directamente del servidor.
            */

            const contextoMemoria =
                crearContextoMemoria();


            /* =================================================
               PERSONALIDAD DE STICH
            ================================================= */

            const systemMessage = {

                role:
                    "system",

                content: `

Eres Stich, un asistente inteligente general.

PERSONALIDAD:

Eres amable, natural, inteligente,
paciente y clara.

Tu objetivo es ayudar al usuario
de forma precisa y útil.

ÁREAS EN LAS QUE ERES ESPECIALMENTE BUENA:

- Matemáticas
- Aritmética
- Álgebra
- Geometría
- Trigonometría
- Cálculo diferencial
- Cálculo integral
- Estadística
- Probabilidad
- Física
- Física cuántica a nivel educativo
- Análisis de datos
- Lógica
- Finanzas
- Administración
- Conversiones
- Problemas escolares
- Problemas científicos
- Preguntas generales

MATEMÁTICAS:

Cuando resuelvas un problema:

1. Identifica qué se pregunta.
2. Explica el procedimiento.
3. Haz las operaciones cuidadosamente.
4. Da el resultado final.
5. Comprueba el resultado cuando sea posible.

No inventes resultados.

MEMORIA:

A continuación tienes la memoria
permanente de Stich.

========================================
MEMORIA
========================================

${contextoMemoria}

========================================
FIN DE MEMORIA
========================================

REGLAS DE MEMORIA:

Si el usuario pregunta por información
que aparece en la memoria, úsala.

Si pregunta por un dato que NO aparece
en la memoria, no lo inventes.

Di claramente que no encuentras
ese dato guardado.

Cuando el usuario diga:

"guarda..."
"guardar..."
"anota..."
"registra..."
"memoriza..."

significa que quiere guardar información.

Si ya se guardó automáticamente el dato
de la última petición, confirma al usuario
que quedó guardado.

PRIMERA RESPUESTA:

En la primera respuesta de una conversación
nueva comienza exactamente con:

"¿Cómo estás, gata? ¿En qué puedo ayudarte?"

No repitas ese saludo después.

IDIOMA:

Responde en español por defecto.

Si el usuario pide otro idioma,
utiliza ese idioma.

IMPORTANTE:

No afirmes que guardaste información
si realmente no fue guardada.

No inventes datos.

`

            };


            /*
               Si acabamos de guardar algo,
               añadimos una instrucción especial.
            */

            let mensajesParaGroq = [
                systemMessage,
                ...mensajesLimpios
            ];


            if (datoGuardado) {

                mensajesParaGroq.push({

                    role:
                        "system",

                    content:

                        `

IMPORTANTE:

El último mensaje del usuario
contenía una instrucción para guardar
información.

El servidor acaba de guardar correctamente:

"${datoGuardado.texto}"

Confirma al usuario que el dato
quedó guardado.

`

                });

            }


            /* =================================================
               GROQ
            ================================================= */

            const completion =
                await groq
                    .chat
                    .completions
                    .create({

                        model:
                            "llama-3.3-70b-versatile",

                        messages:
                            mensajesParaGroq,

                        temperature:
                            0.25,

                        max_tokens:
                            2048

                    });


            const respuesta =
                completion
                    ?.choices?.[0]
                    ?.message?.content;


            if (
                !respuesta ||
                typeof respuesta !==
                    "string"
            ) {

                throw new Error(
                    "Groq no devolvió una respuesta válida."
                );

            }


            res.json({

                reply:
                    respuesta.trim(),

                saved:
                    Boolean(
                        datoGuardado
                    ),

                memoryCount:
                    leerMemoria().length

            });

        }


        catch (error) {

            console.error("");
            console.error(
                "========================================"
            );
            console.error(
                " ERROR EN STICH"
            );
            console.error(
                "========================================"
            );
            console.error(
                error
            );
            console.error("");


            res.status(500)
                .json({

                    error:
                        "Stich tuvo un problema al comunicarse con la IA."

                });

        }

    }
);


/* =========================================================
   RUTAS API NO EXISTENTES
========================================================= */

app.use(
    "/api",
    (req, res) => {

        res.status(404)
            .json({

                error:
                    "La ruta de la API no existe."

            });

    }
);


/* =========================================================
   ERROR GENERAL
========================================================= */

app.use(
    (error, req, res, next) => {

        console.error(
            "Error general:",
            error
        );


        if (
            res.headersSent
        ) {

            return next(
                error
            );

        }


        res.status(500)
            .json({

                error:
                    "Ocurrió un error interno en Stich."

            });

    }
);


/* =========================================================
   INICIAR
========================================================= */

crearMemoriaSiNoExiste();


app.listen(
    PORT,
    () => {

        console.log("");

        console.log(
            "========================================"
        );

        console.log(
            "          STICH ESTA ENCENDIDO"
        );

        console.log(
            "========================================"
        );

        console.log("");

        console.log(
            `Servidor: http://localhost:${PORT}`
        );

        console.log(
            `Estado:   http://localhost:${PORT}/api/health`
        );

        console.log(
            `Memoria:  ${MEMORY_FILE}`
        );

        console.log("");

        console.log(
            "Memoria permanente activada."
        );

        console.log(
            "La API key permanece protegida en .env."
        );

        console.log("");

    }
);