---
title: "Secuencia didáctica propuesta"
description: "Orden completo de unidades y retos para construir el mini ERP-CRM por incrementos."
---

## Visión general

```text
Modelo y JPA
    ↓
MVC de consultas
    ↓
Servicios + DTO
    ↓
MVC de alta, edición y baja
    ↓
Operaciones de Compras y Ventas
    ↓
API REST + Swagger
    ↓
Empleados + Usuarios
    ↓
Seguridad
    ↓
Dashboard y ampliaciones
```

## Correspondencia de unidades

| Fase | Contenido | Unidad propuesta |
|---|---|---|
| Arquitectura | Servicios, DTO y validación | [UD5c](/sge/mejora/ud5c) |
| CRUD web | Productos, Clientes y Proveedores | [Reto 4](/sge/mejora/reto4) |
| Operaciones MVC | Compras y Ventas | [Reto 5](/sge/mejora/reto5) |
| Integración | API REST, errores y Swagger | [Reto 6](/sge/mejora/reto6) |
| Identidades | Empleados y Usuarios | [Reto 7](/sge/mejora/reto7) |
| Protección | Seguridad MVC y JWT | [Reto 8](/sge/mejora/reto8) |

## UD5c revisada

Se conserva en ella:

- DTO de entrada y salida;
- Bean Validation;
- capa de servicio;
- excepciones de dominio;
- conversión Entity–DTO;
- validación de formularios.

Se desplazan a la fase REST:

- `@RestController`;
- `@RequestBody`;
- `ResponseEntity`;
- `MethodArgumentNotValidException`;
- `@RestControllerAdvice`;
- Swagger/OpenAPI.

## Requisitos previos de cada reto

| Reto | Necesita previamente |
|---|---|
| Reto 4 | Entidades, repositorios, listados Thymeleaf, servicios y DTO |
| Reto 5 | CRUD MVC de Productos, Clientes y Proveedores |
| Reto 6 | Servicios y operaciones MVC ya probados |
| Reto 7 | Dominio de negocio funcional y arquitectura por capas |
| Reto 8 | Entidad `Usuario`, repositorio y datos iniciales |

## Diferencias con la secuencia actual

1. Productos, Clientes y Proveedores se gestionan por MVC antes de exponer una API.
2. Compras también dispone de formularios; la creación no depende de Swagger.
3. La API se presenta como una segunda interfaz sobre servicios existentes.
4. Empleados y Usuarios se crean conjuntamente.
5. Seguridad se desplaza después de Usuarios.
6. El dashboard se convierte en ampliación porque no es imprescindible para comprender MVC, REST ni Seguridad.

## Política de migración

La propuesta puede mantenerse primero completa en `mejora/`. Cuando sea aprobada:

1. revisar enlaces e imágenes;
2. adaptar proyectos base de cada reto;
3. validar todas las operaciones;
4. migrar por fases los materiales actuales;
5. ocultar o archivar la sección de propuesta.
