---
title: "UD6b: Compras y Ventas MVC"
description: "Relaciones JPA, estados, formularios y operaciones transaccionales para pedidos de venta y órdenes de compra."
---

### UD6b — Compras y Ventas MVC
**Módulo SGE · DAM · IES Doctor Balmis**

---

> **Herramientas:** Spring MVC, Thymeleaf, Bean Validation, JPA y transacciones  
> **Prerrequisito:** [UD6a — Formularios MVC y maestros](/sge/spring/ud6a)  
> **Objetivo:** Gestionar pedidos de venta y órdenes de compra con formularios, relaciones JPA, estados y actualización transaccional del stock.

---

## Índice

10. [Relaciones JPA: One-to-Many y Many-to-One](#10-relaciones-jpa-one-to-many-y-many-to-one)
11. [Estados y operaciones transaccionales](#11-estados-y-operaciones-transaccionales)
12. [Compras MVC: recibir una orden de compra](#12-compras-mvc-recibir-una-orden-de-compra)
13. [Ventas MVC: confirmar un pedido](#13-ventas-mvc-confirmar-un-pedido)
14. [🎯 PAUSA: Completar el **Reto 5**](#14-reto-5-compras-y-ventas-mvc)

---

## 10. Relaciones JPA: One-to-Many y Many-to-One

Las operaciones comerciales son agregados: un pedido o una orden de compra contiene líneas. La entidad con clave foránea declara `@ManyToOne`; el padre mantiene la colección bidireccional con `mappedBy`.

```java
@Entity
@Table(name = "pedidos")
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<LineaPedido> lineas = new ArrayList<>();

    public void agregarLinea(LineaPedido linea) {
        lineas.add(linea);
        linea.setPedido(this);
    }
}
```

La línea mantiene las dos asociaciones necesarias:

```java
@Entity
@Table(name = "lineas_pedido")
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
}
```

Las compras tienen la misma estructura cambiando `Cliente` por `Proveedor`, `Pedido` por `OrdenCompra` y `LineaPedido` por `LineaOrdenCompra`. El `mappedBy` señala siempre el campo de la entidad hija que posee la relación; evita que Hibernate cree una tabla intermedia no deseada.

### Cascada y borrado huérfano

`cascade = CascadeType.ALL` permite guardar un pedido y sus líneas en una única operación. `orphanRemoval = true` elimina una línea retirada de la colección. Esta cascada se usa entre documento y línea, no entre línea y producto: eliminar una línea jamás debe eliminar el producto maestro.

### Carga LAZY y servicios

Las relaciones se cargan de forma diferida para no consultar datos innecesarios. La conversión a DTO debe producirse dentro de `@Transactional(readOnly = true)` o mediante consultas que carguen las líneas. Así, las vistas reciben todos los datos necesarios sin provocar accesos a la sesión JPA ya cerrada.

### Snapshot de precios

Al crear una línea se copia el precio actual al documento:

```java
linea.setPrecioUnitario(producto.getPrecioVenta());
linea.setSubtotal(linea.getPrecioUnitario()
        .multiply(BigDecimal.valueOf(linea.getCantidad())));
```

En una orden de compra el precio se puede introducir como coste acordado con el proveedor. Guardar el precio en la línea conserva el documento histórico aunque el producto cambie más tarde.

## 11. Estados y operaciones transaccionales

Los estados evitan que una acción comercial se ejecute dos veces:

```text
Venta:   BORRADOR → CONFIRMADO → ENVIADO
Compra:  PENDIENTE → RECIBIDA
```

```java
public enum EstadoPedido { BORRADOR, CONFIRMADO, ENVIADO }
public enum EstadoOrdenCompra { PENDIENTE, RECIBIDA }
```

`@Transactional` agrupa la validación, la modificación del stock y el cambio de estado. Si una regla de negocio lanza una excepción antes de confirmar la transacción, la base de datos mantiene su estado anterior. La validación completa siempre se realiza **antes** de modificar productos.

Un selector comercial y los botones deben reflejar estos estados. Por ejemplo, «Confirmar» solo aparece en un borrador y «Recibir» solo en una orden pendiente. Ocultar un botón mejora la interfaz, pero el servicio vuelve a comprobar el estado porque es la frontera real de la regla de negocio.

## 12. Compras MVC: recibir una orden de compra

### Crear la orden

El formulario solicita proveedor, fecha, producto, cantidad, precio unitario y observaciones. En esta iteración se usa una única línea fija para centrarse en el flujo completo sin JavaScript dinámico.

```java
@GetMapping("/nuevo")
public String nuevo(Model model) {
    model.addAttribute("ordenForm", new OrdenCompraFormDTO());
    cargarSelectores(model);
    return "ordenes-compra/formulario";
}

@PostMapping("/nuevo")
public String crear(@Valid @ModelAttribute("ordenForm") OrdenCompraFormDTO form,
                    BindingResult br, Model model, RedirectAttributes ra) {
    if (br.hasErrors()) {
        cargarSelectores(model);
        return "ordenes-compra/formulario";
    }
    try {
        OrdenCompraDTO orden = ordenCompraService.crear(form);
        ra.addFlashAttribute("mensajeExito", "Orden " + orden.numeroOrden() + " creada.");
        return "redirect:/compras/" + orden.id();
    } catch (ReglaNegocioException e) {
        br.reject("orden.invalida", e.getMessage());
        cargarSelectores(model);
        return "ordenes-compra/formulario";
    }
}
```

El servicio resuelve proveedor y producto, construye `LineaOrdenCompra`, copia el precio, calcula el total y asigna `PENDIENTE` dentro de una transacción. Guardar una entidad sin primero validar sus referencias produciría errores difíciles de presentar; por eso el servicio traduce esos casos a excepciones de negocio.

### Recibir y aumentar stock

```java
@Transactional
public OrdenCompraDTO recibir(Long id) {
    OrdenCompra orden = obtenerEntidad(id);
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

El aumento se ejecuta una sola vez porque una segunda recepción incumple el estado. No es necesario volver a cargar los productos mediante el repositorio para guardar cada uno: al estar asociados a un contexto transaccional, el `dirty checking` detecta los cambios. El repositorio del documento se guarda si se prefiere hacer explícita esa operación.

## 13. Ventas MVC: confirmar un pedido

### Crear el pedido

El formulario simplificado contiene cliente, producto, cantidad y observaciones. El pedido nace en `BORRADOR`; en ese estado todavía no cambia el inventario. El detalle muestra las líneas, sus precios, el total y la acción de confirmar.

```java
@PostMapping("/{id}/confirmar")
public String confirmar(@PathVariable Long id, RedirectAttributes ra) {
    try {
        PedidoDTO pedido = pedidoService.confirmar(id);
        ra.addFlashAttribute("mensajeExito", "Pedido " + pedido.numeroPedido() + " confirmado.");
    } catch (StockInsuficienteException e) {
        ra.addFlashAttribute("mensajeError", e.getMessage());
    } catch (TransicionEstadoInvalidaException e) {
        ra.addFlashAttribute("mensajeError", e.getMessage());
    }
    return "redirect:/pedidos/" + id;
}
```

### Confirmación en dos fases

```java
@Transactional
public PedidoDTO confirmar(Long id) {
    Pedido pedido = obtenerEntidadConLineas(id);
    if (pedido.getEstado() != EstadoPedido.BORRADOR) {
        throw new TransicionEstadoInvalidaException(
            "Solo se puede confirmar un pedido borrador");
    }

    // 1. Validar todas las líneas sin modificar stock.
    for (LineaPedido linea : pedido.getLineas()) {
        Producto producto = linea.getProducto();
        if (producto.getStock() < linea.getCantidad()) {
            throw new StockInsuficienteException(producto.getReferencia(),
                    producto.getStock(), linea.getCantidad());
        }
    }

    // 2. Solo ahora descontar y cambiar el estado.
    for (LineaPedido linea : pedido.getLineas()) {
        Producto producto = linea.getProducto();
        producto.setStock(producto.getStock() - linea.getCantidad());
    }
    pedido.setEstado(EstadoPedido.CONFIRMADO);
    pedido.setFechaConfirmacion(LocalDate.now());
    return toDTO(pedido);
}
```

Separar ambas fases es esencial. Si el primer producto tiene stock pero el segundo no, no se descuenta ninguno. La transacción también evita resultados parciales ante otro fallo inesperado.

El botón de envío pertenece al siguiente estado del ciclo. En esta unidad puede mostrarse deshabilitado o simplemente reservarse para la ampliación, pero la transición `BORRADOR → CONFIRMADO` debe estar plenamente implementada.

## 14. 🎯 PAUSA: Completar el Reto 5

Al terminar los maestros, se añaden las dos operaciones comerciales utilizando el mismo patrón de controladores y formularios, pero con entidades relacionadas y servicios transaccionales.

> **[→ Ir al Reto 5: Compras y Ventas MVC](/sge/retos/reto5)**
>
> - Modelo JPA de `Pedido`/`LineaPedido` y `OrdenCompra`/`LineaOrdenCompra`.
> - Formularios MVC de una línea para crear pedidos y órdenes de compra.
> - Selectores basados en DTO de lectura.
> - Detalles con líneas, totales, estados y acciones permitidas.
> - Confirmación de ventas que descuenta stock y recepción de compras que lo incrementa.
> - Repeticiones bloqueadas por estado.

## Verificación final

1. Crear, editar y eliminar un producto, un proveedor y un cliente.
2. Introducir datos inválidos y comprobar que el formulario conserva los valores.
3. Crear un pedido borrador y confirmar que el stock baja.
4. Confirmar el mismo pedido otra vez y comprobar que el stock no cambia.
5. Crear una orden de compra desde el formulario y recibirla.
6. Recibir la orden otra vez y comprobar que el stock no cambia.
7. Revisar que todos los enlaces, estados y totales se calculan desde DTO.
