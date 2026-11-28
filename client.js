import { stdin as input, stdout as output } from "node:process";
import * as readline from "node:readline/promises";

const BASE_URL = "http://localhost:8000";

class HttpError extends Error {
    constructor(status, cuerpo) {
        super(`La API respondió con el código ${status}`);
        this.name = "HttpError";
        this.status = status;
        this.cuerpo = cuerpo;
    }
}

async function pedirJson(ruta, opciones = {}) {
    const response = await fetch(`${BASE_URL}${ruta}`, {
        ...opciones,
        signal: AbortSignal.timeout(10_000),
    });
    const datos = await response.json();
    if (!response.ok) {
        throw new HttpError(response.status, datos);
    }
    return datos;
}

function enviarJson(ruta, metodo, datos) {
    return pedirJson(ruta, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
    });
}

function leerNumero(texto) {
    const limpio = texto.trim();
    return limpio === "" ? null : Number(limpio);
}

// Acepta "leido" o "leído" y siempre devuelve la forma que usa la API.
function normalizarEstado(texto) {
    const e = texto.trim().toLowerCase();
    return e === "leido" ? "leído" : e;
}

async function pedirId(rl, mensaje) {
    const id = leerNumero(await rl.question(mensaje));
    if (!Number.isInteger(id)) {
        console.log("El ID debe ser un número entero.");
        return null;
    }
    return id;
}

function mostrarLibro(libro) {
    console.log(`ID: ${libro.id}`);
    console.log(`Título: ${libro.titulo}`);
    console.log(`Autor: ${libro.autor}`);
    console.log(`Páginas: ${libro.paginas}`);
    console.log(`Estado: ${libro.estado}`);
    console.log(`Calificación: ${libro.calificacion ?? "Sin calificar"}`);
}

function describirErrorHttp(error) {
    const { status, cuerpo } = error;
    if (status === 404) {
        return "No existe un libro con ese ID.";
    }
    if (status === 400) {
        return "La petición no tiene un JSON válido.";
    }
    if (status === 422) {
        const detalle = cuerpo?.detail;
        if (detalle && typeof detalle === "object") {
            const mensajes = [
                ...(detalle.formErrors ?? []),
                ...Object.entries(detalle.fieldErrors ?? {}).flatMap(
                    ([campo, errores]) => errores.map((e) => `${campo}: ${e}`),
                ),
            ];
            if (mensajes.length > 0) {
                return `Datos no válidos:\n- ${mensajes.join("\n- ")}`;
            }
        }
        return "Datos no válidos.";
    }
    return `La API tuvo un problema (código ${status}). Intenta de nuevo más tarde.`;
}

function mostrarError(error) {
    if (error instanceof HttpError) {
        console.log(describirErrorHttp(error));
    } else if (error.name === "TimeoutError") {
        console.log("La API tardó demasiado en responder.");
    } else if (error instanceof SyntaxError) {
        console.log("La API no devolvió un JSON válido.");
    } else if (error instanceof TypeError) {
        console.log("No fue posible conectar con la API. ¿Está encendida?");
    } else {
        console.log("Ocurrió un error inesperado:", error.message);
    }
}

async function pedirDatos(rl) {
    const titulo = (await rl.question("Título: ")).trim();
    const autor = (await rl.question("Autor: ")).trim();
    const paginas = leerNumero(await rl.question("Páginas: "));
    const estado = normalizarEstado(
        await rl.question("Estado (pendiente, leyendo, leído): "),
    );

    const estadosValidos = ["pendiente", "leyendo", "leído"];
    if (!estadosValidos.includes(estado)) {
        console.log("Estado no válido. Usa: pendiente, leyendo o leído.");
        return null;
    }

    let calificacion = null;
    if (estado === "leído") {
        calificacion = leerNumero(
            await rl.question("Calificación 1-5 (Enter para omitir): "),
        );
    }

    if (!Number.isInteger(paginas)) {
        console.log("Las páginas deben ser un número entero.");
        return null;
    }
    if (calificacion !== null && !Number.isInteger(calificacion)) {
        console.log("La calificación debe ser un número entero.");
        return null;
    }
    return { titulo, autor, paginas, estado, calificacion };
}

