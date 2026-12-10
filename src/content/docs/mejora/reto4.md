---
title: "Reto 4 alternativo — Maestros MVC"
description: "CRUD completo mediante Thymeleaf para Productos, Proveedores y Clientes."
---

## Objetivo

Construir la base del mini ERP-CRM permitiendo gestionar los tres maestros principales desde el navegador.

## Punto de partida

El proyecto ya dispone de entidades, repositorios, listados y la arquitectura de [UD5c mejorada](/sge/mejora/ud5c).

## Módulos

| Módulo | DTO de entrada | DTO de salida |
|---|---|---|
| Clientes | `ClienteRequestDTO` | `ClienteDTO` |
| Productos | `ProductoRequestDTO` | `ProductoDTO` |
| Proveedores | `ProveedorRequestDTO` | `ProveedorDTO` |

No se crean controladores REST ni Swagger en este reto.

## Trabajo por módulo

Para cada módulo:

1. completar `Service`;
2. crear formulario compartido de alta y edición;
3. implementar validación;
4. crear vista de confirmación de baja;
5. aplicar POST-Redirect-GET;
6. mostrar mensajes flash;
7. traducir errores de negocio al formulario.

## Endpoints MVC

```text
GET  /{modulo}
GET  /{modulo}/nuevo
POST /{modulo}/nuevo
GET  /{modulo}/{id}/editar
POST /{modulo}/{id}/editar
GET  /{modulo}/{id}/eliminar
POST /{modulo}/{id}/eliminar
```

## Validaciones mínimas

### Clientes

- código obligatorio y único;
- nombre obligatorio;
- email con formato válido y único.

### Productos

- referencia obligatoria y única;
- descripción obligatoria;
- precio mayor o igual que cero;
- stock mayor o igual que cero.

### Proveedores

- código obligatorio y único;
- nombre obligatorio;
- email con formato válido y único.

## Criterio de reutilización

Los controladores MVC llaman a servicios. Por ejemplo:

```java
productoService.crear(request);
productoService.actualizar(id, request);
productoService.eliminar(id);
```

Los repositorios no se inyectan en los controladores.

## Verificación

1. Crear cada tipo de registro.
2. Intentar introducir datos inválidos.
3. Comprobar que se conservan los valores introducidos.
4. Editar un registro.
5. Intentar duplicar un código o email.
6. Confirmar la eliminación.
7. Recargar después de una operación POST.

## Entregable

- servicios y DTO;
- controladores MVC;
- templates de lista, formulario y eliminación;
- mensajes de error y éxito;
- estructura coherente para los tres módulos.
