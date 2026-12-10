---
title: "Arquitectura del mini ERP-CRM"
description: "Arquitectura por capas y criterio para compartir servicios, DTO, MVC y REST."
---

## Capas del proyecto

```text
Navegador / Postman / Swagger
           │
           ├── @Controller + Thymeleaf
           │
           └── @RestController + JSON
                    │
                 @Service
                    │
              JpaRepository
                    │
                    BD
```

| Capa | Responsabilidad |
|---|---|
| `entity` | Representa el modelo persistido |
| `repository` | Consulta y persiste entidades |
| `service` | Aplica reglas de negocio y transacciones |
| `dto` | Define datos de entrada y salida |
| `controller` | Atiende las peticiones MVC |
| `controller.rest` | Atiende las peticiones de la API |
| `templates` | Presenta formularios y listados HTML |

## DTO compartidos

MVC y REST deben compartir los mismos DTO cuando representen la misma operación.

### DTO de entrada

Debe ser mutable para que Thymeleaf pueda enlazar campos:

```java
@Data
public class ProductoRequestDTO {
    @NotBlank
    private String referencia;

    @NotBlank
    private String descripcion;

    @NotNull @PositiveOrZero
    private BigDecimal precioVenta;
}
```

El mismo DTO funciona con:

```java
@ModelAttribute("productoForm")
```

o con:

```java
@RequestBody
```

### DTO de salida

Puede utilizarse un `record`:

```java
public record ProductoDTO(
        Long id,
        String referencia,
        String descripcion,
        BigDecimal precioVenta,
        Integer stock
) {}
```

La vista no necesita recibir una entidad JPA y la API tampoco.

## Responsabilidad de los controladores

### Controlador MVC

- carga opciones del formulario;
- enlaza `@ModelAttribute`;
- gestiona `BindingResult`;
- devuelve nombre de vista o `redirect:`;
- convierte errores de negocio en errores de campo o mensajes flash.

### Controlador REST

- recibe `@RequestBody`;
- llama al mismo servicio;
- devuelve el código HTTP correcto;
- deja los errores JSON al manejador global.

## Reglas de negocio

Las validaciones empresariales se ubican en los servicios:

- email o código duplicado;
- cliente, producto o proveedor inexistente;
- stock insuficiente;
- transición de estado no permitida;
- nombre de usuario duplicado;
- recepción o confirmación repetida.

Las anotaciones de Bean Validation comprueban formato. No sustituyen las reglas de negocio.

## Transacciones

Las operaciones que modifican varias entidades deben ser atómicas:

```java
@Transactional
public PedidoDTO confirmar(Long id) {
    // Validar todo el stock.
    // Descontar todos los productos.
    // Cambiar el estado.
}
```

Si una línea no puede confirmarse, no debe persistirse ningún cambio parcial.

## Errores

Una misma excepción puede tener dos representaciones:

| Contexto | Tratamiento |
|---|---|
| MVC | `BindingResult.rejectValue(...)` o mensaje flash |
| REST | `ProblemDetail`, `ResponseEntity` o JSON homogéneo mediante `@RestControllerAdvice` |

## Incorporación progresiva de Seguridad

Durante las fases MVC y REST el proyecto puede funcionar sin seguridad. Después:

1. se crean `Usuario` y `Empleado`;
2. se cifran las contraseñas con BCrypt;
3. se configura la autenticación;
4. se protege MVC mediante sesión;
5. se protege REST mediante JWT;
6. se ajusta la interfaz con `sec:authorize`.
