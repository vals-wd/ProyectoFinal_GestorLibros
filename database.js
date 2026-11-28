import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dbPath = path.join(import.meta.dirname, "books.db");
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    autor TEXT NOT NULL,
    paginas INTEGER NOT NULL,
    estado TEXT NOT NULL,
    calificacion INTEGER
  )
`);

export function crearLibro({ titulo, autor, paginas, estado, calificacion }) {
  const resultado = db
    .prepare(
      "INSERT INTO books (titulo, autor, paginas, estado, calificacion) VALUES (?, ?, ?, ?, ?)",
    )
    .run(titulo, autor, paginas, estado, calificacion ?? null);
  return obtenerLibro(Number(resultado.lastInsertRowid));
}

export function listarLibros({ estado, autor } = {}) {
  const condiciones = [];
  const parametros = [];

  if (autor !== undefined) {
    const escapado = autor.replace(/[\\%_]/g, "\\$&");
    condiciones.push("LOWER(autor) LIKE LOWER(?) ESCAPE '\\'");
    parametros.push(`%${escapado}%`);
  }
  if (estado !== undefined) {
    condiciones.push("estado = ?");
    parametros.push(estado);
  }

  let sql = "SELECT * FROM books";
  if (condiciones.length > 0) {
    sql += ` WHERE ${condiciones.join(" AND ")}`;
  }
  sql += " ORDER BY id";

  return db.prepare(sql).all(...parametros);
}

export function obtenerLibro(id) {
  return db.prepare("SELECT * FROM books WHERE id = ?").get(id);
}

export function eliminarLibro(id) {
  const resultado = db.prepare("DELETE FROM books WHERE id = ?").run(id);
  return resultado.changes > 0;
}

export function actualizarLibro(
  id,
  { titulo, autor, paginas, estado, calificacion },
) {
  const resultado = db
    .prepare(
      "UPDATE books SET titulo = ?, autor = ?, paginas = ?, estado = ?, calificacion = ? WHERE id = ?",
    )
    .run(titulo, autor, paginas, estado, calificacion ?? null, id);
  if (resultado.changes === 0) {
    return undefined;
  }
  return obtenerLibro(id);
}

export function obtenerEstadisticas() {
  const filas = db
    .prepare("SELECT estado, COUNT(*) AS total FROM books GROUP BY estado")
    .all();

  const librosPorEstado = { pendiente: 0, leyendo: 0, leído: 0 };
  for (const fila of filas) {
    librosPorEstado[fila.estado] = fila.total;
  }

  const { paginasLeidas } = db
    .prepare(
      "SELECT COALESCE(SUM(paginas), 0) AS paginasLeidas FROM books WHERE estado = ?",
    )
    .get("leído");

  const { promedio } = db
    .prepare(
      "SELECT AVG(calificacion) AS promedio FROM books WHERE calificacion IS NOT NULL",
    )
    .get();

  return {
    libros_por_estado: librosPorEstado,
    paginas_leidas: paginasLeidas,
    calificacion_promedio: promedio, // null si no hay libros calificados
  };
}
