---
title: "Reto 6: API REST y Swagger"
description: "UD7 — API REST completa y documentada para Productos, Proveedores, Clientes, Compras y Ventas sobre servicios ya existentes."
---

> **Prerrequisitos:** [Reto 4 — Maestros MVC](/sge/retos/reto4), [Reto 5 — Compras y Ventas MVC](/sge/retos/reto5) y los servicios de Productos, Clientes, Proveedores, Pedidos y Órdenes de Compra probados.  
> **Conceptos teóricos:** REST, verbos y códigos HTTP, `ResponseEntity`, errores JSON, SpringDoc/OpenAPI. Consulta [UD7 — API, identidad y seguridad](/sge/spring/ud7).

## Objetivo

Añadir una segunda interfaz al ERP Balmis: una **API REST completa** para clientes, productos, proveedores, ventas y compras. La API no sustituye a las vistas Thymeleaf ni duplica sus reglas; MVC y REST comparten servicios, DTO y excepciones de dominio.

```text
Controlador MVC  ─┐
                  ├── Service ── Repository ── Base de datos
RestController   ─┘
Swagger/OpenAPI  ─── documenta la segunda interfaz
```

## Punto de partida

Parte de `erpbalmis_5` y guarda el resultado como `erpbalmis_6`.

En la versión base ya deben funcionar:

- CRUD MVC de Clientes, Productos y Proveedores.
- Pedidos de venta con `BORRADOR → CONFIRMADO`.
- Órdenes de compra con `PENDIENTE → RECIBIDA`.
- Servicios que modifican stock de forma transaccional.
- DTO de entrada con Bean Validation y DTO de salida sin relaciones JPA.

**Este reto todavía no añade Usuarios ni Spring Security.** Por ello, no se incorporan dependencias, filtros JWT, `sec:authorize`, login ni roles en Compras o Ventas. La API se prueba sin autenticación.

## Recursos y contrato HTTP

| Recurso | GET | POST | PUT/PATCH | DELETE |
|---|---|---|---|---|
| `/api/clientes` | lista | crear 201 | actualizar / cambiar tipo | eliminar 204 |
| `/api/productos` | lista o detalle | crear 201 | actualizar | eliminar 204 |
| `/api/proveedores` | lista o detalle | crear 201 | actualizar | eliminar 204 |
| `/api/pedidos` | lista o detalle | crear 201 | confirmar / cancelar | — |
| `/api/ordenes-compra` | lista o detalle | crear 201 | recibir / cancelar | — |

Los métodos de escritura comercial se traducen a operaciones HTTP explícitas:

| Flujo | Endpoint | Éxito | Conflicto |
|---|---|---:|---:|
| Confirmar venta | `PATCH /api/pedidos/{id}/confirmar` | 200 | 409 por estado, 422 por stock |
| Cancelar venta | `PATCH /api/pedidos/{id}/cancelar` | 200 | 409 |
| Recibir compra | `PATCH /api/ordenes-compra/{id}/recibir` | 200 | 409 |
| Cancelar compra | `PATCH /api/ordenes-compra/{id}/cancelar` | 200 | 409 |

---

## Paso 1 — Dependencia SpringDoc

Añade SpringDoc en `pom.xml`:

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>2.8.8</version>
</dependency>
```

Comprueba al arrancar:

- `http://localhost:9000/swagger-ui.html`
- `http://localhost:9000/v3/api-docs`

No fuerces una versión incompatible con la línea de Spring Boot del proyecto: si el BOM del proyecto ya gestiona SpringDoc, elimina el `<version>`.

## Paso 2 — Una arquitectura, dos interfaces

Los controladores REST solo traducen HTTP. Nunca deben contener consultas JPA, cálculos de stock o reglas de estado.

```java
@Tag(name = "Productos", description = "Catálogo y stock de productos")
@RestController
@RequestMapping("/api/productos")
public class ProductoRestController {

    private final ProductoService productoService;

    public ProductoRestController(ProductoService productoService) {
        this.productoService = productoService;
    }
}
```

Cada método recibe DTO, delega y produce una respuesta:

```java
@Operation(summary = "Crear un producto")
@ApiResponse(responseCode = "201", description = "Producto creado")
@ApiResponse(responseCode = "400", description = "Datos inválidos")
@ApiResponse(responseCode = "409", description = "La referencia ya existe")
@PostMapping
public ResponseEntity<ProductoDTO> crear(
        @Valid @RequestBody ProductoRequestDTO request) {
    ProductoDTO creado = productoService.crear(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(creado);
}
```

Reutiliza `ProductoRequestDTO`, `ClienteRequestDTO`, `ProveedorRequestDTO`, `PedidoRequestDTO` y `OrdenCompraRequestDTO`. No crees `XxxRestDTO` equivalentes.

### Por qué devolver DTO

