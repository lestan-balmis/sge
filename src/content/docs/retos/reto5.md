---
title: "Reto 5: Compras y Ventas MVC"
description: "Pedidos y órdenes de compra con formularios Thymeleaf, relaciones JPA, estados y control transaccional del stock."
---

## Objetivo

Completar el ciclo básico de compra y venta del mini ERP exclusivamente desde interfaces MVC. El alumnado creará pedidos y órdenes de compra mediante formularios, consultará sus detalles y ejecutará las acciones que cambian el estado y el inventario.

**Unidad didáctica:** UD6

> Este reto parte de los maestros terminados en [Reto 4](/sge/retos/reto4). Clientes, Proveedores y Productos ya tienen servicios y DTO; aquí se reutilizan para construir los selectores y resolver relaciones.

---

## Resultado funcional

```text
CLIENTE + PRODUCTO → PEDIDO BORRADOR → CONFIRMADO → stock - cantidad
PROVEEDOR + PRODUCTO → ORDEN PENDIENTE → RECIBIDA → stock + cantidad
```

Las acciones comerciales tendrán listados, formularios, detalle y mensajes flash. En esta iteración, tanto el pedido como la orden se crean con **una sola línea fija**. Gestionar varias líneas dinámicas desde JavaScript queda como ampliación posterior.

## Estructura del dominio

### Ventas

```text
Cliente 1 ─── N Pedido
Pedido  1 ─── N LineaPedido
LineaPedido N ─── 1 Producto
```

```java
public enum EstadoPedido {
    BORRADOR, CONFIRMADO, ENVIADO
}
```

### Compras

```text
Proveedor 1 ─── N OrdenCompra
OrdenCompra 1 ─── N LineaOrdenCompra
LineaOrdenCompra N ─── 1 Producto
```

```java
public enum EstadoOrdenCompra {
    PENDIENTE, RECIBIDA
}
```

La lista de líneas pertenece al agregado del documento. Se configura `cascade = CascadeType.ALL` y `orphanRemoval = true`. El producto no se elimina en cascada.

---

## Paso 1 — Entidades de venta

### `Pedido`

```java
@Entity
@Table(name = "pedidos")
@Data
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String numeroPedido;

    @Column(nullable = false)
    private LocalDate fecha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoPedido estado;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<LineaPedido> lineas = new ArrayList<>();

    @Column(length = 500)
    private String observaciones;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    private LocalDate fechaConfirmacion;

    public void agregarLinea(LineaPedido linea) {
        lineas.add(linea);
        linea.setPedido(this);
    }
}
```

### `LineaPedido`

```java
@Entity
@Table(name = "lineas_pedido")
@Data
public class LineaPedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "producto_id", nullable = false)
    private Producto producto;

    @Column(nullable = false)
    private Integer cantidad;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal precioUnitario;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;
}
```

El precio se copia desde el producto al crear la línea. Así, cambiar el catálogo posteriormente no altera pedidos históricos.

## Paso 2 — Entidades de compra

`OrdenCompra` repite el patrón con `numeroOrden`, `Proveedor`, `fecha`, `EstadoOrdenCompra`, líneas, observaciones, total y `fechaRecepcion`:

```java
@Entity
@Table(name = "ordenes_compra")
@Data
public class OrdenCompra {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String numeroOrden;

    @Column(nullable = false)
    private LocalDate fecha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoOrdenCompra estado;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "proveedor_id", nullable = false)
    private Proveedor proveedor;

    @OneToMany(mappedBy = "ordenCompra", cascade = CascadeType.ALL,
               orphanRemoval = true)
    private List<LineaOrdenCompra> lineas = new ArrayList<>();

    @Column(length = 500)
    private String observaciones;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    private LocalDate fechaRecepcion;

    public void agregarLinea(LineaOrdenCompra linea) {
        lineas.add(linea);
        linea.setOrdenCompra(this);
    }
}
```

Cada `LineaOrdenCompra` conserva `cantidad`, `precioUnitario` acordado y `subtotal`, y mantiene asociaciones `ManyToOne` con la orden y el producto.

