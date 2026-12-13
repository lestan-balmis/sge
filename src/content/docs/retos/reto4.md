---
title: "Reto 4: Maestros MVC"
description: "CRUD completo con formularios Thymeleaf para Productos, Proveedores y Clientes."
---

## Objetivo

Construir la base del mini ERP-CRM completando desde el navegador los tres maestros principales: **Productos**, **Proveedores** y **Clientes**. Cada módulo tendrá listado, alta, edición y baja confirmada, aplicando la arquitectura DTO-servicio-controlador-vista.

**Unidades didácticas:** UD5c / UD6

> En la UD5c se introducen DTO mutables y servicios como frontera de la aplicación. En este reto se consumen desde controladores MVC; ninguna operación de escritura dependerá de herramientas externas.

---

## Punto de partida

Se dispone del proyecto con entidades, repositorios y listados en este zip <a href="/sge/ud5/c/reto4_base.zip" target="_blank" style="display: inline-block; margin-top: 0rem; padding: 0rem 0.25rem; background-color: #3f51b5; color: white; border-radius: 4px; text-decoration: none;">💾 reto4_base.zip</a> , que deberemos descargar para seguir trabajando con él. 

En este proyecto se ha cambiado la gestión de `Empleados` por `Proveedores` y se ha eliminado la introducción de `API REST`, ya que se verá posteriormente con mayor profundidad, para centrarnos con `MVC`.

Antes de empezar, comprueba que puedes:

- Listar productos, proveedores y clientes.
- Abrir la aplicación y navegar desde el layout.
- Identificar el repositorio de cada entidad.
- Ver la validación de Bean Validation incluida en las dependencias.

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-validation</artifactId>
</dependency>
```

## Qué se construye

| Módulo | Entrada | Salida | Plantillas |
|---|---|---|---|
| Productos | `ProductoRequestDTO` | `ProductoDTO` | `productos/lista.html`, `formulario.html`, `eliminar.html` |
| Proveedores | `ProveedorRequestDTO` | `ProveedorDTO` | `proveedores/lista.html`, `formulario.html`, `eliminar.html` |
| Clientes | `ClienteRequestDTO` | `ClienteDTO` | `clientes/lista.html`, `formulario.html`, `eliminar.html` |

Además se completan `ProductoService`, `ProveedorService` y `ClienteService`. Los controladores inyectan servicios, no repositorios.

---

## Rutas MVC comunes

Cada maestro repetirá exactamente este patrón, sustituyendo `{modulo}` por `productos`, `proveedores` o `clientes`:

```text
GET  /{modulo}                 listado
GET  /{modulo}/nuevo           formulario vacío
POST /{modulo}/nuevo           validar y crear
GET  /{modulo}/{id}/editar     cargar formulario
POST /{modulo}/{id}/editar     validar y actualizar
GET  /{modulo}/{id}/eliminar   confirmar
POST /{modulo}/{id}/eliminar   ejecutar la baja
```

La creación, la edición y la eliminación se realizan con POST y, después del éxito, redirigen a la lista. Al recargar la página no se repite la operación.

## Paso 1 — DTO de entrada y salida

Los DTO de entrada deben ser clases mutables: Thymeleaf necesita leer y escribir propiedades al enlazar `th:field`.

Creamos la carpeta o package `dto` desde `com.iesdoctorbalmis.spring`.

### Producto

```java
package com.iesdoctorbalmis.spring.dto;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProductoRequestDTO {
    @NotBlank(message = "La referencia es obligatoria")
    @Size(max = 30)
    private String referencia;

    @NotBlank(message = "La descripción es obligatoria")
    @Size(max = 255)
    private String descripcion;

    @NotNull(message = "El precio de venta es obligatorio")
    @DecimalMin(value = "0.00", inclusive = true)
    private BigDecimal precioVenta;

    @NotNull(message = "El precio de coste es obligatorio")
    @DecimalMin(value = "0.00", inclusive = true)
    private BigDecimal precioCoste;

    @NotNull @Min(0)
    private Integer stock;

    private Boolean activo = true;
}
```

```java
package com.iesdoctorbalmis.spring.dto;

