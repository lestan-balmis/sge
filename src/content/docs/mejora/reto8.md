---
title: "Reto 8 alternativo — Seguridad"
description: "Aplicar Spring Security sobre Usuarios ya creados, protegiendo vistas y API."
---

## Objetivo

Utilizar las cuentas creadas en el Reto 7 para autenticar a las personas y autorizar su acceso.

## Requisitos previos

- entidad `Usuario`;
- roles;
- `Empleado` opcionalmente vinculado;
- repositorio de usuarios;
- aplicación MVC y API REST funcionando.

## Paso 1 — Contraseñas

Se utiliza BCrypt:

```java
@Bean
public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
}
```

Las contraseñas no se guardan ni se muestran en texto claro.

## Paso 2 — Cargar usuarios

`UserDetailsService` busca el usuario por `username` y construye sus autoridades.

```java
return User.withUsername(usuario.getUsername())
        .password(usuario.getPassword())
        .roles(usuario.getRol().name())
        .disabled(!usuario.isActivo())
        .build();
```

## Paso 3 — Login MVC

Se crea:

- página `/login`;
- formulario estándar;
- mensajes de credenciales incorrectas;
- logout con POST;
- redirección después del acceso.

La identidad se mantiene en una sesión HTTP.

## Paso 4 — Protección MVC

Ejemplo de política:

| Operación | Rol |
|---|---|
| consultar listados | usuario autenticado |
| crear o editar | `MANAGER` o `ADMIN` |
| eliminar | `ADMIN` |
| gestionar empleados | `ADMIN` o `MANAGER` |

`sec:authorize` adapta la presentación, pero no sustituye la autorización del servidor.

## Paso 5 — JWT para la API

Flujo:

1. la aplicación valida usuario y contraseña;
2. genera un token;
3. el cliente envía `Authorization: Bearer <token>`;
4. el filtro valida firma, expiración y usuario;
5. el controlador procesa la petición.

## Dos cadenas de seguridad

```java
@Order(1)
SecurityFilterChain apiSecurity(...) // /api/**

@Order(2)
SecurityFilterChain webSecurity(...) // /**
```

| Interfaz | Estado |
|---|---|
| MVC | Sesión HTTP |
| API | JWT sin sesión |

## Integración con Swagger

Swagger permite:

- definir el esquema Bearer;
- introducir el token una vez;
- reutilizarlo en las peticiones de prueba.

## Verificación

### MVC

1. Abrir una ruta protegida sin login.
2. Autenticarse.
3. Probar cada rol.
4. Comprobar que los botones no son la única protección.
5. Cerrar sesión.

### API

1. Solicitar un token.
2. Llamar a un endpoint protegido.
3. Comprobar 401 sin token.
4. Comprobar 403 con rol insuficiente.
5. Repetir con token válido.

## Entregable

- configuración dual;
- contraseñas BCrypt;
- login MVC;
- `UserDetailsService`;
- filtros y utilidad JWT;
- endpoint de autenticación;
- autorización en controladores;
- adaptación de templates;
- pruebas por rol.
