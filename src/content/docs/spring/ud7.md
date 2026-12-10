---
title: "UD7: API REST, identidad y seguridad"
description: "REST, errores HTTP y Swagger; después Empleados y Usuarios con relación opcional; finalmente seguridad MVC con sesión y API con JWT."
---

### UD7 — API REST, identidad y seguridad
**Módulo SGE · DAM · IES Doctor Balmis**

> **Prerrequisitos:** [UD5c — DTO, validación y arquitectura por capas](/sge/spring/ud5c), CRUD MVC de Productos, Clientes y Proveedores, y operaciones de Ventas y Compras del proyecto `erpbalmis_5`.  
> **Objetivo:** exponer los servicios existentes como una API documentada, modelar personas y cuentas de acceso, y proteger MVC mediante sesión y REST mediante JWT.

---

## Índice

1. [Una aplicación, dos interfaces](#1-una-aplicación-dos-interfaces)
2. [API REST sobre los servicios existentes](#2-api-rest-sobre-los-servicios-existentes)
3. [Contratos HTTP, `ResponseEntity` y DTO](#3-contratos-http-responseentity-y-dto)
4. [Errores HTTP homogéneos](#4-errores-http-homogéneos)
5. [Swagger/OpenAPI](#5-swaggeropenapi)
6. [API de clientes, productos y proveedores](#6-api-de-clientes-productos-y-proveedores)
7. [API de ventas y compras](#7-api-de-ventas-y-compras)
8. [🎯 Reto 6 — API REST y Swagger](#8--reto-6--api-rest-y-swagger)
9. [Empleados y Usuarios: dos conceptos distintos](#9-empleados-y-usuarios-dos-conceptos-distintos)
10. [Relación uno a uno opcional](#10-relación-uno-a-uno-opcional)
11. [DTO, validación y servicio transaccional](#11-dto-validación-y-servicio-transaccional)
12. [CRUD MVC conjunto](#12-crud-mvc-conjunto)
13. [🎯 Reto 7 — Empleados y Usuarios](#13--reto-7--empleados-y-usuarios)
14. [Seguridad: autenticación y autorización](#14-seguridad-autenticación-y-autorización)
15. [Usuarios, BCrypt y `UserDetailsService`](#15-usuarios-bcrypt-y-userdetailsservice)
16. [Seguridad MVC con sesión HTTP](#16-seguridad-mvc-con-sesión-http)
17. [JWT para la API](#17-jwt-para-la-api)
18. [Dos cadenas de seguridad](#18-dos-cadenas-de-seguridad)
19. [Roles, templates y Swagger con Bearer](#19-roles-templates-y-swagger-con-bearer)
20. [🎯 Reto 8 — Seguridad](#20--reto-8--seguridad)
21. [Resumen](#21-resumen)

---

## 1. Una aplicación, dos interfaces

El ERP Balmis ya ofrece páginas HTML. Esta unidad añade una interfaz JSON para clientes que no son un navegador, pero no crea otra aplicación ni repite la lógica:

```text
Navegador → @Controller → Service → Repository → BD
                     └────────────┘
Cliente API → @RestController ─┘
```

Una petición MVC devuelve un nombre de plantilla y construye una vista:

```java
@GetMapping("/clientes")
public String lista(Model model) {
    model.addAttribute("clientes", clienteService.listarTodos());
    return "clientes/lista";
}
```

Una petición REST serializa un DTO:

```java
@GetMapping
public List<ClienteDTO> lista() {
    return clienteService.listarTodos();
}
```

### Responsabilidad correcta

El controlador REST:

- traduce URL, método, parámetros y JSON;
- valida el DTO con `@Valid`;
- selecciona el código HTTP con `ResponseEntity`;
- documenta el contrato.

El servicio sigue siendo responsable de:

- reglas de negocio;
- transiciones de estado;
- email/referencia únicos;
- cálculos;
- stock y rollback;
- conversión de entidad a DTO.

```java
// Incorrecto: lógica de negocio en dos controladores.
@PostMapping
public PedidoDTO crear(@RequestBody PedidoRequestDTO request) {
    Pedido pedido = new Pedido();
    // calcular stock, total, estado...
}

// Correcto: la interfaz delega.
@PostMapping
public ResponseEntity<PedidoDTO> crear(
        @Valid @RequestBody PedidoRequestDTO request) {
    return ResponseEntity.status(HttpStatus.CREATED)
            .body(pedidoService.crear(request));
}
```

> Un cliente HTTP nunca debe recibir directamente entidades JPA con relaciones bidireccionales. Los DTO evitan ciclos de Jackson, cargas lazy inesperadas y cambios accidentales del contrato público.

## 2. API REST sobre los servicios existentes

Se construyen cinco familias de endpoints:

| Recurso | URL base | Operación especial |
|---|---|---|
| Productos | `/api/productos` | actualización de catálogo/stock |
| Clientes | `/api/clientes` | cambio de tipo |
| Proveedores | `/api/proveedores` | CRUD completo |
| Ventas | `/api/pedidos` | confirmar/cancelar |
| Compras | `/api/ordenes-compra` | recibir/cancelar |

`@RestController` equivale conceptualmente a `@Controller` más `@ResponseBody`. Jackson convierte el valor retornado a JSON y convierte el cuerpo `Content-Type: application/json` en el DTO de entrada.

```java
@RestController
@RequestMapping("/api/productos")
public class ProductoRestController {

    private final ProductoService productoService;

    public ProductoRestController(ProductoService productoService) {
        this.productoService = productoService;
    }
}
```

Los endpoints deben ser sustantivos y usar verbos HTTP:

```text
GET    /api/productos
GET    /api/productos/42
POST   /api/productos
PUT    /api/productos/42
DELETE /api/productos/42
```

No diseñes URLs como `/crearProducto` o `/eliminarProducto?id=42`: el verbo ya expresa la acción.

## 3. Contratos HTTP, `ResponseEntity` y DTO

### Verbos

| Verbo | Uso |
|---|---|
| GET | Consultar sin modificar el estado |
| POST | Crear un recurso |
| PUT | Sustituir completamente los campos editables |
| PATCH | Cambiar una parte o ejecutar una transición |
| DELETE | Eliminar un recurso |

### Códigos principales

| Código | Uso en el ERP |
|---:|---|
| 200 | Consulta o actualización correcta con cuerpo |
| 201 | Recurso creado |
| 204 | Borrado o éxito sin cuerpo |
| 400 | Validación, enum o JSON incorrecto |
| 404 | Recurso inexistente |
| 409 | Duplicado o transición de estado imposible |
| 422 | Petición válida pero stock insuficiente |

`ResponseEntity<T>` controla estado y cuerpo:

```java
@PostMapping
public ResponseEntity<ProductoDTO> crear(
        @Valid @RequestBody ProductoRequestDTO request) {
    ProductoDTO creado = productoService.crear(request);
    return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(creado);
}

@DeleteMapping("/{id}")
public ResponseEntity<Void> eliminar(@PathVariable Long id) {
    productoService.eliminar(id);
    return ResponseEntity.noContent().build();
}
```

### DTO compartidos

El formulario y la API usan los mismos DTO:

```java
public class ProductoRequestDTO {
    @NotBlank
    @Size(max = 50)
    private String referencia;

    @NotBlank
    @Size(max = 150)
    private String descripcion;

    @NotNull @DecimalMin("0.00")
    private BigDecimal precioVenta;

    @NotNull @Min(0)
    private Integer stock;
}
```

Solo cambia el origen de los datos:

```java
// MVC
@PostMapping("/nuevo")
public String crear(
        @Valid @ModelAttribute("productoForm") ProductoRequestDTO request,
        BindingResult binding, RedirectAttributes redirect) { ... }

// REST
@PostMapping
public ResponseEntity<ProductoDTO> crear(
        @Valid @RequestBody ProductoRequestDTO request) { ... }
```

En MVC, `BindingResult` devuelve la plantilla con errores. En REST, la excepción de validación se transforma en `400` y JSON.

## 4. Errores HTTP homogéneos

Sin manejo central, cada endpoint puede responder de una forma distinta. Se crea un formato común:

```java
public record ApiError(
        Instant timestamp,
        int status,
        String error,
        String mensaje,
        String path) {}

public record ApiValidationError(
        Instant timestamp,
        int status,
        String error,
        String mensaje,
        String path,
        Map<String, String> campos) {}
```

Las excepciones de dominio se lanzan desde el servicio:

```java
if (pedido.getEstado() != EstadoPedido.BORRADOR) {
    throw new TransicionEstadoException(
            "Solo se puede confirmar un pedido BORRADOR");
}
```

```java
@Service
@Transactional
public class PedidoService {

    public PedidoDTO confirmarPedido(Long id) {
        Pedido pedido = obtenerEntidad(id);
        validarTransicion(pedido);

        // Primero comprobar todas las líneas.
        for (LineaPedido linea : pedido.getLineas()) {
            Producto producto = linea.getProducto();
            if (producto.getStock() < linea.getCantidad()) {
                throw new StockInsuficienteException(
                    producto.getReferencia(),
                    linea.getCantidad(),
                    producto.getStock());
            }
        }

        // Solo después se modifica el inventario.
        for (LineaPedido linea : pedido.getLineas()) {
            Producto producto = linea.getProducto();
            producto.setStock(producto.getStock() - linea.getCantidad());
        }
        pedido.setEstado(EstadoPedido.CONFIRMADO);
        return toDTO(pedidoRepository.save(pedido));
    }
}
```

La primera pasada evita un fallo parcial si la segunda línea no tiene stock. Además, `@Transactional` garantiza rollback ante cualquier excepción.

### `@RestControllerAdvice`

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(RecursoNoEncontradoException.class)
    public ResponseEntity<ApiError> noEncontrado(
            RecursoNoEncontradoException ex, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler({
        EmailDuplicadoException.class,
        ReferenciaDuplicadaException.class,
        TransicionEstadoException.class
    })
    public ResponseEntity<ApiError> conflicto(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler(StockInsuficienteException.class)
    public ResponseEntity<ApiError> stock(
            StockInsuficienteException ex, HttpServletRequest request) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiValidationError> validacion(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> campos = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(field ->
            campos.put(field.getField(), field.getDefaultMessage()));

        return ResponseEntity.badRequest().body(new ApiValidationError(
            Instant.now(), 400, "VALIDATION_ERROR",
            "Datos de entrada inválidos",
            request.getRequestURI(), campos));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> jsonIncorrecto(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST,
            "JSON vacío, mal formado o con un valor no válido", request);
    }

    private ResponseEntity<ApiError> error(
            HttpStatus status, String mensaje, HttpServletRequest request) {
        return ResponseEntity.status(status).body(new ApiError(
            Instant.now(), status.value(), status.name(),
            mensaje, request.getRequestURI()));
    }
}
```

Ejemplo:

```json
{
  "timestamp": "2027-02-01T10:00:00Z",
  "status": 422,
  "error": "UNPROCESSABLE_ENTITY",
  "mensaje": "Stock insuficiente para PRD-001: solicitado 8, disponible 3",
  "path": "/api/pedidos/14/confirmar"
}
```

No uses el manejador REST para errores de formularios: MVC mantiene `BindingResult`, `rejectValue` y plantillas.

## 5. Swagger/OpenAPI

Añade SpringDoc:

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
</dependency>
```

Al iniciar:

- Swagger UI: `http://localhost:9000/swagger-ui.html`
- OpenAPI JSON: `http://localhost:9000/v3/api-docs`

Documenta el recurso, la operación y resultados relevantes:

```java
@Tag(name = "Productos", description = "Catálogo y stock")
@RestController
@RequestMapping("/api/productos")
public class ProductoRestController {

    @Operation(
        summary = "Actualizar un producto",
        description = "Sustituye los campos editables del producto"
    )
    @ApiResponse(responseCode = "200", description = "Producto actualizado")
    @ApiResponse(responseCode = "400", description = "Datos inválidos")
    @ApiResponse(responseCode = "404", description = "Producto inexistente")
    @ApiResponse(responseCode = "409", description = "Referencia duplicada")
    @PutMapping("/{id}")
    public ProductoDTO actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ProductoRequestDTO request) {
        return productoService.actualizar(id, request);
    }
}
```

La salida automática ayuda a explorar la API, pero el contrato también se debe probar: no basta con que Swagger liste rutas.

## 6. API de clientes, productos y proveedores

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
            @PathVariable Long id,
            @Valid @RequestBody TipoClienteRequestDTO request) {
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

Usar un record con enum produce `400` ante un valor inválido, en lugar de dejar entrar una cadena arbitraria.

### Productos

El CRUD repite la misma forma y delega en `ProductoService`: listar, buscar, crear, actualizar y borrar. Las operaciones de stock **no** se añaden aquí como PUT manual; deben ocurrir dentro de pedidos y órdenes, con contexto transaccional.

### Proveedores

```java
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
```

## 7. API de ventas y compras

### Pedidos de venta

```java
@Tag(name = "Pedidos", description = "Ciclo de venta")
@RestController
@RequestMapping("/api/pedidos")
public class PedidoRestController {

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

### Órdenes de compra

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

```java
@Tag(name = "Órdenes de compra")
@RestController
@RequestMapping("/api/ordenes-compra")
public class OrdenCompraRestController {

    @GetMapping
    public List<OrdenCompraDTO> listar() {
        return ordenCompraService.listarTodas();
    }

    @PostMapping
    public ResponseEntity<OrdenCompraDTO> crear(
            @Valid @RequestBody OrdenCompraRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ordenCompraService.crear(request));
    }

    @PatchMapping("/{id}/recibir")
    public OrdenCompraDTO recibir(@PathVariable Long id) {
        return ordenCompraService.recibirOrden(id);
    }
}
```

La simetría comercial es:

| Operación | Stock |
|---|---|
| Confirmar venta | disminuye |
| Recibir compra | aumenta |
| Reintentar una transición cerrada | no cambia nada y devuelve 409 |

Ejemplo de prueba:

```json
POST /api/ordenes-compra

{
  "proveedorId": 1,
  "notas": "Reposición mensual",
  "lineas": [
    { "productoId": 1, "cantidad": 50, "precioUnitario": 8.50 },
    { "productoId": 3, "cantidad": 20, "precioUnitario": 25.00 }
  ]
}
```

Antes de añadir seguridad, Swagger, curl y Postman prueban libremente la API. No se añaden roles, filtros o `sec:authorize` a Compras y Ventas en esta fase.

## 8. 🎯 Reto 6 — API REST y Swagger

Partiendo de `erpbalmis_5`, expón los cinco recursos y guarda el resultado como `erpbalmis_6`.

> **[Ir al Reto 6 — API REST y Swagger](/sge/retos/reto6)**

Debe incluir DTO compartidos, errores 400/404/409/422, pruebas de stock, transacciones, Swagger y controladores sin lógica duplicada.

---

## 9. Empleados y Usuarios: dos conceptos distintos

Una persona del inventario laboral no es necesariamente una cuenta técnica del sistema:

| Concepto | Responsabilidad |
|---|---|
| `Empleado` | número, nombre, email laboral, cargo, departamento, alta |
| `Usuario` | username, password, rol y estado de cuenta |

Puede existir:

- un empleado sin acceso al ERP;
- una cuenta técnica o de administración sin ficha laboral;
- un empleado vinculado a una única cuenta.

```text
Empleado 0..1 ───── 0..1 Usuario
```

Esta separación evita añadir `username` y `password` al modelo laboral solo para cubrir una necesidad de autenticación futura.

## 10. Relación uno a uno opcional

### `Empleado`

```java
@Entity
@Table(name = "empleados", uniqueConstraints = {
    @UniqueConstraint(name = "uk_empleado_email", columnNames = "email"),
    @UniqueConstraint(name = "uk_empleado_usuario", columnNames = "usuario_id")
})
public class Empleado {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(name = "numero_empleado", nullable = false, unique = true)
    private String numeroEmpleado;

    @NotBlank private String nombre;
    @NotBlank private String apellidos;
    @NotBlank @Email @Column(nullable = false) private String email;
    @NotBlank private String cargo;
    @NotBlank private String departamento;

    @NotNull
    private LocalDate fechaIncorporacion;

    @Column(nullable = false)
    private boolean activo = true;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", unique = true)
    private Usuario usuario;
}
```

No se usa `ManyToOne`: esa cardinalidad permitiría que varios empleados compartieran el mismo `Usuario`.

### `Usuario`

```java
@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(nullable = false, unique = true)
    private String username;

    @NotBlank
    @Column(nullable = false)
    private String password;

    @NotNull
    @Enumerated(EnumType.STRING)
    private RolUsuario rol;

    private boolean activo = true;

    @OneToOne(mappedBy = "usuario", fetch = FetchType.LAZY)
    private Empleado empleado;
}
```

```java
public enum RolUsuario {
    ADMIN, MANAGER, EMPLEADO
}
```

En el Reto 7 el modelo dispone del campo password, pero no configura Spring Security todavía. Los valores temporales no se usan para autenticar y nunca se muestran.

## 11. DTO, validación y servicio transaccional

La petición contiene datos laborales y opcionalmente datos de acceso:

```java
public class EmpleadoRequestDTO {
    @NotBlank private String numeroEmpleado;
    @NotBlank private String nombre;
    @NotBlank private String apellidos;
    @NotBlank @Email private String email;
    @NotBlank private String cargo;
    @NotBlank private String departamento;
    @NotNull @PastOrPresent private LocalDate fechaIncorporacion;
    private boolean activo = true;

    private Long usuarioId;       // cuenta existente
    private String username;      // cuenta nueva
    @Size(min = 8, max = 100)
    private String password;
    private RolUsuario rol = RolUsuario.EMPLEADO;
    private boolean usuarioActivo = true;
}
```

La salida nunca expone password:

```java
public record EmpleadoDTO(
        Long id,
        String numeroEmpleado,
        String nombre,
        String apellidos,
        String email,
        String cargo,
        String departamento,
        LocalDate fechaIncorporacion,
        boolean activo,
        Long usuarioId,
        String usuarioUsername,
        RolUsuario usuarioRol) {}
```

### Operación conjunta

```java
@Transactional
public EmpleadoDTO crear(EmpleadoRequestDTO request) {
    validarNumeroYEmail(request, null);

    Usuario usuario = resolverCuenta(request, null);
    Empleado empleado = new Empleado();
    aplicarDatosLaborales(empleado, request);
    empleado.setUsuario(usuario);
    if (usuario != null) {
        usuario.setEmpleado(empleado);
    }

    return toDTO(empleadoRepository.save(empleado));
}
```

`resolverCuenta()` debe aplicar estas reglas:

1. `usuarioId` y `username` nuevo no pueden aparecer simultáneamente.
2. Una cuenta existente debe estar libre.
3. Un username nuevo debe ser único.
4. Una cuenta nueva exige password.
5. Si falla la ficha o la cuenta, se hace rollback de ambas.

```java
private Usuario resolverCuenta(
        EmpleadoRequestDTO request, Usuario usuarioActual) {
    boolean existente = request.getUsuarioId() != null;
    boolean nueva = request.getUsername() != null
            && !request.getUsername().isBlank();

    if (existente && nueva) {
        throw new DatosIncoherentesException(
                "Selecciona una cuenta existente o crea una nueva");
    }

    if (existente) {
        Usuario usuario = usuarioRepository.findById(request.getUsuarioId())
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "Usuario", request.getUsuarioId()));
        if (usuario.getEmpleado() != null
                && (usuarioActual == null
                    || !usuario.getId().equals(usuarioActual.getId()))) {
            throw new ConflictoNegocioException(
                    "La cuenta ya está vinculada");
        }
        return usuario;
    }

    if (nueva) {
        if (usuarioRepository.existsByUsername(request.getUsername())) {
            throw new ConflictoNegocioException("El username ya existe");
        }
        if (request.getPassword() == null
                || request.getPassword().length() < 8) {
            throw new DatosIncoherentesException(
                    "La cuenta necesita una contraseña inicial");
        }
        Usuario usuario = new Usuario();
        usuario.setUsername(request.getUsername());
        usuario.setPassword(request.getPassword());
        usuario.setRol(request.getRol());
        usuario.setActivo(request.isUsuarioActivo());
        return usuarioRepository.save(usuario);
    }
    return null;
}
```

En edición, `usuarioActual` es la cuenta que ya posee la ficha; permite conservarla sin considerarla duplicada. Al reemplazarla o desvincularla, se debe poner a `null` el lado inverso de la cuenta anterior en memoria.

## 12. CRUD MVC conjunto

El formulario separa visualmente:

```text
Datos laborales
  número, nombre, apellidos, email, cargo, departamento, incorporación, estado

Cuenta opcional
  [sin cuenta] o cuenta existente
  --- o cuenta nueva ---
  username, contraseña inicial, rol, activa
```

Selector de cuentas disponibles:

```html
<select class="form-select" th:field="*{usuarioId}">
    <option value="">— Sin cuenta vinculada —</option>
    <option th:each="usuario : ${usuariosDisponibles}"
            th:value="${usuario.id}"
            th:text="${usuario.username} + ' (' + ${usuario.rol} + ')'">
    </option>
</select>
```

El controlador mantiene el patrón MVC ya aprendido:

```java
@PostMapping("/nuevo")
public String crear(
        @Valid @ModelAttribute("empleadoForm") EmpleadoRequestDTO form,
        BindingResult binding,
        Model model,
        RedirectAttributes redirect) {

    if (binding.hasErrors()) {
        cargarOpciones(model);
        return "empleados/formulario";
    }
    try {
        empleadoService.crear(form);
        redirect.addFlashAttribute(
                "mensajeExito", "Empleado creado correctamente");
        return "redirect:/empleados";
    } catch (ConflictoNegocioException ex) {
        binding.reject("cuentaInvalida", ex.getMessage());
        cargarOpciones(model);
        return "empleados/formulario";
    }
}
```

En edición no se recupera ni se rellena el campo password. El cambio de contraseña será una operación específica en Seguridad, no una reescritura accidental desde el formulario.

## 13. 🎯 Reto 7 — Empleados y Usuarios

Partiendo de `erpbalmis_6`, crea el modelo, el servicio transaccional y el CRUD MVC; guarda el resultado como `erpbalmis_7`.

> **[Ir al Reto 7 — Empleados y Usuarios](/sge/retos/reto7)**

No configures todavía Spring Security, JWT, login o `sec:authorize`.

---

## 14. Seguridad: autenticación y autorización

Solo después de existir `Usuario` se puede autenticar:

- **Autenticación:** comprobar quién es una persona (`admin`, por ejemplo).
- **Autorización:** decidir si esa identidad puede realizar una operación.

Las contraseñas, roles y estado activo pertenecen a `Usuario`. `Empleado` solo aporta el contexto laboral y puede existir sin cuenta.

La aplicación necesita políticas distintas:

```text
/api/** → JWT → sin sesión
/**     → cookie + sesión HTTP → formulario /login
```

Ambas:

- consultan el mismo `UsuarioRepository`;
- usan el mismo `PasswordEncoder`;
- usan los mismos roles;
- rechazan cuentas inactivas.

## 15. Usuarios, BCrypt y `UserDetailsService`

### BCrypt

Nunca guardes un hash determinista como MD5/SHA-256 ni texto claro. BCrypt añade un salt y un coste adaptativo:

```java
@Bean
public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);
}
```

```java
usuario.setPassword(passwordEncoder.encode(request.getPassword()));
```

Las comprobaciones usan:

```java
passwordEncoder.matches(passwordRecibida, hashGuardado);
```

Spring Security llama internamente a esa operación; no la hagas manualmente dentro del controlador.

### `UserDetailsService`

```java
@Service
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    @Override
    public UserDetails loadUserByUsername(String username) {
        Usuario usuario = usuarioRepository.findByUsername(username)
                .orElseThrow(() ->
                    new UsernameNotFoundException("Usuario no encontrado"));

        return User.withUsername(usuario.getUsername())
                .password(usuario.getPassword())
                .roles(usuario.getRol().name())
                .disabled(!usuario.isActivo())
                .build();
    }
}
```

`.roles("MANAGER")` crea la autoridad `ROLE_MANAGER`. En expresiones se usa `hasRole('MANAGER')`.

## 16. Seguridad MVC con sesión HTTP

Spring Security mantiene el principal autenticado en una `HttpSession`. El formulario:

```html
<form th:action="@{/login}" method="post">
    <input type="text" name="username" autocomplete="username" required>
    <input type="password" name="password"
           autocomplete="current-password" required>
    <button type="submit">Entrar</button>
</form>
```

`th:action` permite a Thymeleaf insertar el token CSRF. Por la misma razón, logout es un `POST`:

```html
<form th:action="@{/logout}" method="post">
    <button type="submit">Cerrar sesión</button>
</form>
```

Cadena web:

```java
http
    .authorizeHttpRequests(auth -> auth
        .requestMatchers("/login", "/css/**", "/js/**", "/images/**").permitAll()
        .requestMatchers("/empleados/**")
            .hasAnyRole("ADMIN", "MANAGER")
        .requestMatchers(HttpMethod.POST, "/**")
            .hasAnyRole("ADMIN", "MANAGER")
        .anyRequest().authenticated()
    )
    .formLogin(form -> form
        .loginPage("/login")
        .defaultSuccessUrl("/", true))
    .logout(logout -> logout
        .logoutSuccessUrl("/login?logout"));
```

Esta muestra simplificada necesita ajustarse al contrato real: borrado solo ADMIN y operaciones GET accesibles a cualquier autenticado.

## 17. JWT para la API

Un JWT firmado contiene al menos:

```text
Header: algoritmo
Payload: subject(username), roles, issuedAt, expiration
Signature: HMAC con clave del servidor
```

### Generación

```java
public String generarToken(UserDetails user) {
    Date ahora = new Date();
    return Jwts.builder()
            .subject(user.getUsername())
            .claim("roles", user.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority).toList())
            .issuedAt(ahora)
            .expiration(new Date(ahora.getTime() + expirationMs))
            .signWith(signingKey)
            .compact();
}
```

La clave se carga desde el entorno, no desde una cadena pública del repositorio:

```properties
jwt.secret-base64=${JWT_SECRET_BASE64}
jwt.expiration-ms=3600000
```

### Login de API

```java
@PostMapping("/login")
public ResponseEntity<TokenResponseDTO> login(
        @Valid @RequestBody LoginRequestDTO request) {
    Authentication authentication = authenticationManager.authenticate(
        new UsernamePasswordAuthenticationToken(
            request.username(), request.password()));

    UserDetails user = (UserDetails) authentication.getPrincipal();
    return ResponseEntity.ok(
        new TokenResponseDTO(jwtUtil.generarToken(user), "Bearer"));
}
```

### Filtro

```java
String header = request.getHeader(HttpHeaders.AUTHORIZATION);
if (header != null && header.startsWith("Bearer ")) {
    String token = header.substring(7);
    String username = jwtUtil.extraerUsername(token);
    UserDetails user = userDetailsService.loadUserByUsername(username);

    if (jwtUtil.validar(token, user)
            && SecurityContextHolder.getContext()
                .getAuthentication() == null) {
        UsernamePasswordAuthenticationToken authentication =
            new UsernamePasswordAuthenticationToken(
                user, null, user.getAuthorities());
        SecurityContextHolder.getContext()
                .setAuthentication(authentication);
    }
}
chain.doFilter(request, response);
```

El filtro debe capturar firma inválida/expirada y devolver JSON `401`, no propagar `500`. Un usuario autenticado sin autoridad suficiente obtiene `403`.

## 18. Dos cadenas de seguridad

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    @Order(1)
    SecurityFilterChain api(HttpSecurity http, JwtAuthFilter jwtFilter)
            throws Exception {
        http.securityMatcher("/api/**")
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(s ->
                s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/login").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/**").hasRole("ADMIN")
                .requestMatchers(
                    HttpMethod.POST, "/api/**").hasAnyRole("ADMIN", "MANAGER")
                .requestMatchers(
                    HttpMethod.PUT, "/api/**").hasAnyRole("ADMIN", "MANAGER")
                .requestMatchers(
                    HttpMethod.PATCH, "/api/**").hasAnyRole("ADMIN", "MANAGER")
                .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                .anyRequest().authenticated())
            .addFilterBefore(
                jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    @Order(2)
    SecurityFilterChain mvc(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/login", "/error", "/css/**",
                                 "/js/**", "/images/**",
                                 "/swagger-ui/**", "/swagger-ui.html",
                                 "/v3/api-docs/**").permitAll()
                .requestMatchers(HttpMethod.POST,
                    "/clientes/*/eliminar",
                    "/productos/*/eliminar",
                    "/proveedores/*/eliminar",
                    "/pedidos/*/eliminar",
                    "/ordenes-compra/*/eliminar",
                    "/empleados/*/eliminar").hasRole("ADMIN")
                .requestMatchers("/empleados/**")
                    .hasAnyRole("ADMIN", "MANAGER")
                .requestMatchers(
                    HttpMethod.POST, "/clientes/**",
                    "/productos/**", "/proveedores/**",
                    "/pedidos/**", "/ordenes-compra/**")
                    .hasAnyRole("ADMIN", "MANAGER")
                .anyRequest().authenticated())
            .formLogin(form -> form
                .loginPage("/login").defaultSuccessUrl("/", true))
            .logout(logout -> logout.logoutSuccessUrl("/login?logout"));
        return http.build();
    }
}
```

`@Order` es necesario porque ambas cadenas tienen un dominio distinto:

1. la de API solo coincide con `/api/**`;
2. la de MVC procesa el resto.

No desactives CSRF en MVC. En API stateless con bearer no existe cookie que un atacante del navegador pueda reutilizar, por lo que CSRF puede estar desactivado en esa cadena.

## 19. Roles, templates y Swagger con Bearer

### Política

| Operación | EMPLEADO | MANAGER | ADMIN |
|---|:---:|:---:|:---:|
| Consultar | sí | sí | sí |
| Crear/editar | no | sí | sí |
| Confirmar/recibir | no | sí | sí |
| Borrar | no | no | sí |
| Gestionar empleados | no | sí | sí |

### `sec:authorize`

```html
<html xmlns:sec="http://www.thymeleaf.org/extras/spring-security">

<a sec:authorize="hasAnyRole('ADMIN','MANAGER')"
   th:href="@{/clientes/nuevo}">Nuevo</a>

<form th:action="@{/clientes/{id}/eliminar(id=${cliente.id})}"
      method="post"
      sec:authorize="hasRole('ADMIN')">
    <button type="submit">Eliminar</button>
</form>
```

Ocultar un botón no protege un endpoint. La regla de `SecurityConfig` o `@PreAuthorize` debe existir:

```java
@PreAuthorize("hasRole('ADMIN')")
@PostMapping("/{id}/eliminar")
public String eliminar(@PathVariable Long id) { ... }
```

### Swagger

```java
@Bean
public OpenAPI openApi() {
    return new OpenAPI()
        .addSecurityItem(new SecurityRequirement().addList("bearerAuth"))
        .components(new Components().addSecuritySchemes(
            "bearerAuth",
            new SecurityScheme()
                .name("Authorization")
                .type(SecurityScheme.Type.HTTP)
                .scheme("bearer")
                .bearerFormat("JWT")));
}
```

Con el botón **Authorize** se introduce el token una vez. El login `/api/auth/login` permanece público; el resto de operaciones usa el JWT.

### Comprobaciones mínimas

| Petición | Resultado |
|---|---|
| `/api/productos` sin token | 401 |
| token corrupto o expirado | 401 |
| `EMPLEADO` intenta DELETE | 403 |
| `MANAGER` confirma pedido | 200 |
| `ADMIN` elimina recurso | 204 |
| MVC sin sesión | redirección a `/login` |

## 20. 🎯 Reto 8 — Seguridad

Partiendo de `erpbalmis_7`, crea las dos cadenas y guarda el resultado como `erpbalmis_8`.

> **[Ir al Reto 8 — Seguridad MVC con sesión y API con JWT](/sge/retos/reto8)**

Incluye BCrypt, login/logout, `UserDetailsService`, filtro JWT, endpoint de login, políticas por rol, respuestas 401/403, `sec:authorize` y Swagger Bearer.

---

## 21. Resumen

| Fase | Resultado |
|---|---|
| Reto 6 | API REST completa para productos, clientes, proveedores, compras y ventas; errores y Swagger |
| Reto 7 | `Empleado` + `Usuario`, relación one-to-one opcional y operación conjunta MVC |
| Reto 8 | Sesión para MVC, JWT para REST, BCrypt y autorización por roles |

### Odoo como referencia funcional

Odoo puede servir para entender de forma simplificada que un ERP expone formularios, procesos y API sobre el mismo dominio. El ERP Balmis no reproduce ni sus modelos completos ni su seguridad: implementa un subconjunto didáctico con Spring MVC, REST, DTO, servicios y Spring Security.

### Esquema final

```text
Usuario ──0..1── Empleado

MVC → sesión HTTP  → @Controller
                           ├── Service ── Repository ── BD
REST → JWT         → @RestController

Resto de recursos de negocio:
Cliente · Producto · Proveedor · Pedido · OrdenCompra
```

La secuencia importa: primero una API funcional, después las identidades, por último la protección. Si se añade seguridad antes de que existan usuarios o servicios estables, los errores de negocio y de infraestructura se confunden con errores de autenticación.
