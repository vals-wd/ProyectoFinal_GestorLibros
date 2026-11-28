Lista de lectura

API REST que guarda una lista de lectura en SQLite y un cliente de consola para administrarla (agregar, listar, consultar, actualizar y eliminar libros, más un resumen de lectura).

Tecnologías: Node.js, Express, Zod, SQLite (node:sqlite), fetch y readline.

Requisitos
Node.js 24 o superior (el proyecto usa node:sqlite e import.meta.main).
VS Code con la extensión REST Client, para ejecutar pruebas.http.
Instalación y ejecución

Desde la carpeta del proyecto:

bash
npm install

Inicia el servidor (en http://localhost:8000):

bash
npm run dev

En otra terminal, desde la misma carpeta, inicia el cliente de consola:

bash
npm run client
Script	Comando	Uso
dev	node --watch server.js	Servidor con recarga automática
start	node server.js	Servidor normal
client	node client.js	Cliente de consola

Los libros se guardan en books.db, junto a server.js. El archivo se crea solo al iniciar la API y está excluido en .gitignore.

Estructura
Archivo	Responsabilidad
server.js	Rutas de Express y manejo de errores. No contiene SQL.
schemas.js	Validación con Zod (libro, filtros e ID).
database.js	Acceso a SQLite con consultas parametrizadas. No conoce req ni res.
client.js	Cliente de consola con menú.
pruebas.http	Peticiones de prueba para REST Client.
Endpoints
Método y ruta	Respuesta exitosa
GET /health	200 {"status": "ok"}
POST /books	201 con el libro guardado
GET /books	200 con un array; acepta ?estado= y ?autor=
GET /books/:id	200 con el libro
PUT /books/:id	200 con el libro actualizado
DELETE /books/:id	200 {"mensaje": "Libro eliminado"}
GET /stats	200 con el resumen de lectura (práctica opcional)

Errores: 400 (JSON inválido), 422 (entrada inválida, regla de calificación o ID no numérico), 404 (libro o ruta inexistente) y 500 (error inesperado, con mensaje genérico). Todos responden con JSON y la clave detail.

Cliente de consola

El menú ofrece: agregar, listar (con filtros opcionales por estado y autor), ver, actualizar y eliminar un libro, resumen de lectura y salir. El menú se repite después de cada operación o error. Todas las peticiones tienen un tiempo de espera de 10 segundos, y ante un error de la API o de conexión el cliente muestra un mensaje y vuelve al menú.

Práctica opcional: resumen de lectura

GET /stats y la opción 6 del menú muestran cuántos libros hay en cada estado, las páginas leídas (solo libros leído) y la calificación promedio de los libros calificados. Todo se calcula en SQL con COUNT, SUM, AVG y GROUP BY (en database.js), no en JavaScript.

Decisiones de diseño
1. Dónde vive la regla de calificación

La puse en el esquema de Zod (BookInput, con .refine). Así la regla vive en un solo lugar y se aplica igual en POST y en PUT, sin repetirla en cada ruta, y las rutas se quedan solo con el flujo HTTP. La ventaja de ponerla en la ruta sería poder devolver un mensaje o código muy específico por caso, pero a cambio habría que duplicar la lógica.

2. Filtro por autor

Uso coincidencia parcial y sin distinguir mayúsculas: LOWER(autor) LIKE LOWER(?) ESCAPE '\', con el valor %texto% pasado como parámetro, así que nunca concateno datos del usuario en el SQL. Antes de armar el valor escapo \, % y _, para que el usuario los busque como texto normal y no como comodines. Elegí coincidencia parcial porque es más cómodo buscar "García" que escribir el nombre completo. Limitación: LOWER de SQLite solo normaliza letras ASCII, por lo que "Márquez" y "MÁRQUEZ" no coinciden.

3. Actualizar desde el cliente

El cliente vuelve a pedir todos los campos. Como PUT reemplaza todo el libro, esta opción necesita una sola petición (PUT /books/:id) y el código del cliente queda más simple. La alternativa, mostrar los valores actuales y conservar los que se dejen vacíos, necesitaría dos peticiones (GET y luego PUT) y más lógica en el cliente.

4. Libros duplicados

Permito dos libros con el mismo título y autor. Una persona puede tener dos ediciones o dos ejemplares del mismo libro, y bloquear el duplicado obligaría a decidir cómo comparar mayúsculas, espacios y acentos, con riesgo de rechazar libros legítimos. En pruebas.http hay una petición que crea el mismo libro dos veces y espera 201 en ambas.

Pruebas

Abre pruebas.http en VS Code y ejecuta las peticiones con REST Client, con la API encendida y la base vacía. Cada petición tiene un comentario con el código HTTP esperado.