async function pedirLibros(params = new URLSearchParams()) {
    const query = params.toString();
    const ruta = query ? `/books?${query}` : "/books";
    const libros = await pedirJson(ruta);
    return Array.isArray(libros) ? libros : [];
}

async function agregarLibro(rl) {
    const libro = await pedirDatos(rl);
    if (!libro) return;
    const creado = await enviarJson("/books", "POST", libro);
    console.log("\n¡Libro guardado con éxito!");
    mostrarLibro(creado);
}

async function listarLibros(rl) {
    const estado = normalizarEstado(
        await rl.question("Filtrar por estado (Enter para omitir): "),
    );
    const autor = (
        await rl.question("Filtrar por autor (Enter para omitir): ")
    ).trim();

    const params = new URLSearchParams();
    if (estado !== "") params.set("estado", estado);
    if (autor !== "") params.set("autor", autor);

    const libros = await pedirLibros(params);
    if (libros.length === 0) {
        console.log("\nNo se encontraron libros con esos criterios.");
        return;
    }

    console.log("\nLibros:");
    for (const libro of libros) {
        console.log(
            `[${libro.id}] ${libro.titulo} — ${libro.autor} (${libro.estado})`,
        );
    }
}

async function verLibro(rl) {
    const id = await pedirId(rl, "ID del libro: ");
    if (id === null) return;
    const libro = await pedirJson(`/books/${id}`);
    console.log("\nDetalle del libro:");
    mostrarLibro(libro);
}

async function actualizarLibro(rl) {
    const id = await pedirId(rl, "ID del libro a actualizar: ");
    if (id === null) return;
    const libro = await pedirDatos(rl);
    if (!libro) return;
    const actualizado = await enviarJson(`/books/${id}`, "PUT", libro);
    console.log("\nLibro actualizado:");
    mostrarLibro(actualizado);
}

async function eliminarLibro(rl) {
    const id = await pedirId(rl, "ID del libro a eliminar: ");
    if (id === null) return;
    const respuesta = await pedirJson(`/books/${id}`, { method: "DELETE" });
    console.log(`\n${respuesta.mensaje}.`);
}

// Práctica opcional: los números los calcula la API con SQL.
async function mostrarResumen() {
    const stats = await pedirJson("/stats");
    console.log("\nResumen de lectura:");
    console.log("Libros por estado:");
    for (const [estado, total] of Object.entries(stats.libros_por_estado)) {
        console.log(`  ${estado}: ${total}`);
    }
    console.log(`Páginas leídas: ${stats.paginas_leidas}`);
    if (stats.calificacion_promedio === null) {
        console.log("Calificación promedio: aún no hay libros calificados.");
    } else {
        console.log(
            `Calificación promedio: ${stats.calificacion_promedio.toFixed(2)}`,
        );
    }
}

async function main() {
    const rl = readline.createInterface({ input, output });
    try {
        while (true) {
            console.log(
                "\n1. Agregar libro\n2. Listar libros\n3. Ver libro\n4. Actualizar libro\n5. Eliminar libro\n6. Resumen de lectura\n7. Salir",
            );
            const opcion = (await rl.question("Elige una opción: ")).trim();

            if (opcion === "7") {
                console.log("Saliendo...");
                break;
            }

            try {
                switch (opcion) {
                    case "1":
                        await agregarLibro(rl);
                        break;
                    case "2":
                        await listarLibros(rl);
                        break;
                    case "3":
                        await verLibro(rl);
                        break;
                    case "4":
                        await actualizarLibro(rl);
                        break;
                    case "5":
                        await eliminarLibro(rl);
                        break;
                    case "6":
                        await mostrarResumen();
                        break;
                    default:
                        console.log("Opción no válida.");
                }
            } catch (error) {
                mostrarError(error);
            }
        }
    } finally {
        rl.close();
    }
}

if (import.meta.main) {
    await main();
}
