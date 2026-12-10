---
title: "UD6 — Propuesta: Aplicaciones MVC completas"
description: "Formularios CRUD de maestros y operaciones MVC para Ventas y Compras."
---

## Objetivo

Completar la interfaz HTML del mini ERP-CRM mediante formularios Thymeleaf. El alumnado gestionará maestros y documentos comerciales desde el navegador, sin utilizar todavía API REST ni Swagger.

## Bloque 1 — CRUD de maestros

Aplicar el mismo patrón a:

- Productos.
- Proveedores.
- Clientes.

Cada módulo debe disponer de:

| Operación | Interfaz |
|---|---|
| Listar | Tabla Thymeleaf |
| Crear | Formulario nuevo |
| Editar | Formulario reutilizado |
| Eliminar | Página de confirmación |

Se utilizarán:

- DTO de entrada;
- `@Valid`;
- `BindingResult`;
- `th:field`;
- `th:errors`;
- POST-Redirect-GET;
- `RedirectAttributes`.

## Bloque 2 — Relaciones de negocio

Las compras y ventas requieren relaciones entre entidades:

```text
Cliente 1 ─── N Pedido
Pedido  1 ─── N LineaPedido
LineaPedido N ─── 1 Producto

Proveedor 1 ─── N OrdenCompra
OrdenCompra 1 ─── N LineaOrdenCompra
LineaOrdenCompra N ─── 1 Producto
```

Se introducen de forma explícita:

- `@ManyToOne`;
- `@OneToMany`;
- cascada controlada;
- `orphanRemoval`;
- carga `LAZY`;
- transacciones.

## Bloque 3 — Ventas MVC

Flujo simplificado:

```text
BORRADOR → CONFIRMADO → ENVIADO
```

La confirmación:

1. valida el stock de todas las líneas;
2. descuenta cada producto;
3. cambia el pedido a `CONFIRMADO`;
4. registra la fecha;
5. se ejecuta dentro de una transacción.

El formulario inicial puede simplificarse a una línea de producto. La ampliación a varias líneas será un ejercicio posterior.

## Bloque 4 — Compras MVC

Flujo simplificado:

```text
PENDIENTE → RECIBIDA
```

La recepción:

1. comprueba que la orden está pendiente;
2. recorre sus líneas;
3. incrementa el stock;
4. cambia la orden a `RECIBIDA`;
5. se ejecuta dentro de una transacción.

La orden de compra se crea mediante un formulario MVC. No depende de Postman ni de Swagger.

## Formularios comerciales

Un formulario de pedido necesita:

- cliente;
- fecha;
- producto;
- cantidad;
- observaciones.

Un formulario de orden de compra necesita:

- proveedor;
- fecha;
- producto;
- cantidad;
- precio;
- observaciones.

Los listados muestran el estado, los totales y las acciones permitidas.

## Patrón común

```text
GET /pedidos/nuevo
    ↓
formulario HTML
    ↓
POST /pedidos/nuevo
    ↓
PedidoService.crear(...)
    ↓
redirect:/pedidos
```

## Fuera de alcance de esta unidad

- `@RestController`;
- JSON;
- Swagger;
- JWT;
- Spring Security;
- roles y `sec:authorize`.

Estas cuestiones se añaden cuando la interfaz MVC ya funciona de extremo a extremo.

## Retos asociados

- [Reto 4 — Maestros MVC](/sge/mejora/reto4)
- [Reto 5 — Compras y Ventas MVC](/sge/mejora/reto5)
