import express from "express";
import * as z from "zod";
import {
  actualizarLibro,
  crearLibro,
  eliminarLibro,
  listarLibros,
  obtenerEstadisticas,
  obtenerLibro,
} from "./database.js";
import { BookFilters, BookId, BookInput } from "./schemas.js";

const PORT = Number(process.env.PORT ?? 8000);

const app = express();
app.use(express.json());

function responderError422(res, error) {
  return res.status(422).json({ detail: z.flattenError(error) });
}

function responderNoEncontrado(res) {
  return res.status(404).json({ detail: "Libro no encontrado" });
}

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Práctica opcional
app.get("/stats", (req, res) => {
  res.json(obtenerEstadisticas());
});

app.get("/books", (req, res) => {
  const filtros = BookFilters.safeParse(req.query);
  if (!filtros.success) {
    return responderError422(res, filtros.error);
  }
  res.json(listarLibros(filtros.data));
});

app.get("/books/:id", (req, res) => {
  const id = BookId.safeParse(req.params.id);
  if (!id.success) {
    return responderError422(res, id.error);
  }

  const libro = obtenerLibro(id.data);
  if (libro === undefined) {
    return responderNoEncontrado(res);
  }
  res.json(libro);
});

app.post("/books", (req, res) => {
  const entrada = BookInput.safeParse(req.body);
  if (!entrada.success) {
    return responderError422(res, entrada.error);
  }
  res.status(201).json(crearLibro(entrada.data));
});

app.put("/books/:id", (req, res) => {
  const id = BookId.safeParse(req.params.id);
  if (!id.success) {
    return responderError422(res, id.error);
  }
  const entrada = BookInput.safeParse(req.body);
  if (!entrada.success) {
    return responderError422(res, entrada.error);
  }

  const actualizado = actualizarLibro(id.data, entrada.data);
  if (actualizado === undefined) {
    return responderNoEncontrado(res);
  }
  res.json(actualizado);
});

app.delete("/books/:id", (req, res) => {
  const id = BookId.safeParse(req.params.id);
  if (!id.success) {
    return responderError422(res, id.error);
  }

  if (!eliminarLibro(id.data)) {
    return responderNoEncontrado(res);
  }
  res.json({ mensaje: "Libro eliminado" });
});

app.use((req, res) => {
  res.status(404).json({ detail: "Ruta no encontrada" });
});

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ detail: "El cuerpo no es JSON válido" });
  }
  console.error(error);
  res.status(500).json({ detail: "Error interno del servidor" });
});

app.listen(PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Books API en http://localhost:${PORT}`);
});