## Paso 3 — Repositorios y consultas con líneas

Se necesitan `PedidoRepository`, `LineaPedidoRepository`, `OrdenCompraRepository` y `LineaOrdenCompraRepository`.

```java
public interface PedidoRepository extends JpaRepository<Pedido, Long> {
    @EntityGraph(attributePaths = {"cliente", "lineas", "lineas.producto"})
    @Query("select p from Pedido p where p.id = :id")
    Optional<Pedido> buscarCompletoPorId(@Param("id") Long id);
}
```

Para el listado conviene cargar solo los datos que se muestran. Para el detalle sí se cargan las líneas y productos. La misma estrategia se aplica a `OrdenCompra` usando `proveedor`.

## Paso 4 — DTO para formularios

Los formularios trabajan con identificadores y no con entidades completas.

```java
@Data
public class PedidoFormDTO {
    @NotNull(message = "Selecciona un cliente")
    private Long clienteId;

    private LocalDate fecha;

    @NotNull(message = "Selecciona un producto")
    private Long productoId;

    @NotNull(message = "Indica la cantidad")
    @Min(value = 1, message = "La cantidad mínima es 1")
    private Integer cantidad;

    @Size(max = 500)
    private String observaciones;
}
```

```java
@Data
public class OrdenCompraFormDTO {
    @NotNull(message = "Selecciona un proveedor")
    private Long proveedorId;

    private LocalDate fecha;

    @NotNull(message = "Selecciona un producto")
    private Long productoId;

    @NotNull @Min(1)
    private Integer cantidad;

    @NotNull @DecimalMin(value = "0.00", inclusive = true)
    private BigDecimal precioUnitario;

    @Size(max = 500)
    private String observaciones;
}
```

Los DTO de lectura deben incluir solo lo necesario para la vista:

```java
public record PedidoDTO(Long id, String numeroPedido, LocalDate fecha,
                        EstadoPedido estado, Long clienteId, String clienteNombre,
                        List<LineaPedidoDTO> lineas, BigDecimal total,
                        String observaciones, LocalDate fechaConfirmacion) {}

public record LineaPedidoDTO(Long productoId, String referencia,
                             String descripcion, Integer cantidad,
                             BigDecimal precioUnitario, BigDecimal subtotal) {}
```

Crea `OrdenCompraDTO` y `LineaOrdenCompraDTO` de la misma forma. Los selectores reciben los DTO de lectura de clientes, proveedores y productos; nunca se serializa una entidad JPA completa dentro del modelo.

## Paso 5 — Formularios de creación

### Nuevo pedido

```html
<form th:action="@{/pedidos/nuevo}" th:object="${pedidoForm}"
      method="post" novalidate>
  <div class="mb-3">
    <label for="clienteId">Cliente</label>
    <select class="form-select" th:field="*{clienteId}"
            th:classappend="${#fields.hasErrors('clienteId')} ? ' is-invalid'">
      <option value="">-- Selecciona un cliente --</option>
      <option th:each="c : ${clientes}"
              th:value="${c.id}" th:text="${c.nombre}"></option>
    </select>
    <div class="invalid-feedback" th:errors="*{clienteId}"></div>
  </div>

  <div class="mb-3">
    <label for="productoId">Producto</label>
    <select class="form-select" th:field="*{productoId}">
      <option value="">-- Selecciona un producto --</option>
      <option th:each="p : ${productos}"
              th:value="${p.id}"
              th:text="${p.referencia + ' — ' + p.descripcion + ' (' + p.stock + ' uds.)'}">
      </option>
    </select>
    <div class="text-danger" th:errors="*{productoId}"></div>
  </div>

  <input type="number" min="1" th:field="*{cantidad}" class="form-control" />
  <div class="text-danger" th:errors="*{cantidad}"></div>

  <textarea th:field="*{observaciones}" class="form-control"></textarea>
  <button class="btn btn-primary" type="submit">Crear pedido</button>
  <a th:href="@{/pedidos}" class="btn btn-outline-secondary">Cancelar</a>
</form>
```

