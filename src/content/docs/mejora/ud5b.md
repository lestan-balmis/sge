---
title: "UD5b: Peticiones MVC y controladores web"
description: "Ciclo de peticiones MVC, mapeos GET y POST, parámetros, Model y preparación de la capa de servicios y DTO. Base teórica para el Reto 3."
---

> **Herramientas:** Spring MVC y Thymeleaf  
> **Prerrequisito:** [UD5a — Spring MVC y Thymeleaf](/sge/spring/ud5a)  
> **Objetivo:** Comprender cómo una petición llega a un controlador, cómo se obtienen sus datos y cómo se construye una respuesta web HTML.

En esta unidad el flujo sigue comenzando en el navegador. Se completa la parte MVC antes de añadir una segunda capa de acceso a la aplicación.

---

## Índice

5. [El ciclo completo de una petición MVC](#5-el-ciclo-completo-de-una-petición-mvc)
6. [Rutas, `GET` y `POST`](#6-rutas-get-y-post)
7. [Parámetros de entrada del controlador](#7-parámetros-de-entrada-del-controlador)
8. [`Model`: datos entre controlador y vista](#8-model-datos-entre-controlador-y-vista)
9. [`ResponseEntity` como noción previa opcional](#9-responseentity-como-noción-previa-opcional)
10. [Servicios y DTO: la siguiente capa](#10-servicios-y-dto-la-siguiente-capa)
11. [🎯 PAUSA: Reto 3](#11--pausa-reto-3)

---

## 5. El ciclo completo de una petición MVC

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

## 6. Rutas, `GET` y `POST`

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

## 7. Parámetros de entrada del controlador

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

## 8. `Model`: datos entre controlador y vista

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

## 9. `ResponseEntity` como noción previa opcional

`ResponseEntity<T>` representa una respuesta HTTP completa: estado, cabeceras y, opcionalmente, cuerpo. En una aplicación MVC normal el nombre de vista suele ser suficiente; por ello esta clase es una noción **opcional**, no una forma que deba reemplazar al flujo con Thymeleaf.

Por ejemplo, `GET /clientes/{id}` podría mostrar un detalle si existe. Un controlador todavía MVC podría usar `ResponseEntity<byte[]>` para permitir la descarga de un documento generado:

```java
@GetMapping("/{id}/ficha")
public ResponseEntity<byte[]> descargarFicha(@PathVariable Long id) {
    Cliente cliente = clienteRepository.findById(id).orElseThrow();
    byte[] documento = crearFichaEnPdf(cliente);

    return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION,
                    "attachment; filename=ficha-cliente-" + id + ".pdf")
            .contentType(MediaType.APPLICATION_PDF)
            .body(documento);
}
```

Este método no selecciona una plantilla: la respuesta es un archivo PDF. También puede omitirse el cuerpo:

```java
return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
```

Las formas más habituales que conviene reconocer son:

| Expresión | Significado HTTP |
|---|---|
| `ResponseEntity.ok(cuerpo)` | `200 OK` con cuerpo |
| `ResponseEntity.notFound().build()` | `404 Not Found` sin cuerpo |
| `ResponseEntity.noContent().build()` | `204 No Content` |
| `ResponseEntity.status(...).body(cuerpo)` | Estado elegido con cuerpo |

Los listados y formularios del curso seguirán usando `String` como nombre de vista, `Model` y Thymeleaf. `ResponseEntity` se introduce aquí solo para entender que una respuesta HTTP puede controlar más aspectos que el HTML generado.

---

## 10. Servicios y DTO: la siguiente capa

El controlador del ejemplo anterior conoce el repositorio, recupera entidades JPA y coloca esas entidades directamente en el modelo. Funciona para una consulta pequeña, pero mezcla tres responsabilidades:

```text
Petición web
    → reglas de presentación
    → acceso a persistencia
    → conversión de datos
```

Cuando crecen las reglas, el controlador deja de ser fácil de leer y de probar. Además, la vista termina acoplada a la entidad JPA, por lo que un cambio de persistencia puede afectar a las plantillas.

La siguiente capa será:

```text
Navegador
   │
   ▼
@Controller
   │ DTO de entrada o salida
   ▼
@Service
   │ reglas y transacciones
   ▼
JpaRepository
   │ entidades JPA
   ▼
Base de datos
```

Un **servicio** concentra las operaciones y reglas de negocio. Un **DTO** de lectura declara exactamente los datos que necesita la vista. Así, el controlador pasa a tener una responsabilidad clara:

```java
@GetMapping
public String lista(Model model) {
    model.addAttribute("clientes", clienteService.listarTodos());
    return "clientes/lista";
}
```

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

    private ClienteDTO toDTO(Cliente cliente) {
        return new ClienteDTO(
                cliente.getId(),
                cliente.getCodigoCliente(),
                cliente.getNombre(),
                cliente.getEmail(),
                cliente.getTelefono(),
                cliente.getTipoCliente(),
                cliente.getFechaAlta());
    }
}
```

La regla práctica será: **el controlador MVC inyecta servicios, no repositorios**. El servicio inyecta repositorios y realiza la conversión entre entidad y DTO.

La [UD5c — DTOs, validación y arquitectura por capas](/sge/spring/ud5c) desarrolla la creación de servicios, DTO de salida, DTO de entrada mutable, validación y formularios. En esta unidad todavía no se realizan altas, ediciones ni bajas.

---

## 11. 🎯 PAUSA: Reto 3

Con el ciclo MVC, los mapeos, los parámetros y `Model` ya puedes desplazar la lógica de lectura a servicios sin cambiar la experiencia en el navegador.

> **[→ Ir al Reto 3: La capa de servicios](/sge/retos/reto3)**
>
> - Crear DTO de lectura para Productos y Clientes.
> - Crear sus servicios de consulta.
> - Cambiar los controladores MVC para inyectar servicios.
> - Mantener los listados Thymeleaf existentes.
> - Comprobar la misma arquitectura desde el navegador.
