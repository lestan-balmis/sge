---
title: "UD5c: DTOs y arquitectura por capas"
description: "Arquitectura por capas con servicios, DTO compartidos, Bean Validation y formularios MVC. Base para el Reto 4."
---

> **Herramientas:** Spring MVC, Thymeleaf, Bean Validation, JPA  
> **Prerrequisitos:** [UD4 — JPA y repositorios](/sge/spring/ud4) y [UD5a — Spring MVC y Thymeleaf](/sge/spring/ud5a)  
> **Objetivo:** Separar presentación, negocio y persistencia mediante servicios, DTO y validación, preparando formularios MVC reutilizables.

---

## Índice

10. [El ciclo completo de una petición MVC](#10-el-ciclo-completo-de-una-petición-mvc)
11. [Rutas, `GET` y `POST`](#11-rutas-get-y-post)
12. [Parámetros de entrada del controlador](#12-parámetros-de-entrada-del-controlador)
13. [`Model`: datos entre controlador y vista](#13-model-datos-entre-controlador-y-vista)
14. [¿Por qué una arquitectura por capas?](#14-por-qué-una-arquitectura-por-capas)
15. [La capa de servicio](#15-la-capa-de-servicio)
16. [Transacciones con `@Transactional`](#16-transacciones-con-transactional)
17. [El patrón DTO](#17-el-patrón-dto)
18. [DTO de entrada mutable](#18-dto-de-entrada-mutable)
19. [DTO de salida con `record`](#19-dto-de-salida-con-record)
20. [Bean Validation](#20-bean-validation)
21. [Un formulario MVC enlazado al DTO](#21-un-formulario-mvc-enlazado-al-dto)
22. [El controlador MVC y `BindingResult`](#22-el-controlador-mvc-y-bindingresult)
23. [Excepciones y errores de negocio](#23-excepciones-y-errores-de-negocio)
24. [Conversión entre entidad y DTO](#24-conversión-entre-entidad-y-dto)

---

## 10. El ciclo completo de una petición MVC

Cuando se abre `http://localhost:9000/clientes`, la petición atraviesa varias capas:

```text
1. Navegador
   GET /clientes
          │
          ▼
2. DispatcherServlet de Spring MVC
   Busca qué método coincide con la ruta y el verbo HTTP
          │
          ▼
3. ClienteController
   Obtiene los datos y completa el Model
          │
          ▼
4. Thymeleaf
   Combina templates/clientes/lista.html con los datos del Model
          │
          ▼
5. Servidor
   Envía una respuesta HTTP que contiene la página HTML
          │
          ▼
6. Navegador
   Interpreta y muestra el HTML
```

`DispatcherServlet` es el controlador frontal de Spring MVC. El controlador de la aplicación no recibe directamente bytes ni escribe la página: declara qué ruta atiende, solicita los datos necesarios y elige una vista.

Un controlador básico y completo del Reto 2 tiene este recorrido:

```java
package com.iesdoctorbalmis.spring.controller;

import com.iesdoctorbalmis.spring.repository.ClienteRepository;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
@RequestMapping("/clientes")
public class ClienteController {

    private final ClienteRepository clienteRepository;

    public ClienteController(ClienteRepository clienteRepository) {
        this.clienteRepository = clienteRepository;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("clientes", clienteRepository.findAll());
        return "clientes/lista";
    }
}
```

El método devuelve `"clientes/lista"`: es el **nombre lógico de la vista**, no texto HTML. Thymeleaf buscará `src/main/resources/templates/clientes/lista.html`. Esta resolución sucede después de que el método termine.

---

## 11. Rutas, `GET` y `POST`

`@RequestMapping("/productos")` fija un prefijo común para todos los métodos de la clase. Después, los métodos más específicos indican también el verbo HTTP.

```java
@Controller
@RequestMapping("/productos")
public class ProductoController {

    @GetMapping
    public String lista() {
        return "productos/lista";
    }

    @GetMapping("/nuevo")
    public String mostrarFormulario() {
        return "productos/formulario";
    }

    @PostMapping("/nuevo")
    public String procesarFormulario() {
        return "redirect:/productos";
    }
}
```

Las rutas resultantes son:

| Verbo | Ruta | Finalidad habitual |
|---|---|---|
| `GET` | `/productos` | Mostrar el listado |
| `GET` | `/productos/nuevo` | Mostrar un formulario vacío |
| `POST` | `/productos/nuevo` | Recibir y procesar los campos del formulario |
| `GET` | `/productos/{id}` | Mostrar un producto concreto |

`GET` se usa para consultar y no debe crear, modificar ni eliminar datos. `POST` se usa aquí para enviar datos desde un formulario.

Al terminar un `POST` correcto se devuelve normalmente una redirección:

```java
return "redirect:/productos";
```

Spring responde al navegador indicando que haga un nuevo `GET /productos`. Este patrón se denomina **POST-Redirect-GET** y evita que recargar la página vuelva a enviar el formulario.

---

## 12. Parámetros de entrada del controlador

Los datos de una petición pueden llegar por distintas vías. Spring convierte y entrega cada uno al parámetro Java correspondiente.

### `@PathVariable`: parte de la ruta

En `/productos/7`, el valor `7` forma parte de la ruta:

```java
@GetMapping("/{id}")
public String detalle(@PathVariable Long id, Model model) {
    model.addAttribute("producto", productoRepository.findById(id).orElseThrow());
    return "productos/detalle";
}
```

El nombre `{id}` y el nombre del parámetro deben coincidir. Si no coinciden, se puede indicar explícitamente:

```java
@GetMapping("/{productoId}")
public String detalle(
        @PathVariable("productoId") Long id,
        Model model) {
    // ...
    return "productos/detalle";
}
```

### `@RequestParam`: consulta o campo enviado

Los parámetros de consulta aparecen después de `?`:

```text
GET /productos?activo=true
```

Pueden recibirse así:

```java
@GetMapping
public String lista(
        @RequestParam(defaultValue = "true") boolean activo,
        Model model) {

    model.addAttribute("activo", activo);
    model.addAttribute("titulo", "Listado de productos");
    return "productos/lista";
}
```

`defaultValue` evita un error si el parámetro no existe. Para parámetros opcionales también se puede usar `required = false`.

### `@ModelAttribute`: formulario completo

Un objeto reúne todos los campos de un formulario. En esta fase puede verse, de forma sencilla, como:

```java
@PostMapping("/buscar")
public String buscar(
        @ModelAttribute FiltroProducto filtro,
        Model model) {

    model.addAttribute("filtro", filtro);
    model.addAttribute(
            "productos",
            productoRepository.findByDescripcionContainingIgnoreCase(
                    filtro.getDescripcion()));
    return "productos/lista";
}
```

```java
public class FiltroProducto {

    private String descripcion;

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }
}
```

Spring crea el objeto, enlaza los campos de nombre coincidente y lo entrega al método. En el siguiente paso se usará un DTO con este mismo papel, pero separado de las entidades JPA.

### Ejemplo de controlador con las tres fuentes

```java
package com.iesdoctorbalmis.spring.controller;

import com.iesdoctorbalmis.spring.repository.ProductoRepository;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

@Controller
@RequestMapping("/productos")
public class ProductoController {

    private final ProductoRepository productoRepository;

    public ProductoController(ProductoRepository productoRepository) {
        this.productoRepository = productoRepository;
    }

    @GetMapping
    public String lista(
            @RequestParam(defaultValue = "true") boolean soloActivos,
            Model model) {

        model.addAttribute("titulo", "Productos");
        model.addAttribute("soloActivos", soloActivos);
        model.addAttribute(
                "productos",
                productoRepository.findAll());
        return "productos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute(
                "producto",
                productoRepository.findById(id).orElseThrow());
        return "productos/detalle";
    }

    @PostMapping("/buscar")
    public String buscar(
            @ModelAttribute FiltroProducto filtro,
            Model model) {

        model.addAttribute("filtro", filtro);
        model.addAttribute(
                "productos",
                productoRepository.findByDescripcionContainingIgnoreCase(
                        filtro.getDescripcion()));
        return "productos/lista";
    }
}
```

Para que el último método funcione, `ProductoRepository` debe declarar:

```java
List<Producto> findByDescripcionContainingIgnoreCase(String descripcion);
```

---

## 13. `Model`: datos entre controlador y vista

`Model` es el contenedor de atributos que Spring pone a disposición de la plantilla durante esa petición. `addAttribute(nombre, valor)` permite acceder al valor desde Thymeleaf:

```java
@GetMapping
public String lista(Model model) {
    model.addAttribute("titulo", "Clientes");
    model.addAttribute("clientes", clienteRepository.findAll());
    model.addAttribute("mostrarEmail", true);
    return "clientes/lista";
}
```

```html
<main>
    <h1 th:text="${titulo}">Clientes</h1>

    <p th:if="${#lists.isEmpty(clientes)}">
        Todavía no hay clientes.
    </p>

    <table th:unless="${#lists.isEmpty(clientes)}">
        <tbody>
            <tr th:each="cliente : ${clientes}">
                <td th:text="${cliente.nombre}"></td>
                <td th:if="${mostrarEmail}"
                    th:text="${cliente.email}"></td>
            </tr>
        </tbody>
    </table>
</main>
```

El nombre no se transmite al navegador por sí solo. Solo vive mientras se procesa la petición y la vista lo utiliza para producir el HTML.

Se pueden añadir varias fuentes al modelo:

```java
model.addAttribute("productos", productoRepository.findAll());
model.addAttribute("totalProductos", productoRepository.count());
model.addAttribute("orden", "referencia");
```

No se debe usar el `Model` como almacén permanente ni incluir objetos que la plantilla no necesita.

---

## 14. ¿Por qué una arquitectura por capas?

En los primeros retos un controlador MVC podía recibir directamente el repositorio, leer entidades y pasarlas a la plantilla. Esa solución sirve para aprender el recorrido mínimo `petición → repositorio → vista`, pero asigna demasiadas responsabilidades al controlador:

- Conocer la estructura de persistencia.
- Decidir cómo se validan las reglas del negocio.
- Repetir la misma lógica si aparece otra interfaz.
- Modificar o exponer una entidad JPA desde la presentación.
- Resultar más difícil de probar.

Además, una entidad JPA representa **cómo se persiste la información**, no necesariamente qué necesita una pantalla. Acoplar la vista a ella puede exponer datos internos y obligar a modificar plantillas cuando cambie la persistencia.

La arquitectura del proyecto quedará organizada así:

```text
Navegador
    │
    ▼
@Controller + Thymeleaf
    │ DTO de entrada / DTO de salida
    ▼
@Service
    │ reglas de negocio y transacciones
    ▼
JpaRepository
    │ entidades JPA
    ▼
Base de datos
```

La regla práctica es: **el controlador no inyecta repositorios**. Recibe o devuelve DTO y delega en un servicio, que concentra las reglas del negocio y usa los repositorios para persistir.

Las relaciones JPA complejas se estudiarán cuando tengan un motivo de negocio. En particular, `Contacto` y su `@ManyToOne` no se incorporan en esta fase: las relaciones se introducirán con Compras y Ventas.

---

## 15. La capa de servicio

Un servicio es un bean de Spring marcado con `@Service`. No sustituye al repositorio: **orquesta** repositorios y entidades para ejecutar una operación de negocio.

```java
package com.iesdoctorbalmis.spring.service;

import com.iesdoctorbalmis.spring.dto.ClienteDTO;
import com.iesdoctorbalmis.spring.dto.ClienteRequestDTO;
import com.iesdoctorbalmis.spring.entity.Cliente;
import com.iesdoctorbalmis.spring.repository.ClienteRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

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

    // actualizar, eliminar y sus validaciones siguen el mismo patrón
}
```

El controlador solo decide cómo representar la operación:

```java
@GetMapping
public String listar(Model model) {
    model.addAttribute("clientes", clienteService.listarTodos());
    return "clientes/lista";
}
```

Una regla como «el email no puede repetirse» pertenece al servicio porque necesita consultar persistencia. Las anotaciones solo comprueban formato.

---

## 16. Transacciones con `@Transactional`

Cuando un método modifica la base de datos, puede marcarse con `@Transactional`:

```java
import org.springframework.transaction.annotation.Transactional;

@Transactional
public ClienteDTO crear(ClienteRequestDTO request) {
    validarEmailUnico(request.getEmail(), null);
    Cliente cliente = construirEntidad(request);
    return toDTO(clienteRepository.save(cliente));
}
```

`@Transactional` indica a Spring que todas las operaciones de base de datos del método forman una única **transacción**. Una transacción sigue el principio de «todo o nada»:

- Si el método termina correctamente, Spring confirma todos los cambios.
- Si se produce un error que provoca rollback, se deshacen las modificaciones realizadas dentro de la transacción.

Por defecto, Spring revierte ante una `RuntimeException` o un `Error`. Por eso las excepciones de negocio heredarán normalmente de `RuntimeException`.

En el método anterior solo se modifica una entidad, pero el patrón prepara operaciones más complejas. Al confirmar una venta, por ejemplo, habrá que validar varias líneas, descontar existencias y cambiar el estado del pedido. Todas esas operaciones deben confirmarse juntas o no dejar ningún cambio parcial.

No es necesario añadir `@Transactional` a consultas simples. En una lectura puede usarse `readOnly = true`. La anotación pertenece al servicio, no al controlador.

---

## 17. El patrón DTO

Un **DTO** (*Data Transfer Object*) transporta datos entre capas. Su finalidad no es guardar estado de base de datos, sino definir qué información puede entrar o salir de una operación.

Para clientes utilizaremos dos formas:

```text
Formulario HTML
    │
    ▼
ClienteRequestDTO  ──> Controller ──> Service ──> Cliente (entidad) ──> BD
                                         │
Vista Thymeleaf <── ClienteDTO <─────────┘
```

Separar entrada y salida evita establecer campos persistidos desde el formulario, oculta datos internos y permite compartir el contrato si después aparece otra interfaz. No se crean DTO diferentes por sistema si representan exactamente la misma operación.

---

## 18. DTO de entrada mutable

Thymeleaf debe construir un objeto, escribir en sus propiedades durante el enlace del formulario y volver a entregarlas si existe un error. Por tanto, el DTO de entrada es una **clase mutable**:

```java
package com.iesdoctorbalmis.spring.dto;

import com.iesdoctorbalmis.spring.entity.TipoCliente;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ClienteRequestDTO {

    @NotBlank(message = "El código de cliente es obligatorio")
    @Size(max = 50, message = "El código no puede superar 50 caracteres")
    private String codigoCliente;

    @NotBlank(message = "El nombre es obligatorio")
    @Size(max = 100, message = "El nombre no puede superar 100 caracteres")
    private String nombre;

    @NotBlank(message = "El email es obligatorio")
    @Email(message = "El email no tiene un formato válido")
    private String email;

    @Size(max = 20, message = "El teléfono no puede superar 20 caracteres")
    private String telefono;

    @NotNull(message = "El tipo de cliente es obligatorio")
    private TipoCliente tipoCliente;
}
```

`@Data` aporta constructor sin argumentos, getters y setters para que Spring enlace `codigoCliente`, `email`, etc. Sin Lombok se escribirían explícitamente.

Este DTO no se debe convertir en `record`: un `record` es inmutable, mientras que el formulario necesita modificar sus propiedades. Una clase mutable también permite reutilizar el contrato como DTO de entrada en la fase REST posterior.

El DTO contiene las restricciones básicas del contrato de entrada, pero no debe contener lógica de acceso a repositorios. La unicidad o la existencia de otro recurso se comprueban en el servicio.

---

## 19. DTO de salida con `record`

El DTO de salida describe lo que la aplicación muestra y no tiene que modificarse. Un `record` resulta adecuado:

```java
package com.iesdoctorbalmis.spring.dto;

import com.iesdoctorbalmis.spring.entity.TipoCliente;
import java.time.LocalDate;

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

Java genera el constructor, los accesores y las implementaciones habituales de `equals`, `hashCode` y `toString`. El acceso se realiza sin el prefijo `get`:

```java
ClienteDTO cliente = clienteService.buscarPorId(1L);
String nombre = cliente.nombre();
```

Thymeleaf también puede interpretar accesos como `${cliente.nombre}`. Una vista no necesita recibir campos internos de la entidad ni relaciones que no vaya a mostrar.

En una edición, el servicio crea un `ClienteRequestDTO` a partir de la entidad; el controlador nunca necesita conocerla.

---

## 20. Bean Validation

**Bean Validation** permite declarar restricciones sobre propiedades Java. Spring Boot integra Hibernate Validator mediante esta dependencia:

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

Por ejemplo, para `ProductoRequestDTO`:

```java
@Data
public class ProductoRequestDTO {

    @NotBlank(message = "La referencia es obligatoria")
    private String referencia;

    @NotBlank(message = "La descripción es obligatoria")
    private String descripcion;

    @NotNull(message = "Indica el precio")
    @PositiveOrZero(message = "El precio no puede ser negativo")
    private BigDecimal precioVenta;

}
```

Bean Validation comprueba datos que llegan al DTO. Reglas como «la referencia ya existe» necesitan consultar la base de datos y permanecen en `ProductoService`.

En MVC la validación se activa con `@Valid` en el parámetro marcado con `@ModelAttribute`:

```java
public String crear(
        @Valid @ModelAttribute("clienteForm") ClienteRequestDTO request,
        BindingResult result) {
    // ...
}
```

Spring guarda los errores en `BindingResult`, que se comprueba antes de llamar al servicio.

---

## 21. Un formulario MVC enlazado al DTO

El controlador carga inicialmente el DTO vacío:

```java
@GetMapping("/nuevo")
public String nuevo(Model model) {
    model.addAttribute("clienteForm", new ClienteRequestDTO());
    model.addAttribute("tipos", TipoCliente.values());
    return "clientes/formulario";
}
```

La plantilla utiliza `th:object` para seleccionar el objeto de formulario y `th:field` para enlazar cada propiedad:

```html
<form th:action="@{/clientes/nuevo}"
      th:object="${clienteForm}"
      method="post">

    <div class="mb-3">
        <label for="codigoCliente" class="form-label">Código</label>
        <input id="codigoCliente"
               class="form-control"
               th:field="*{codigoCliente}"
               th:classappend="${#fields.hasErrors('codigoCliente')} ? 'is-invalid'">
        <div class="invalid-feedback"
             th:errors="*{codigoCliente}"></div>
    </div>

    <div class="mb-3">
        <label for="email" class="form-label">Email</label>
        <input id="email"
               type="email"
               class="form-control"
               th:field="*{email}"
               th:classappend="${#fields.hasErrors('email')} ? 'is-invalid'">
        <div class="invalid-feedback"
             th:errors="*{email}"></div>
    </div>

    <button type="submit" class="btn btn-primary">Guardar</button>
    <a th:href="@{/clientes}" class="btn btn-secondary">Cancelar</a>
</form>
```

`th:field` genera el enlace y recupera el valor, por lo que se conserva si vuelve el formulario con errores. `#fields.hasErrors(...)` aplica estilos y `th:errors` muestra el mensaje.

Para edición se puede reutilizar la misma plantilla, cambiando la acción o construyéndola en el modelo. La decisión importante es que ambos flujos sigan usando `ClienteRequestDTO`.

---

## 22. El controlador MVC y `BindingResult`

El controlador MVC coordina la petición, los errores y el resultado visual:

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
            result.rejectValue(
                    "email",
                    "cliente.email.duplicado",
                    ex.getMessage());
            model.addAttribute("tipos", TipoCliente.values());
            return "clientes/formulario";
        }

        redirect.addFlashAttribute(
                "mensajeExito",
                "Cliente creado correctamente");
        return "redirect:/clientes";
    }
}
```

`BindingResult` debe aparecer **inmediatamente después** del parámetro validado. Si se separan, Spring no asocia correctamente sus errores.

El método sigue el patrón **POST-Redirect-GET**: después de un POST exitoso devuelve una redirección. Así, recargar la página no vuelve a enviar los datos. El mensaje de `RedirectAttributes` está disponible durante el siguiente GET:

```html
<div class="alert alert-success"
     th:if="${mensajeExito}"
     th:text="${mensajeExito}"></div>
```

Si la validación falla, se devuelve la vista sin redirigir. De esta forma se conserva `clienteForm` con sus valores y su `BindingResult`.

---

## 23. Excepciones y errores de negocio

Las situaciones que rompen una regla del dominio deben expresarse con nombres propios, en lugar de cadenas o valores `null`:

```java
public class RecursoNoEncontradoException extends RuntimeException {
    public RecursoNoEncontradoException(String recurso, Long id) {
        super(recurso + " con id " + id + " no encontrado");
    }
}

public class EmailDuplicadoException extends RuntimeException {
    public EmailDuplicadoException(String email) {
        super("Ya existe un cliente con el email " + email);
    }
}
```

El servicio lanza la excepción cuando consulta el repositorio:

```java
private void validarEmailUnico(String email, Long idActual) {
    clienteRepository.findByEmail(email)
            .filter(cliente ->
                    !cliente.getId().equals(idActual))
            .ifPresent(cliente -> {
                throw new EmailDuplicadoException(email);
            });
}
```

En creación, `idActual` es `null`; cualquier coincidencia supone un duplicado. En edición, el cliente encontrado puede ser el mismo que se está actualizando. Esta expresión requiere que el repositorio solo devuelva una entidad existente cuando exista realmente una coincidencia; la relación entre excepción y campo la realiza después el controlador.

En un formulario MVC, el controlador traduce esa excepción a un error asociado al campo:

```java
try {
    clienteService.actualizar(id, request);
} catch (EmailDuplicadoException ex) {
    result.rejectValue("email", "cliente.email.duplicado", ex.getMessage());
    return "clientes/formulario";
}
```

Para una operación sin formulario, el controlador puede convertir el error en un mensaje flash. La excepción seguirá siendo válida si aparece otra interfaz; cada una podrá representarla con sus propios mecanismos. El manejo global con `RestControllerAdvice` no se introduce todavía.

---

## 24. Conversión entre entidad y DTO

La conversión debe estar controlada en el servicio. Mantenerla explícita permite comprender qué datos salen de la entidad y cuáles entran:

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

private void aplicarCambios(
        Cliente cliente,
        ClienteRequestDTO request) {

    cliente.setCodigoCliente(request.getCodigoCliente());
    cliente.setNombre(request.getNombre());
    cliente.setEmail(request.getEmail());
    cliente.setTelefono(request.getTelefono());
    cliente.setTipoCliente(request.getTipoCliente());
}
```

La separación también evita un problema frecuente: `@Data` no debe utilizarse como mecanismo de exposición automática de todos los campos. Cada DTO declara deliberadamente sus propiedades.

Mientras la aplicación se mantiene pequeña no se introduce una librería de mapeo. La conversión explícita hace visibles las decisiones de diseño y evita esconderlas detrás de configuración adicional.

Los controladores MVC consumen servicios; los servicios consumen repositorios; las vistas trabajan con DTO. Esta frontera permite añadir después otra interfaz sin duplicar reglas de negocio.

---

## Resumen: evolución de la arquitectura

| Fase | Interfaz principal | Elementos incorporados |
|---|---|---|
| Modelo y persistencia | Datos iniciales y H2 | Entidades JPA + repositorios |
| MVC de consultas | HTML con Thymeleaf | Controladores, modelos y listados |
| **Esta unidad** | **Formularios MVC** | **Servicios, DTO, Bean Validation y transacciones** |
| Reto 4 | CRUD web de maestros | Alta, edición, baja y POST-Redirect-GET |
| Fase posterior: operaciones | Compras y Ventas | Relaciones JPA y operaciones transaccionales |
| Fase posterior: integración | Segunda interfaz | API REST, errores JSON y Swagger |

La decisión central es mantener un DTO de entrada mutable, un DTO de salida inmutable cuando corresponda, reglas de negocio en servicios y errores de formulario mediante `BindingResult`. Las relaciones complejas, REST y Swagger quedan para fases posteriores.