public record ProductoDTO(
        Long id,
        String referencia,
        String descripcion,
        BigDecimal precioVenta,
        BigDecimal precioCoste,
        Integer stock,
        Boolean activo
) {}
```

Para Proveedores se repite el patrón con `codigo`, `nombre`, `email`, `telefono`, `direccion` y `activo`. Para Clientes se añaden, si ya existen en el modelo, `codigoCliente` y `tipoCliente`.

### Validaciones mínimas

#### Clientes

- Código obligatorio y único.
- Nombre obligatorio.
- Email con formato válido y único.
- Tipo obligatorio.

#### Productos

- Referencia obligatoria y única.
- Descripción obligatoria.
- Precio de venta y coste mayores o iguales que cero.
- Stock mayor o igual que cero.

#### Proveedores

- Código obligatorio y único.
- Nombre obligatorio.
- Email con formato válido y único.

## Paso 2 — Servicios de maestros

El servicio debe centralizar búsquedas, mapeos y reglas de negocio. Un controlador no debe llamar directamente a `save`, `findAll` ni `findById`.

Creamos la carpeta o package `service` desde `com.iesdoctorbalmis.spring`.

```java
package com.iesdoctorbalmis.spring.service;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.iesdoctorbalmis.spring.dto.ProductoDTO;
import com.iesdoctorbalmis.spring.dto.ProductoRequestDTO;
import com.iesdoctorbalmis.spring.entity.Producto;
import com.iesdoctorbalmis.spring.exception.RecursoNoEncontradoException;
import com.iesdoctorbalmis.spring.exception.ReferenciaDuplicadaException;
import com.iesdoctorbalmis.spring.repository.ProductoRepository;

@Service
public class ProductoService {
    private final ProductoRepository productoRepository;

    public ProductoService(ProductoRepository productoRepository) {
        this.productoRepository = productoRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductoDTO> listarTodos() {
        return productoRepository.findAll().stream().map(this::toDTO).toList();
    }

    @Transactional(readOnly = true)
    public ProductoDTO buscarPorId(Long id) {
        return toDTO(obtenerEntidad(id));
    }

    @Transactional
    public ProductoDTO crear(ProductoRequestDTO request) {
        validarReferenciaUnica(request.getReferencia(), null);
        Producto producto = new Producto();
        aplicarCambios(producto, request);
        return toDTO(productoRepository.save(producto));
    }

    @Transactional
    public ProductoDTO actualizar(Long id, ProductoRequestDTO request) {
        Producto producto = obtenerEntidad(id);
        validarReferenciaUnica(request.getReferencia(), id);
        aplicarCambios(producto, request);
        return toDTO(producto);
    }

    @Transactional
    public void eliminar(Long id) {
        productoRepository.delete(obtenerEntidad(id));
    }

    private void validarReferenciaUnica(String referencia, Long idActual) {
        productoRepository.findByReferenciaIgnoreCase(referencia).ifPresent(producto -> {
            if (!producto.getId().equals(idActual)) {
                throw new ReferenciaDuplicadaException(referencia);
            }
        });
    }

    private Producto obtenerEntidad(Long id) {
        return productoRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto", id));
    }

    private void aplicarCambios(Producto producto, ProductoRequestDTO request) {
        producto.setReferencia(request.getReferencia());
        producto.setDescripcion(request.getDescripcion());
        producto.setPrecioVenta(request.getPrecioVenta());
        producto.setPrecioCoste(request.getPrecioCoste());
        producto.setStock(request.getStock());
        producto.setActivo(Boolean.TRUE.equals(request.getActivo()));
    }

    private ProductoDTO toDTO(Producto producto) {
        return new ProductoDTO(producto.getId(), producto.getReferencia(),
                producto.getDescripcion(), producto.getPrecioVenta(),
                producto.getPrecioCoste(), producto.getStock(), producto.getActivo());
    }
}
```

En edición, la validación de unicidad debe ignorar el propio registro: si un producto mantiene su referencia, no es un duplicado. El mismo criterio se aplica a código y correo en los otros servicios.

### Excepciones de dominio

Creamos la carpeta o package `exception` desde `com.iesdoctorbalmis.spring`.

```java
package com.iesdoctorbalmis.spring.exception;

public class ReferenciaDuplicadaException extends RuntimeException {
    public ReferenciaDuplicadaException(String referencia) {
        super("Ya existe un producto con la referencia: " + referencia);
    }
}
```

```java
package com.iesdoctorbalmis.spring.exception;

public class RecursoNoEncontradoException extends RuntimeException {
    public RecursoNoEncontradoException(String recurso, Long id) {
        super(recurso + " con id " + id + " no encontrado");
    }
}
```

Crea excepciones equivalentes para código o email. La clase debe describir la regla que ha fallado; no se debe reutilizar una excepción genérica si el controlador necesita saber en qué campo mostrar el error.

## Paso 3 — Controlador MVC de Producto

```java
@Controller
@RequestMapping("/productos")
public class ProductoController {
    private final ProductoService productoService;

    public ProductoController(ProductoService productoService) {
        this.productoService = productoService;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("productos", productoService.listarTodos());
        return "productos/lista";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model model) {
        ProductoRequestDTO form = new ProductoRequestDTO();
        form.setActivo(true);
        model.addAttribute("productoForm", form);
        model.addAttribute("modoEdicion", false);
        return "productos/formulario";
    }