No devuelvas entidades JPA. Los DTO:

- evitan ciclos de Jackson entre `Pedido` y sus líneas;
- impiden que LazyInitializationException llegue al cliente;
- no exponen campos internos o relaciones que no forman parte del contrato;
- mantienen estable el JSON si cambia el modelo de persistencia.

## Paso 3 — Errores HTTP coherentes

Usa la misma tabla en todos los controladores:

| Situación | Código |
|---|---:|
| Operación correcta con cuerpo | 200 |
| Recurso creado | 201 |
| Borrado correcto | 204 |
| Bean Validation o JSON mal formado | 400 |
| Identificador inexistente | 404 |
| Email/referencia duplicada o transición de estado ilegal | 409 |
| Stock insuficiente | 422 |

El status `422 Unprocessable Entity` indica que la petición está bien formada, pero no puede ejecutarse con el estado actual del negocio.

### Excepciones de dominio

Las reglas siguen en el servicio:

```java
public class RecursoNoEncontradoException extends RuntimeException {
    public RecursoNoEncontradoException(String recurso, Long id) {
        super(recurso + " con id " + id + " no encontrado");
    }
}

public class ConflictoNegocioException extends RuntimeException {
    public ConflictoNegocioException(String mensaje) {
        super(mensaje);
    }
}

public class StockInsuficienteException extends RuntimeException {
    public StockInsuficienteException(String referencia, int solicitado, int disponible) {
        super("Stock insuficiente para " + referencia
                + ": solicitado " + solicitado + ", disponible " + disponible);
    }
}
```

Si ya existen excepciones específicas como `EmailDuplicadoException`, `PedidoNoConfirmableException` o `OrdenNoRecibibleException`, reutilízalas; no dupliques la familia.

