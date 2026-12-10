---
title: "Propuesta de mejora — Mini ERP-CRM"
description: "Secuencia alternativa para construir el ERP Balmis con MVC, REST, usuarios y seguridad, sin modificar todavía los materiales actuales."
---

## Objetivo de esta sección

Esta sección conserva el diseño alternativo con el que se ha reordenado el itinerario principal. Permite comparar las decisiones adoptadas con los materiales detallados que ahora se encuentran en `spring/` y `retos/`.

Odoo se utiliza como **referencia funcional** para comprender qué hace un ERP-CRM, pero el desarrollo se adapta a Spring Boot y al alcance de un proyecto educativo.

## Idea central

El proyecto se construye en este orden:

1. **MVC con Thymeleaf** para introducir y gestionar datos.
2. **Compras y Ventas mediante MVC**, incluyendo operaciones comerciales y stock.
3. **API REST con Swagger** sobre los módulos ya construidos.
4. **Empleados y Usuarios** como modelos relacionados.
5. **Seguridad** utilizando esas cuentas de usuario.
6. Funcionalidades de ampliación, como el dashboard.

```text
Entidad JPA
    ↓
Repository
    ↓
Service
    ↓
DTO
    ├── Controller MVC + Thymeleaf
    └── RestController + JSON + Swagger
```

## Por qué se propone este orden

- El alumnado aprende primero a introducir datos desde el navegador.
- No tiene que comprender MVC y REST simultáneamente.
- Los DTO y los servicios se convierten en una arquitectura común.
- La API REST se añade cuando el dominio ya está construido y funciona.
- `Empleado` y `Usuario` se estudian juntos porque representan conceptos relacionados, pero distintos.
- Spring Security se introduce al final, cuando ya existen usuarios reales que autenticar.

## Documentos de la propuesta

| Documento | Finalidad |
|---|---|
| [Alcance educativo](/sge/mejora/alcance) | Define qué se imita de Odoo y qué se simplifica |
| [Arquitectura](/sge/mejora/arquitectura) | Fija las capas, DTO, MVC, REST y seguridad |
| [Secuencia didáctica](/sge/mejora/secuencia) | Ordena unidades, retos y dependencias |
| [UD5c mejorada](/sge/mejora/ud5c) | DTO, validación y servicios para MVC |
| [UD6 alternativa](/sge/mejora/ud6) | Formularios, Compras y Ventas MVC |
| [UD7 alternativa](/sge/mejora/ud7) | REST, Swagger, Empleados, Usuarios y Seguridad |
| [Reto 4 alternativo](/sge/mejora/reto4) | Productos, Proveedores y Clientes MVC |
| [Reto 5 alternativo](/sge/mejora/reto5) | Compras y Ventas MVC |
| [Reto 6 alternativo](/sge/mejora/reto6) | API REST y Swagger |
| [Reto 7 alternativo](/sge/mejora/reto7) | Empleados y Usuarios |
| [Reto 8 alternativo](/sge/mejora/reto8) | Seguridad para MVC y API |

> **Estado:** propuesta aplicada al itinerario principal. Estos documentos se conservan como guía de decisión y trazabilidad del rediseño; los materiales desarrollados para impartir el curso están en `spring/` y `retos/`.