### Nueva orden de compra

El formulario de compras debe permitir crear la orden desde el navegador. Incluye los mismos bloques adaptados al proveedor y añade el precio unitario:

```html
<form th:action="@{/compras/nuevo}" th:object="${ordenForm}" method="post" novalidate>
  <select class="form-select" th:field="*{proveedorId}">
    <option value="">-- Selecciona un proveedor --</option>
    <option th:each="p : ${proveedores}"
            th:value="${p.id}" th:text="${p.nombre}"></option>
  </select>
  <div class="text-danger" th:errors="*{proveedorId}"></div>

  <select class="form-select" th:field="*{productoId}">
    <option value="">-- Selecciona un producto --</option>
    <option th:each="p : ${productos}"
            th:value="${p.id}" th:text="${p.referencia + ' — ' + p.descripcion}"></option>
  </select>
  <div class="text-danger" th:errors="*{productoId}"></div>

  <input type="number" min="1" th:field="*{cantidad}" />
  <input type="number" min="0" step="0.01" th:field="*{precioUnitario}" />
  <textarea th:field="*{observaciones}"></textarea>
  <button type="submit" class="btn btn-primary">Crear orden de compra</button>
</form>
```

Todos los campos deben tener un mensaje `th:errors`. Al volver tras un error se cargan de nuevo los tres selectores y se mantienen los valores de formulario.

## Paso 6 — Controlador de pedidos

```java
@Controller
@RequestMapping("/pedidos")
public class PedidoController {
    private final PedidoService pedidoService;
    private final ClienteService clienteService;
    private final ProductoService productoService;

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("pedidos", pedidoService.listarTodos());
        return "pedidos/lista";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model model) {
        PedidoFormDTO form = new PedidoFormDTO();
        form.setFecha(LocalDate.now());
        model.addAttribute("pedidoForm", form);
        cargarSelectores(model);
        return "pedidos/formulario";
    }

    @PostMapping("/nuevo")
    public String crear(@Valid @ModelAttribute("pedidoForm") PedidoFormDTO form,
                        BindingResult br, Model model, RedirectAttributes ra) {
        if (br.hasErrors()) {
            cargarSelectores(model);
            return "pedidos/formulario";
        }
        PedidoDTO pedido = pedidoService.crear(form);
        ra.addFlashAttribute("mensajeExito", "Pedido " + pedido.numeroPedido() + " creado.");
        return "redirect:/pedidos/" + pedido.id();
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute("pedido", pedidoService.buscarPorId(id));
        return "pedidos/detalle";
    }

    @PostMapping("/{id}/confirmar")
    public String confirmar(@PathVariable Long id, RedirectAttributes ra) {
        try {
            pedidoService.confirmar(id);
            ra.addFlashAttribute("mensajeExito", "Pedido confirmado y stock actualizado.");
        } catch (StockInsuficienteException | TransicionEstadoInvalidaException e) {
            ra.addFlashAttribute("mensajeError", e.getMessage());
        }
        return "redirect:/pedidos/" + id;
    }

    private void cargarSelectores(Model model) {
        model.addAttribute("clientes", clienteService.listarTodos());
        model.addAttribute("productos", productoService.listarActivos());
    }
}
```

La creación se resuelve íntegramente en `PedidoService`: el controlador no busca entidades ni calcula importes.

## Paso 7 — Servicio de ventas

