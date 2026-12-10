---
title: "Reto 6 alternativo — API REST y Swagger"
description: "Exponer como API los servicios de Clientes, Productos, Proveedores, Ventas y Compras."
---

## Objetivo

Añadir una segunda interfaz al mini ERP-CRM sin duplicar la lógica de negocio.

## Arquitectura

```text
MVC       ─┐
REST      ─┼── Service ── Repository
Swagger   ─┘
```

Los controladores REST no llaman a repositorios.

## Recursos mínimos

| Recurso | Operaciones |
|---|---|
| `/api/clientes` | CRUD |
| `/api/productos` | CRUD |
| `/api/proveedores` | CRUD |
| `/api/pedidos` | Listar, crear, consultar y confirmar |
| `/api/ordenes-compra` | Listar, crear, consultar y recibir |

## DTO

Se reutilizan los DTO de MVC:

- entrada mutable;
- salida mediante `record`;
- mismas anotaciones de Bean Validation;
- mismas reglas del servicio.

La diferencia está únicamente en la forma de entrada:

```java
@RequestBody ProductoRequestDTO request
```

## Respuestas HTTP

| Operación | Código |
|---|---:|
| GET | 200 |
| POST | 201 |
| PUT | 200 |
| DELETE | 204 |
| Dato inválido | 400 |
| No encontrado | 404 |
| Conflicto | 409 |
| Stock insuficiente | 422 |

## Manejo global de errores

`@RestControllerAdvice` convierte las excepciones en una respuesta homogénea:

```json
{
  "timestamp": "2027-02-01T10:00:00",
  "status": 409,
  "error": "Conflict",
  "mensaje": "Ya existe un producto con esa referencia"
}
```

No se usa este manejador para volver a formularios Thymeleaf. MVC mantiene `BindingResult` y `rejectValue`.

## Swagger/OpenAPI

Se añade SpringDoc:

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
</dependency>
```

Documentar con:

- `@Tag`;
- `@Operation`;
- `@ApiResponse`;
- descripciones de DTO;
- ejemplos cuando ayuden a comprender la entrada.

## Pruebas

Para cada recurso:

1. listar;
2. crear;
3. consultar por ID;
4. provocar un 404;
5. provocar un error de validación;
6. actualizar;
7. eliminar;
8. probar la operación comercial correspondiente.

## Entregable

- controladores REST;
- DTO compartidos;
- manejador global;
- documentación Swagger;
- colección de pruebas con Postman o curl;
- ninguna lógica de negocio duplicada.