    @PostMapping("/nuevo")
    public String crear(@Valid @ModelAttribute("productoForm") ProductoRequestDTO form,
                        BindingResult br, Model model, RedirectAttributes ra) {
        if (br.hasErrors()) {
            model.addAttribute("modoEdicion", false);
            return "productos/formulario";
        }
        try {
            ProductoDTO producto = productoService.crear(form);
            ra.addFlashAttribute("mensajeExito",
                    "Producto '" + producto.getReferencia() + "' creado correctamente.");
            return "redirect:/productos";
        } catch (ReferenciaDuplicadaException e) {
            br.rejectValue("referencia", "referencia.duplicada", e.getMessage());
            model.addAttribute("modoEdicion", false);
            return "productos/formulario";
        }
    }

    @GetMapping("/{id}/editar")
    public String editar(@PathVariable Long id, Model model) {
        ProductoDTO producto = productoService.buscarPorId(id);
        ProductoRequestDTO form = new ProductoRequestDTO();
        form.setReferencia(producto.getReferencia());
        form.setDescripcion(producto.getDescripcion());
        form.setPrecioVenta(producto.getPrecioVenta());
        form.setPrecioCoste(producto.getPrecioCoste());
        form.setStock(producto.getStock());
        form.setActivo(producto.getActivo());
        model.addAttribute("productoForm", form);
        model.addAttribute("productoId", id);
        model.addAttribute("modoEdicion", true);
        return "productos/formulario";
    }

    @PostMapping("/{id}/editar")
    public String actualizar(@PathVariable Long id,
            @Valid @ModelAttribute("productoForm") ProductoRequestDTO form,
            BindingResult br, Model model, RedirectAttributes ra) {
        if (br.hasErrors()) {
            prepararEdicion(model, id);
            return "productos/formulario";
        }
        try {
            productoService.actualizar(id, form);
            ra.addFlashAttribute("mensajeExito", "Producto actualizado correctamente.");
            return "redirect:/productos";
        } catch (ReferenciaDuplicadaException e) {
            br.rejectValue("referencia", "referencia.duplicada", e.getMessage());
            prepararEdicion(model, id);
            return "productos/formulario";
        }
    }

    @GetMapping("/{id}/eliminar")
    public String confirmarEliminar(@PathVariable Long id, Model model) {
        model.addAttribute("producto", productoService.buscarPorId(id));
        return "productos/eliminar";
    }

    @PostMapping("/{id}/eliminar")
    public String eliminar(@PathVariable Long id, RedirectAttributes ra) {
        ProductoDTO producto = productoService.buscarPorId(id);
        productoService.eliminar(id);
        ra.addFlashAttribute("mensajeExito",
                "Producto '" + producto.getReferencia() + "' eliminado.");
        return "redirect:/productos";
    }

    private void prepararEdicion(Model model, Long id) {
        model.addAttribute("productoId", id);
        model.addAttribute("modoEdicion", true);
    }
}
```

`BindingResult` va inmediatamente después del argumento con `@Valid`. Si los datos son incorrectos se devuelve el nombre de la vista, no `redirect`, para conservar tanto los valores como los errores. Repite este controlador para Proveedores y Clientes cambiando los DTO, los servicios y la clave del error.

## Paso 4 — Formulario reutilizable

```html
<form th:action="${modoEdicion}
        ? @{/productos/{id}/editar(id=${productoId})}
        : @{/productos/nuevo}"
      th:object="${productoForm}" method="post" novalidate>

  <h1 th:text="${modoEdicion} ? 'Editar producto' : 'Nuevo producto'"></h1>

  <div class="mb-3">
    <label for="referencia" class="form-label">Referencia</label>
    <input id="referencia" type="text" class="form-control"
           th:field="*{referencia}"
           th:classappend="${#fields.hasErrors('referencia')} ? ' is-invalid'" />
    <div class="invalid-feedback" th:errors="*{referencia}"></div>
  </div>

  <div class="mb-3">
    <label for="descripcion" class="form-label">Descripción</label>
    <input id="descripcion" type="text" class="form-control"
           th:field="*{descripcion}"
           th:classappend="${#fields.hasErrors('descripcion')} ? ' is-invalid'" />
    <div class="invalid-feedback" th:errors="*{descripcion}"></div>
  </div>