```java
@Service
public class PedidoService {
    @Transactional
    public PedidoDTO crear(PedidoFormDTO form) {
        Cliente cliente = clienteRepository.findById(form.getClienteId())
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "Cliente", form.getClienteId()));
        Producto producto = productoRepository.findById(form.getProductoId())
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "Producto", form.getProductoId()));

        LineaPedido linea = new LineaPedido();
        linea.setProducto(producto);
        linea.setCantidad(form.getCantidad());
        linea.setPrecioUnitario(producto.getPrecioVenta());
        linea.setSubtotal(producto.getPrecioVenta()
                .multiply(BigDecimal.valueOf(form.getCantidad())));

        Pedido pedido = new Pedido();
        pedido.setNumeroPedido(generarNumeroPedido());
        pedido.setFecha(form.getFecha() != null ? form.getFecha() : LocalDate.now());
        pedido.setEstado(EstadoPedido.BORRADOR);
        pedido.setCliente(cliente);
        pedido.setObservaciones(form.getObservaciones());
        pedido.setTotal(linea.getSubtotal());
        pedido.agregarLinea(linea);
        return toDTO(pedidoRepository.save(pedido));
    }

    @Transactional
    public PedidoDTO confirmar(Long id) {
        Pedido pedido = pedidoRepository.buscarCompletoPorId(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", id));

        if (pedido.getEstado() != EstadoPedido.BORRADOR) {
            throw new TransicionEstadoInvalidaException(
                    "Solo se puede confirmar un pedido en borrador");
        }

        // Validar todas las líneas antes de tocar el stock.
        for (LineaPedido linea : pedido.getLineas()) {
            if (linea.getProducto().getStock() < linea.getCantidad()) {
                throw new StockInsuficienteException(
                        linea.getProducto().getReferencia(),
                        linea.getProducto().getStock(), linea.getCantidad());
            }
        }

        for (LineaPedido linea : pedido.getLineas()) {
            Producto producto = linea.getProducto();
            producto.setStock(producto.getStock() - linea.getCantidad());
        }
        pedido.setEstado(EstadoPedido.CONFIRMADO);
        pedido.setFechaConfirmacion(LocalDate.now());
        return toDTO(pedido);
    }
}
```

La validación previa es fundamental. Si una línea posterior no tiene stock, el bucle de descuento no comienza. Además, la excepción deshace cualquier cambio accidental por problemas posteriores.

## Paso 8 — Controlador y servicio de compras

### Rutas MVC

```text
GET  /compras
GET  /compras/nuevo
POST /compras/nuevo
GET  /compras/{id}
POST /compras/{id}/recibir
```

### Crear una orden de compra

```java
@GetMapping("/nuevo")
public String nuevaOrden(Model model) {
    OrdenCompraFormDTO form = new OrdenCompraFormDTO();
    form.setFecha(LocalDate.now());
    model.addAttribute("ordenForm", form);
    cargarSelectores(model);
    return "ordenes-compra/formulario";
}

@PostMapping("/nuevo")
public String crearOrden(
        @Valid @ModelAttribute("ordenForm") OrdenCompraFormDTO form,
        BindingResult br, Model model, RedirectAttributes ra) {
    if (br.hasErrors()) {
        cargarSelectores(model);
        return "ordenes-compra/formulario";
    }
    OrdenCompraDTO orden = ordenCompraService.crear(form);
    ra.addFlashAttribute("mensajeExito", "Orden " + orden.numeroOrden() + " creada.");
    return "redirect:/compras/" + orden.id();
}
```

El servicio obtiene proveedor y producto, crea la línea con el precio acordado, calcula el subtotal y total, asigna `PENDIENTE` y guarda. La orden no incrementa stock al crearse: todavía no se ha recibido la mercancía.

### Recibir mercancía

```java
@Transactional
public OrdenCompraDTO recibir(Long id) {
    OrdenCompra orden = ordenCompraRepository.buscarCompletaPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Orden de compra", id));

    if (orden.getEstado() != EstadoOrdenCompra.PENDIENTE) {
        throw new TransicionEstadoInvalidaException(
                "Solo se puede recibir una orden pendiente");
    }

    for (LineaOrdenCompra linea : orden.getLineas()) {
        Producto producto = linea.getProducto();
        producto.setStock(producto.getStock() + linea.getCantidad());
    }

    orden.setEstado(EstadoOrdenCompra.RECIBIDA);
    orden.setFechaRecepcion(LocalDate.now());
    return toDTO(orden);
}
```

El `@PostMapping("/{id}/recibir")` captura la excepción de transición, añade un `mensajeError` flash y vuelve al detalle. Una orden recibida dos veces no debe aumentar el inventario.

