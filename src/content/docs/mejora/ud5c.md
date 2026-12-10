---
title: "UD5c — Propuesta: Servicios, DTO y validación para MVC"
description: "Versión alternativa de UD5c centrada en formularios MVC; REST, manejo JSON y Swagger se estudian posteriormente."
---

## Objetivo

Construir una arquitectura por capas en la que los controladores MVC dejen de acceder directamente al repositorio. Los datos de los formularios se recibirán mediante DTO, se validarán con Bean Validation y se procesarán en la capa de servicio.

> REST, `@RestController`, errores JSON y Swagger no forman parte de esta introducción. Se añadirán después como una segunda interfaz sobre los mismos servicios.

## Índice

1. [Problema de devolver entidades JPA](#1-problema-de-devolver-entidades-jpa)
2. [La capa de servicio](#2-la-capa-de-servicio)
3. [DTO de entrada](#3-dto-de-entrada)
4. [DTO de salida](#4-dto-de-salida)
5. [Bean Validation](#5-bean-validation)
6. [Formulario con Thymeleaf](#6-formulario-con-thymeleaf)
7. [Controlador MVC](#7-controlador-mvc)
8. [Errores de negocio](#8-errores-de-negocio)
9. [Conversión Entity–DTO](#9-conversión-entitydto)
10. [Preparación para REST](#10-preparación-para-rest)

## 1. Problema de devolver entidades JPA

Una entidad JPA representa cómo se guarda la información. No tiene por qué representar qué datos necesita una pantalla o una petición externa.

Entregar la entidad directamente produce varios riesgos:

- se mezclan persistencia y presentación;
- pueden exponerse campos internos;
- las relaciones pueden provocar serialización recursiva;
- el formulario queda acoplado a la estructura de la base de datos;
- cualquier cambio de entidad obliga a cambiar la vista.

```text
Controller MVC → DTO → Service → Entity → Repository
```

## 2. La capa de servicio

El servicio concentra las reglas del negocio:

```java
@Service
public class ClienteService {

    private final ClienteRepository clienteRepository;

    public ClienteService(ClienteRepository clienteRepository) {
        this.clienteRepository = clienteRepository;
    }

    public List<ClienteDTO> listarTodos() {
        return clienteRepository.findAll().stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional
    public ClienteDTO crear(ClienteRequestDTO request) {
        validarEmailUnico(request.getEmail(), null);

        Cliente cliente = new Cliente();
        aplicarCambios(cliente, request);
        cliente.setFechaAlta(LocalDate.now());

        return toDTO(clienteRepository.save(cliente));
    }
}
```

El controlador decide cómo entra o sale HTTP, pero no contiene reglas como “el email debe ser único”.

### ¿Qué hace `@Transactional`?

`@Transactional` indica a Spring que todas las operaciones de base de datos realizadas por el método forman una única **transacción**.

Una transacción sigue el principio de “todo o nada”:

- si el método termina correctamente, Spring confirma todos los cambios;
- si se produce un error no controlado, Spring deshace los cambios realizados durante el método.

```java
import org.springframework.transaction.annotation.Transactional;

@Transactional
public ClienteDTO crear(ClienteRequestDTO request) {
    validarEmailUnico(request.getEmail(), null);
    Cliente cliente = construirEntidad(request);
    return toDTO(clienteRepository.save(cliente));
}
```

En este primer caso solo se guarda un cliente, pero la anotación también establece un patrón que será imprescindible al modificar varias entidades. Por ejemplo, al confirmar un pedido habrá que descontar el stock de varios productos y cambiar el estado del pedido dentro de la misma transacción. Si una operación falla, ninguna modificación debe quedar guardada parcialmente.

Por defecto, Spring revierte la transacción ante una `RuntimeException` o un `Error`. Las excepciones propias de negocio utilizadas en el proyecto heredarán de `RuntimeException`.

Las consultas que no modifican datos no necesitan `@Transactional`. Más adelante se podrá utilizar `@Transactional(readOnly = true)` para declarar explícitamente que una operación solo realiza lecturas.

## 3. DTO de entrada

Un DTO de entrada representa los datos que el usuario puede enviar.

Para MVC debe ser mutable:

```java
@Data
public class ClienteRequestDTO {

    @NotBlank(message = "El código es obligatorio")
    @Size(max = 20)
    private String codigoCliente;

    @NotBlank(message = "El nombre es obligatorio")
    @Size(max = 100)
    private String nombre;

    @NotBlank(message = "El email es obligatorio")
    @Email(message = "El email no es válido")
    private String email;

    @Size(max = 20)
    private String telefono;

    @NotNull(message = "Selecciona un tipo")
    private TipoCliente tipoCliente;
}
```

`@Data` genera constructor vacío, getters y setters, necesarios para enlazar el formulario.

## 4. DTO de salida

El DTO de salida decide qué datos muestra la aplicación:

```java
public record ClienteDTO(
        Long id,
        String codigoCliente,
        String nombre,
        String email,
        String telefono,
        TipoCliente tipoCliente,
        LocalDate fechaAlta
) {}
```

Un `record` es adecuado porque representa una respuesta que no se modifica.

## 5. Bean Validation

La dependencia necesaria es:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-validation</artifactId>
</dependency>
```

Anotaciones habituales:

| Anotación | Uso |
|---|---|
| `@NotNull` | El valor no puede ser nulo |
| `@NotBlank` | Texto obligatorio, no solo espacios |
| `@NotEmpty` | Colección o texto no vacío |
| `@Email` | Formato de email |
| `@Size` | Longitud o tamaño |
| `@Min`, `@Max` | Límites numéricos |
| `@Positive` | Mayor que cero |
| `@PositiveOrZero` | Cero o mayor |

Bean Validation comprueba el formato de los datos. Las reglas que necesitan consultar la base de datos permanecen en el servicio.

## 6. Formulario con Thymeleaf

```html
<form th:action="@{/clientes/nuevo}"
      th:object="${clienteForm}"
      method="post">

    <input id="codigoCliente"
           class="form-control"
           th:field="*{codigoCliente}"
           th:classappend="${#fields.hasErrors('codigoCliente')} ? 'is-invalid'">
    <div class="invalid-feedback"
         th:errors="*{codigoCliente}"></div>

    <input id="nombre"
           class="form-control"
           th:field="*{nombre}"
           th:classappend="${#fields.hasErrors('nombre')} ? 'is-invalid'">
    <div class="invalid-feedback"
         th:errors="*{nombre}"></div>

    <button type="submit">Guardar</button>
</form>
```

`th:field` conecta el campo HTML con una propiedad Java. Si hay errores, el formulario conserva los valores introducidos.

## 7. Controlador MVC

```java
@Controller
@RequestMapping("/clientes")
public class ClienteController {

    private final ClienteService clienteService;

    public ClienteController(ClienteService clienteService) {
        this.clienteService = clienteService;
    }

    @GetMapping
    public String listar(Model model) {
        model.addAttribute("clientes", clienteService.listarTodos());
        return "clientes/lista";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model model) {
        model.addAttribute("clienteForm", new ClienteRequestDTO());
        model.addAttribute("tipos", TipoCliente.values());
        return "clientes/formulario";
    }

    @PostMapping("/nuevo")
    public String crear(
            @Valid @ModelAttribute("clienteForm") ClienteRequestDTO request,
            BindingResult result,
            Model model,
            RedirectAttributes redirect) {

        if (result.hasErrors()) {
            model.addAttribute("tipos", TipoCliente.values());
            return "clientes/formulario";
        }

        try {
            clienteService.crear(request);
        } catch (EmailDuplicadoException ex) {
            result.rejectValue("email", "cliente.email.duplicado", ex.getMessage());
            model.addAttribute("tipos", TipoCliente.values());
            return "clientes/formulario";
        }

        redirect.addFlashAttribute("mensajeExito", "Cliente creado correctamente");
        return "redirect:/clientes";
    }
}
```

`BindingResult` debe aparecer inmediatamente después del parámetro marcado con `@Valid`.

## 8. Errores de negocio

Ejemplo:

```java
public class EmailDuplicadoException extends RuntimeException {
    public EmailDuplicadoException(String email) {
        super("Ya existe un registro con el email " + email);
    }
}
```

El servicio lanza la excepción:

```java
private void validarEmailUnico(String email, Long idActual) {
    clienteRepository.findByEmail(email)
            .filter(cliente -> !cliente.getId().equals(idActual))
            .ifPresent(cliente -> {
                throw new EmailDuplicadoException(email);
            });
}
```

En MVC, el controlador asocia el error al campo correspondiente mediante `rejectValue`.

## 9. Conversión Entity–DTO

La conversión puede mantenerse explícita mientras el proyecto es educativo:

```java
private ClienteDTO toDTO(Cliente cliente) {
    return new ClienteDTO(
            cliente.getId(),
            cliente.getCodigoCliente(),
            cliente.getNombre(),
            cliente.getEmail(),
            cliente.getTelefono(),
            cliente.getTipoCliente(),
            cliente.getFechaAlta()
    );
}

private void aplicarCambios(Cliente cliente, ClienteRequestDTO request) {
    cliente.setCodigoCliente(request.getCodigoCliente());
    cliente.setNombre(request.getNombre());
    cliente.setEmail(request.getEmail());
    cliente.setTelefono(request.getTelefono());
    cliente.setTipoCliente(request.getTipoCliente());
}
```

No se introduce todavía una librería de mapeo automático.

## 10. Preparación para REST

Al finalizar esta unidad, el proyecto dispone de:

- entidades JPA;
- repositorios;
- servicios;
- DTO de entrada mutables;
- DTO de salida;
- validaciones;
- formularios MVC;
- excepciones de dominio.

Más adelante, la API REST reutilizará esta base:

```java
@PostMapping
public ResponseEntity<ClienteDTO> crear(
        @Valid @RequestBody ClienteRequestDTO request) {
    return ResponseEntity.status(HttpStatus.CREATED)
            .body(clienteService.crear(request));
}
```

En esa fase se estudiarán por separado:

- `@RestController`;
- `@RequestBody`;
- códigos HTTP;
- JSON;
- `@RestControllerAdvice`;
- Postman;
- Swagger/OpenAPI.

## Resumen

| Elemento | Decisión didáctica |
|---|---|
| DTO de entrada | Clase mutable compartida por MVC y futuro REST |
| DTO de salida | `record`, sin lógica de modificación |
| Validación de formato | Bean Validation |
| Regla de negocio | Servicio |
| Error en formulario | `BindingResult` |
| Persistencia | Entidad y repositorio |
| API REST y Swagger | Fase posterior |
