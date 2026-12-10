---
title: "Reto 5 alternativo — Compras y Ventas MVC"
description: "Operaciones comerciales con formularios Thymeleaf y control transaccional de stock."
---

## Objetivo

Completar el ciclo básico de entrada y salida de stock utilizando únicamente interfaces MVC.

## Entidades

### Ventas

- `Pedido`
- `LineaPedido`
- `EstadoPedido`

Estados mínimos:

```text
BORRADOR → CONFIRMADO → ENVIADO
```

### Compras

- `OrdenCompra`
- `LineaOrdenCompra`
- `EstadoOrdenCompra`

Estados mínimos:

```text
PENDIENTE → RECIBIDA
```

## Formularios

### Crear pedido

Campos mínimos:

- cliente;
- producto;
- cantidad;
- observaciones.

### Crear orden de compra

Campos mínimos:

- proveedor;
- producto;
- cantidad;
- precio;
- observaciones.

Los selectores se cargan con DTO de salida, nunca con información innecesaria de las entidades.

## Reglas de venta

Al confirmar un pedido:

1. comprobar que sigue en estado `BORRADOR`;
2. validar todo el stock;
3. descontar cantidades;
4. cambiar estado;
5. registrar fecha.

```java
@Transactional
public PedidoDTO confirmar(Long id) {
    // Validar antes de modificar.
    // Descontar productos.
    // Cambiar estado.
}
```

Si una sola línea no tiene stock, la operación completa se cancela.

## Reglas de compra

Al recibir una orden:

1. comprobar que sigue `PENDIENTE`;
2. sumar cantidades;
3. cambiar estado;
4. registrar fecha.

Una recepción repetida produce un conflicto de negocio y no modifica el stock.

## Vistas

Cada módulo dispone de:

- listado con estado;
- formulario de creación;
- detalle con líneas;
- acción POST para confirmar o recibir.

Las acciones se muestran únicamente cuando el estado lo permite.

## Excepciones de negocio

Ejemplos:

- `StockInsuficienteException`
- `TransicionEstadoInvalidaException`
- `OrdenYaProcesadaException`

En MVC se muestran como mensaje flash o error de formulario.

## Verificación

1. Crear producto con stock inicial.
2. Crear y confirmar una venta.
3. Comprobar que el stock disminuye una vez.
4. Intentar confirmar dos veces.
5. Crear y recibir una compra.
6. Comprobar que el stock aumenta una vez.
7. Intentar recibir dos veces.

## Entregable

- entidades y repositorios;
- DTO de operaciones;
- servicios transaccionales;
- controladores MVC;
- templates de compra y venta;
- control consistente del stock.