## Paso 9 — Detalle y acciones permitidas

### Venta

```html
<div th:each="linea : ${pedido.lineas}">
  <span th:text="${linea.referencia}"></span>
  <span th:text="${linea.cantidad}"></span>
  <span th:text="${#numbers.formatDecimal(linea.subtotal, 1, 2)}"></span>
</div>

<strong th:text="${#numbers.formatDecimal(pedido.total, 1, 2)}"></strong>

<form th:if="${pedido.estado.name() == 'BORRADOR'}"
      th:action="@{/pedidos/{id}/confirmar(id=${pedido.id})}" method="post">
  <button type="submit" class="btn btn-success">Confirmar pedido</button>
</form>
```

### Compra

```html
<form th:if="${orden.estado.name() == 'PENDIENTE'}"
      th:action="@{/compras/{id}/recibir(id=${orden.id})}" method="post">
  <button type="submit" class="btn btn-success">Recibir mercancía</button>
</form>
```

Los listados muestran número, fecha, cliente o proveedor, estado, total y enlace al detalle. El botón condiciona la experiencia, mientras el servicio vuelve a validar para impedir solicitudes manipuladas.

## Paso 10 — Excepciones de negocio

```java
public class StockInsuficienteException extends RuntimeException {
    public StockInsuficienteException(String referencia,
                                      int disponible, int solicitado) {
        super("Stock insuficiente para '" + referencia + "': disponible "
                + disponible + ", solicitado " + solicitado);
    }
}

public class TransicionEstadoInvalidaException extends RuntimeException {
    public TransicionEstadoInvalidaException(String mensaje) {
        super(mensaje);
    }
}
```

Los errores de campo se muestran junto al input con `BindingResult`. Los errores de acción, como stock insuficiente o doble recepción, se muestran con flash en el detalle. El servicio conserva la misma autoridad aunque un usuario invoque la URL directamente.

## Prueba funcional completa

1. Crear un producto activo con stock 5.
2. Abrir `/pedidos/nuevo` y crear un pedido de 3 unidades.
3. Comprobar que al crearlo el stock sigue siendo 5.
4. Confirmar el pedido y comprobar que pasa a 2.
5. Intentar confirmar otra vez: estado rechazado y stock sigue en 2.
6. Crear otro pedido de 3 unidades para producir stock insuficiente.
7. Confirmar y comprobar que ni el pedido ni el stock cambian.
8. Crear una orden de compra desde `/compras/nuevo` por 10 unidades.
9. Comprobar que al crearla el stock sigue en 2 y su estado es `PENDIENTE`.
10. Recibirla y comprobar que el stock pasa a 12 y el estado a `RECIBIDA`.
11. Intentar recibirla otra vez: no cambia el stock.
12. Revisar líneas, snapshots de precio, totales y fechas en los detalles.

## Criterios de aceptación

- Hay pedido y orden de compra con relaciones JPA bidireccionales.
- Ambos documentos se crean mediante formularios MVC, incluida la orden de compra.
- Los selectores emplean DTO de lectura y conservan selección tras un error.
- Los estados limitan las acciones tanto en la vista como en el servicio.
- La confirmación descuenta stock una sola vez y de forma atómica.
- La recepción incrementa stock una sola vez y de forma atómica.
- Las operaciones fallidas no dejan cambios parciales.
- Los listados muestran estado, total y enlace al detalle.
- El stock y los documentos se modifican exclusivamente mediante servicios.

## Entrega

- entidades y enums de compra y venta;
- repositorios y consultas completas;
- DTO de formularios y lectura;
- servicios transaccionales;
- controladores MVC de Pedidos y Compras;
- vistas de lista, formulario y detalle;
- acciones de confirmar y recibir;
- control de errores de validación y negocio;
- pruebas manuales documentadas.

## Ampliaciones posteriores

- varias líneas dinámicas;
- edición restringida mientras el documento está en borrador o pendiente;
- transición de pedido a `ENVIADO`;
- cancelaciones compensatorias;
- pruebas de integración de concurrencia y consistencia del stock.
