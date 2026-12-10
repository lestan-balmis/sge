---
title: "UD7 — Propuesta: API, identidad y seguridad"
description: "REST y Swagger sobre módulos existentes; después Empleados, Usuarios y Spring Security."
---

## Objetivo

Completar el mini ERP-CRM añadiendo una interfaz API reutilizable y protegiendo tanto MVC como REST.

## Bloque 1 — API REST

Se construyen controladores REST para:

- Productos.
- Clientes.
- Proveedores.
- Pedidos de venta.
- Órdenes de compra.

La API no duplica la lógica. Utiliza los servicios creados para MVC.

```text
Controller MVC ─┐
                ├── Service ── Repository ── BD
RestController ─┘
```

## DTO en REST

Ahora se reutilizan los DTO ya conocidos:

```java
@PostMapping
public ResponseEntity<ProductoDTO> crear(
        @Valid @RequestBody ProductoRequestDTO request) {
    return ResponseEntity.status(HttpStatus.CREATED)
            .body(productoService.crear(request));
}
```

No se enseña una segunda familia de DTO.

## Errores HTTP

| Situación | Código |
|---|---:|
| Recurso creado | 201 |
| Recurso no encontrado | 404 |
| Datos inválidos | 400 |
| Conflicto de negocio | 409 |
| Stock insuficiente | 422 |
| Operación sin contenido | 204 |

`@RestControllerAdvice` transforma excepciones de dominio en respuestas JSON.

## Swagger/OpenAPI

SpringDoc documenta:

- recursos;
- operaciones;
- DTO;
- códigos de respuesta;
- ejemplos;
- seguridad JWT.

Swagger se introduce como herramienta para explorar una API ya construida, no como sustituto del formulario MVC.

## Bloque 2 — Empleados y Usuarios

Se crean juntas dos entidades relacionadas:

```text
Empleado ───── 0..1 Usuario
```

### Empleado

- número;
- nombre;
- apellidos;
- email laboral;
- cargo;
- departamento;
- fecha de incorporación;
- estado.

### Usuario

- nombre de usuario;
- contraseña;
- rol;
- estado activo.

El formulario de empleado puede crear o vincular una cuenta. La relación es opcional para mantener flexibilidad.

## Bloque 3 — Seguridad

Solo después de disponer de usuarios se introduce:

- BCrypt;
- `UserDetailsService`;
- autenticación;
- autorización;
- roles;
- sesión HTTP para MVC;
- JWT para `/api/**`;
- `sec:authorize`.

## Dos cadenas de seguridad

```text
/api/**  → JWT stateless
/**      → sesión HTTP y formulario de login
```

Ambas cadenas:

- consultan el mismo `UsuarioRepository`;
- usan el mismo `PasswordEncoder`;
- comparten roles;
- aplican políticas de acceso diferentes.

## Progresión de responsabilidades

1. La aplicación funciona sin seguridad.
2. Se crea el modelo de identidad.
3. Se valida el login.
4. Se protegen rutas MVC.
5. Se protegen rutas API.
6. Se adapta la interfaz a los roles.

## Retos asociados

- [Reto 6 — API REST y Swagger](/sge/mejora/reto6)
- [Reto 7 — Empleados y Usuarios](/sge/mejora/reto7)
- [Reto 8 — Seguridad](/sge/mejora/reto8)