  <div class="row">
    <div class="col">
      <input type="number" step="0.01" class="form-control"
             th:field="*{precioVenta}" />
      <div class="text-danger" th:errors="*{precioVenta}"></div>
    </div>
    <div class="col">
      <input type="number" step="0.01" class="form-control"
             th:field="*{precioCoste}" />
      <div class="text-danger" th:errors="*{precioCoste}"></div>
    </div>
    <div class="col">
      <input type="number" min="0" class="form-control" th:field="*{stock}" />
      <div class="text-danger" th:errors="*{stock}"></div>
    </div>
  </div>

  <div class="form-check mt-3">
    <input class="form-check-input" type="checkbox" th:field="*{activo}" />
    <label class="form-check-label" for="activo">Activo</label>
  </div>

  <button class="btn btn-primary" type="submit"
          th:text="${modoEdicion} ? 'Guardar cambios' : 'Crear producto'"></button>
  <a class="btn btn-outline-secondary" th:href="@{/productos}">Cancelar</a>
</form>
```

Para un selector enum de cliente se usa:

```html
<select class="form-select" th:field="*{tipoCliente}">
  <option value="">-- Selecciona --</option>
  <option th:each="tipo : ${tiposCliente}"
          th:value="${tipo}" th:text="${tipo}"></option>
</select>
```

## Paso 5 — Listado y mensajes flash

```html
<div th:if="${mensajeExito}" class="alert alert-success">
  <span th:text="${mensajeExito}"></span>
</div>

<a th:href="@{/productos/nuevo}" class="btn btn-primary">+ Nuevo producto</a>

<table class="table">
  <tbody>
    <tr th:each="producto : ${productos}">
      <td th:text="${producto.referencia}"></td>
      <td th:text="${producto.descripcion}"></td>
      <td th:text="${producto.stock}"></td>
      <td>
        <a th:href="@{/productos/{id}/editar(id=${producto.id})}">Editar</a>
        <a th:href="@{/productos/{id}/eliminar(id=${producto.id})}">Eliminar</a>
      </td>
    </tr>
  </tbody>
</table>
```

El primer enlace de eliminación solo abre la confirmación. Nunca ejecute una modificación directamente desde un `GET`.

## Paso 6 — Confirmación de baja

```html
<div class="alert alert-warning">
  ¿Seguro que deseas eliminar el producto
  <strong th:text="${producto.referencia}"></strong>?
</div>

<form th:action="@{/productos/{id}/eliminar(id=${producto.id})}" method="post">
  <button type="submit" class="btn btn-danger">Sí, eliminar</button>
  <a th:href="@{/productos}" class="btn btn-outline-secondary">Cancelar</a>
</form>
```

Si una integridad referencial impide la baja, el servicio debe traducir el fallo a un mensaje comprensible. No se debe ocultar una excepción de base de datos con una pila técnica en la página.

## Paso 7 — Reutilizar el patrón

Los tres módulos tienen la misma arquitectura; su código no tiene que ser literalmente idéntico. Prepara:

1. `ProductoController`, `ProveedorController` y `ClienteController`.
2. siete rutas por controlador.
3. tres plantillas por módulo.
4. servicios que realizan las validaciones de unicidad.
5. DTO mutables para formularios y DTO de salida para listados.
6. enlaces del menú a los tres listados.

Evita copiar lógica de negocio a la vista o al controlador. Si una validación debe cumplirse desde cualquier interfaz, pertenece al servicio.

## Criterios de aceptación

- Se puede crear cada tipo de maestro desde el navegador.
- Un envío inválido conserva los campos introducidos y señala los errores.
- No se admiten referencias, códigos o emails duplicados.
- La edición excluye al propio registro al comprobar duplicados.
- Una eliminación exige confirmación por POST.
- Tras crear, editar o eliminar se produce una redirección y aparece un mensaje flash.
- Los controladores no inyectan repositorios.
- Productos, Proveedores y Clientes siguen la misma organización y terminología.

## Pruebas manuales

1. Crear un registro completo de cada maestro.
2. Dejar vacío un campo obligatorio.
3. Probar un email y un número fuera de formato o rango cuando corresponda.
4. Intentar duplicar referencia, código y email.
5. Editar sin modificar la clave única.
6. Eliminar y cancelar la confirmación.
7. Eliminar definitivamente y recargar el listado.
8. Abrir cada ruta desconocida y comprobar que el error no expone detalles técnicos.

## Entrega

- DTO de entrada y salida.
- Servicios completos.
- Controladores MVC.
- Listados, formularios y confirmaciones.
- Mensajes de error y éxito.
- Enlaces de navegación.
- Estructura coherente para los tres maestros.

Al finalizar el proyecto se tendrá que hacer lo siguiente:
- Doble clic en **clean-unlock.cmd**, para quitar archivos no necesarios y ocupar menos espacio.
- Comprimir y entregar por **Aules**.