### `GlobalExceptionHandler`

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(RecursoNoEncontradoException.class)
    public ResponseEntity<ApiError> noEncontrado(
            RecursoNoEncontradoException ex, HttpServletRequest request) {
        return respuesta(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler({
            ConflictoNegocioException.class,
            EmailDuplicadoException.class,
            TransicionEstadoException.class
    })
    public ResponseEntity<ApiError> conflicto(
            RuntimeException ex, HttpServletRequest request) {
        return respuesta(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler(StockInsuficienteException.class)
    public ResponseEntity<ApiError> stockInsuficiente(
            StockInsuficienteException ex, HttpServletRequest request) {
        return respuesta(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiValidationError> validacion(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> campos = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> campos.put(error.getField(), error.getDefaultMessage()));
        return ResponseEntity.badRequest().body(new ApiValidationError(
                Instant.now(), 400, "VALIDATION_ERROR",
                "Datos de entrada inválidos", request.getRequestURI(), campos));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> jsonIncorrecto(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        return respuesta(HttpStatus.BAD_REQUEST,
                "El cuerpo JSON está vacío, tiene un formato incorrecto o un valor no válido",
                request);
    }

    private ResponseEntity<ApiError> respuesta(
            HttpStatus status, String mensaje, HttpServletRequest request) {
        return ResponseEntity.status(status).body(new ApiError(
                Instant.now(), status.value(), status.name(),
                mensaje, request.getRequestURI()));
    }
}
```

Los records de error hacen que la respuesta sea homogénea:

```java
public record ApiError(
    Instant timestamp, int status, String error, String mensaje, String path) {}

public record ApiValidationError(
    Instant timestamp, int status, String error, String mensaje, String path,
    Map<String, String> campos) {}
```

Ejemplo `400`:

```json
{
  "timestamp": "2027-02-01T10:00:00Z",
  "status": 400,
  "error": "VALIDATION_ERROR",
  "mensaje": "Datos de entrada inválidos",
  "path": "/api/clientes",
  "campos": {
    "nombre": "no debe estar vacío",
    "email": "debe ser una dirección de correo válida"
  }
}
```

El manejador REST no sustituye a `BindingResult` en MVC: los formularios siguen mostrando sus errores en HTML.

---

## Paso 4 — Productos, Clientes y Proveedores

### Productos

```java
@GetMapping
public List<ProductoDTO> listar() {
    return productoService.listarTodos();
}

@GetMapping("/{id}")
public ProductoDTO buscar(@PathVariable Long id) {
    return productoService.buscarPorId(id);
}

@PutMapping("/{id}")
public ProductoDTO actualizar(
        @PathVariable Long id,
        @Valid @RequestBody ProductoRequestDTO request) {
    return productoService.actualizar(id, request);
}

@DeleteMapping("/{id}")
public ResponseEntity<Void> eliminar(@PathVariable Long id) {
    productoService.eliminar(id);
    return ResponseEntity.noContent().build();
}
```

`POST /api/productos` se implementa como en el Paso 2. Si se usa un filtro opcional (`?activo=true` o `?referencia=`), debe resolverlo el servicio y aparecer en `@Operation`.

### Clientes

```java
@Tag(name = "Clientes")
@RestController
@RequestMapping("/api/clientes")
public class ClienteRestController {

    private final ClienteService clienteService;

    @GetMapping
    public List<ClienteDTO> listar(
            @RequestParam(required = false) TipoCliente tipo) {
        return tipo == null
                ? clienteService.listarTodos()
                : clienteService.listarPorTipo(tipo);
    }

    @GetMapping("/{id}")
    public ClienteDTO buscar(@PathVariable Long id) {
        return clienteService.buscarPorId(id);
    }

    @PostMapping
    public ResponseEntity<ClienteDTO> crear(
            @Valid @RequestBody ClienteRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clienteService.crear(request));
    }

    @PutMapping("/{id}")
    public ClienteDTO actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ClienteRequestDTO request) {
        return clienteService.actualizar(id, request);
    }

    @PatchMapping("/{id}/tipo")
    public ClienteDTO cambiarTipo(
            @PathVariable Long id, @Valid @RequestBody TipoClienteRequestDTO request) {
        return clienteService.cambiarTipo(id, request.tipoCliente());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        clienteService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
```

```java
public record TipoClienteRequestDTO(@NotNull TipoCliente tipoCliente) {}
```

El record evita convertir manualmente cadenas y delega en Jackson un `400` si el enum no existe.

### Proveedores

```java
@Tag(name = "Proveedores")
@RestController
@RequestMapping("/api/proveedores")
public class ProveedorRestController {

    private final ProveedorService proveedorService;

    @GetMapping
    public List<ProveedorDTO> listar() {
        return proveedorService.listarTodos();
    }

    @GetMapping("/{id}")
    public ProveedorDTO buscar(@PathVariable Long id) {
        return proveedorService.buscarPorId(id);
    }

    @PostMapping
    public ResponseEntity<ProveedorDTO> crear(
            @Valid @RequestBody ProveedorRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(proveedorService.crear(request));
    }

    @PutMapping("/{id}")
    public ProveedorDTO actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ProveedorRequestDTO request) {
        return proveedorService.actualizar(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        proveedorService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
```

Documenta en cada POST los códigos 201, 400 y 409; en cada `{id}`, 404; y 204 en el DELETE.

---

## Paso 5 — Ventas: Pedidos

La API publica el mismo workflow de venta que MVC:

```java
@Tag(name = "Pedidos", description = "Ventas y actualización de stock")
@RestController
@RequestMapping("/api/pedidos")
public class PedidoRestController {

    private final PedidoService pedidoService;

    @GetMapping
    public List<PedidoDTO> listar() {
        return pedidoService.listarTodos();
    }

    @GetMapping("/{id}")
    public PedidoDTO buscar(@PathVariable Long id) {
        return pedidoService.buscarPorId(id);
    }

    @PostMapping
    public ResponseEntity<PedidoDTO> crear(
            @Valid @RequestBody PedidoRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pedidoService.crear(request));
    }

    @Operation(summary = "Confirmar el pedido y descontar stock")
    @ApiResponse(responseCode = "200", description = "Pedido confirmado")
    @ApiResponse(responseCode = "409", description = "El estado no permite confirmar")
    @ApiResponse(responseCode = "422", description = "Stock insuficiente")
    @PatchMapping("/{id}/confirmar")
    public PedidoDTO confirmar(@PathVariable Long id) {
        return pedidoService.confirmarPedido(id);
    }

    @PatchMapping("/{id}/cancelar")
    public PedidoDTO cancelar(@PathVariable Long id) {
        return pedidoService.cancelarPedido(id);
    }
}
```

El servicio debe comprobar **todo** antes de modificar stock. Una orden con dos líneas no puede descontar la primera y fallar en la segunda por falta de stock: usa `@Transactional`, valida previamente todas las existencias y deja que una excepción provoque rollback.

```json
{
  "clienteId": 1,
  "notas": "Entrega agrupada",
  "lineas": [
    { "productoId": 2, "cantidad": 3 },
    { "productoId": 5, "cantidad": 1 }
  ]
}
```

## Paso 6 — Compras: Órdenes de compra

```java
@Tag(name = "Órdenes de compra")
@RestController
@RequestMapping("/api/ordenes-compra")
public class OrdenCompraRestController {

    private final OrdenCompraService ordenCompraService;

    @GetMapping
    public List<OrdenCompraDTO> listar() {
        return ordenCompraService.listarTodas();
    }

    @GetMapping("/{id}")
    public OrdenCompraDTO buscar(@PathVariable Long id) {
        return ordenCompraService.buscarPorId(id);
    }

    @PostMapping
    public ResponseEntity<OrdenCompraDTO> crear(
            @Valid @RequestBody OrdenCompraRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ordenCompraService.crear(request));
    }

    @Operation(summary = "Recibir la orden e incrementar el stock")
    @ApiResponse(responseCode = "200", description = "Orden recibida")
    @ApiResponse(responseCode = "409", description = "Orden ya recibida o cancelada")
    @PatchMapping("/{id}/recibir")
    public OrdenCompraDTO recibir(@PathVariable Long id) {
        return ordenCompraService.recibirOrden(id);
    }

    @PatchMapping("/{id}/cancelar")
    public OrdenCompraDTO cancelar(@PathVariable Long id) {
        return ordenCompraService.cancelarOrden(id);
    }
}
```

```java
public record OrdenCompraRequestDTO(
        @NotNull Long proveedorId,
        @NotEmpty List<LineaOrdenCompraRequestDTO> lineas,
        @Size(max = 500) String notas) {

    public record LineaOrdenCompraRequestDTO(
            @NotNull Long productoId,
            @NotNull @Min(1) Integer cantidad,
            @NotNull @DecimalMin("0.01") BigDecimal precioUnitario) {}
}
```

El servicio, no el controlador, genera el número de orden, calcula subtotales, cambia estado y aumenta stock.

---

## Paso 7 — Swagger como contrato legible

Agrupa los endpoints con `@Tag` y documenta cada operación:

```java
@Operation(
    summary = "Actualizar un producto",
    description = "Sustituye los campos editables manteniendo el identificador"
)
@ApiResponse(responseCode = "200", description = "Producto actualizado")
@ApiResponse(responseCode = "400", description = "Datos inválidos")
@ApiResponse(responseCode = "404", description = "Producto inexistente")
@ApiResponse(responseCode = "409", description = "Referencia duplicada")
```

Describe el DTO cuando mejora la comprensión:

```java
@Schema(description = "Datos necesarios para crear o actualizar un producto")
public class ProductoRequestDTO {

    @Schema(description = "Referencia comercial única", example = "PRD-0007")
    @NotBlank
    private String referencia;
}
```

Una prueba manual en Swagger es parte del reto: abre **Try it out**, ejecuta un GET, observa código y cabeceras, y prueba después un error 400 o 404. Swagger no sustituye a las pruebas de stock y rollback.

## Paso 8 — Verificación completa

Ejecuta para cada CRUD:

1. `GET /api/{recurso}` devuelve `200` y un array JSON.
2. `POST /api/{recurso}` crea y devuelve `201`.
3. `GET /api/{recurso}/{id}` devuelve el DTO.
4. `GET /api/{recurso}/999999` devuelve `404` con `ApiError`.
5. Un campo obligatorio vacío devuelve `400` y `campos`.
6. `PUT` actualiza y conserva el ID.
7. Un dato único duplicado devuelve `409`.
8. `DELETE` devuelve `204` sin cuerpo.

Para compras y ventas:

1. Anota el stock de dos productos.
2. Crea un pedido y confírmalo.
3. Comprueba que el stock disminuye.
4. Vuelve a confirmar: debe ser `409` y no debe variar stock.
5. Crea una orden de compra y recíbela.
6. Comprueba que el stock aumenta exactamente en las cantidades recibidas.
7. Reintenta recibir: debe ser `409`.
8. Prueba una venta con stock insuficiente: debe ser `422` y no debe haber cambios parciales.

## Estructura de resultado

```text
erpbalmis_6/
  src/main/java/com/iesdoctorbalmis/spring/
    controller/rest/
      ClienteRestController.java
      ProductoRestController.java
      ProveedorRestController.java
      PedidoRestController.java
      OrdenCompraRestController.java
    dto/
      (DTO de entrada y salida reutilizados)
    exception/
      GlobalExceptionHandler.java
      ApiError.java
      ApiValidationError.java
    service/
      (servicios de negocio existentes)
  src/main/resources/
    application.properties
  pom.xml
```

## Odoo como referencia funcional

| Odoo | ERP Balmis |
|---|---|
| Modelos y reglas centralizadas | `Service` compartido por MVC y REST |
| Formularios y API sobre los mismos datos | Thymeleaf y `@RestController` |
| Validaciones de modelo | Bean Validation + excepciones de dominio |
| Entradas/salidas de inventario | Confirmación de ventas y recepción de compras |

Es una comparación conceptual simplificada: no se pretende reproducir todas las capacidades, RPC o políticas de Odoo.

## Entregable

- Cinco controladores REST completos sobre servicios existentes.
- Códigos HTTP y respuestas de error homogéneas.
- Swagger UI con tags, operaciones y respuestas.
- Validación y operaciones comerciales verificadas, incluidas las pruebas `409` y `422`.
- Ninguna dependencia de seguridad ni lógica de negocio duplicada.

> **Siguiente:** [Reto 7 — Empleados y Usuarios](/sge/retos/reto7)
