import * as z from "zod";

z.config(z.locales.es());

const ESTADOS = ["pendiente", "leyendo", "leído"];

export const BookInput = z
  .strictObject({
    titulo: z.string().trim().min(1).max(200),
    autor: z.string().trim().min(1).max(100),
    paginas: z.int().min(1).max(10000),
    estado: z.enum(ESTADOS),
    calificacion: z.int().min(1).max(5).nullable().default(null),
  })
  .refine((data) => data.calificacion === null || data.estado === "leído", {
    message: "Solo se puede asignar calificación si el estado es leído",
    path: ["calificacion"],
  });

export const BookFilters = z.object({
  estado: z.enum(ESTADOS).optional(),
  autor: z.string().trim().min(1).optional(),
});

export const BookId = z.coerce.number().int();