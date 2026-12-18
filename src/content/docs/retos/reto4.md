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

    private Boolean activo;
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

Para Proveedores y Clientes se añaden los siguientes campos:
- *ProveedorRequestDTO*: `codigoProveedor`, `nombre`, `email`, `telefono`, `direccion` y `personaContacto`.
- *ProveedorDTO*: `id`, `codigoProveedor`, `nombre`, `email`, `telefono`, `direccion`, `personaContacto`, `fechaAlta`, `fechaModificacion` y `activo`.
- *ClienteRequestDTO*: `codigoCliente`, `nombre`, `email`, `telefono`, y `tipoCliente`.
- *ClienteDTO*: `id`, `codigoCliente`, `nombre`, `email`, `telefono`, `tipoCliente`, `fechaAlta` y `fechaModificacion`.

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

import java.time.LocalDate;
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
        productoRepository.findByReferencia(referencia).ifPresent(producto -> {
            if (!producto.getId().equals(idActual)) {
                throw new ReferenciaDuplicadaException("producto", referencia);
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
        producto.setFechaAlta(LocalDate.now());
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
    public ReferenciaDuplicadaException(String entidad, String referencia) {
        super("Ya existe un " + entidad + " con la referencia: " + referencia);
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
package com.iesdoctorbalmis.spring.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import com.iesdoctorbalmis.spring.dto.ProductoDTO;
import com.iesdoctorbalmis.spring.dto.ProductoRequestDTO;
import com.iesdoctorbalmis.spring.service.ProductoService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;

@Controller
@RequestMapping("/productos") 
public class ProductoController {
    
    private final ProductoService productoService;

    // Inyección por constructor

    public ProductoController(ProductoService productoService) {
        this.productoService = productoService;
    }
    
    // Listado de productos

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("productos", productoService.listarTodos());
        return "productos/lista";
    }
    
    // Alta de producto

    @GetMapping("/nuevo")
    public String formularioNuevo(Model model) {
        ProductoRequestDTO form = new ProductoRequestDTO();
        form.setActivo(true);
        model.addAttribute("productoForm", form);
        model.addAttribute("modoEdicion", false);
        return "productos/formulario";
    }

    @PostMapping("/nuevo")
    public String guardarNuevo(
            @Valid @ModelAttribute("productoForm") ProductoRequestDTO form,
            BindingResult br,
            Model model,
            RedirectAttributes ra) {

        if (br.hasErrors()) {
            model.addAttribute("modoEdicion", false);
            return "productos/formulario";
        }
        ProductoRequestDTO dto = new ProductoRequestDTO(
                form.getReferencia(),
                form.getDescripcion(),
                form.getPrecioVenta(),
                form.getPrecioCoste(),
                form.getStock(),
                Boolean.TRUE.equals(form.getActivo()));
        try {
            productoService.crear(dto);
        } catch (ReferenciaDuplicadaException ex) {
            br.rejectValue("referencia", "referencia.duplicada", ex.getMessage());
            model.addAttribute("modoEdicion", false);
            return "productos/formulario";
        }
        ra.addFlashAttribute("mensajeExito", "Producto '" + form.getReferencia() + "' creado correctamente.");
        return "redirect:/productos";
    }

    // Edición de producto

    @GetMapping("/{id}/editar")
    public String formularioEditar(@PathVariable Long id, Model model) {
        ProductoDTO p = productoService.buscarPorId(id);
        ProductoRequestDTO form = new ProductoRequestDTO();
        form.setReferencia(p.referencia());
        form.setDescripcion(p.descripcion());
        form.setPrecioVenta(p.precioVenta());
        form.setPrecioCoste(p.precioCoste());
        form.setStock(p.stock());
        form.setActivo(p.activo());
        model.addAttribute("productoForm", form);
        model.addAttribute("productoId", id);
        model.addAttribute("modoEdicion", true);
        return "productos/formulario";
    }

    @PostMapping("/{id}/editar")
    public String guardarEdicion(
            @PathVariable Long id,
            @Valid @ModelAttribute("productoForm") ProductoRequestDTO form,
            BindingResult br,
            Model model,
            RedirectAttributes ra) {

        if (br.hasErrors()) {
            model.addAttribute("productoId", id);
            model.addAttribute("modoEdicion", true);
            return "productos/formulario";
        }
        ProductoRequestDTO dto = new ProductoRequestDTO(
                form.getReferencia(),
                form.getDescripcion(),
                form.getPrecioVenta(),
                form.getPrecioCoste(),
                form.getStock(),
                Boolean.TRUE.equals(form.getActivo()));
        try {
            productoService.actualizar(id, dto);
        } catch (ReferenciaDuplicadaException ex) {
            br.rejectValue("referencia", "referencia.duplicada", ex.getMessage());
            model.addAttribute("productoId", id);
            model.addAttribute("modoEdicion", true);
            return "productos/formulario";
        }
        ra.addFlashAttribute("mensajeExito", "Producto '" + form.getReferencia() + "' actualizado correctamente.");
        return "redirect:/productos";
    }

    // Eliminación de producto

    @GetMapping("/{id}/eliminar")
    public String confirmarEliminar(@PathVariable Long id, Model model) {
        model.addAttribute("producto", productoService.buscarPorId(id));
        return "productos/eliminar";
    }

    @PostMapping("/{id}/eliminar")
    public String eliminar(@PathVariable Long id, RedirectAttributes ra) {
        ProductoDTO p = productoService.buscarPorId(id);
        productoService.eliminar(id);
        ra.addFlashAttribute("mensajeExito", "Producto '" + p.referencia() + "' eliminado correctamente.");
        return "redirect:/productos";
    }

}
```

`BindingResult` va inmediatamente después del argumento con `@Valid`. Si los datos son incorrectos se devuelve el nombre de la vista, no `redirect`, para conservar tanto los valores como los errores. Repite este controlador para Proveedores y Clientes cambiando los DTO, los servicios y la clave del error.

## Paso 4 — Formulario reutilizable `productos/formulario.html`

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title th:text="${modoEdicion} ? 'Editar producto — ERP Balmis' : 'Nuevo producto — ERP Balmis'">Formulario Producto</title>
</head>
<body>
<th:block th:fragment="main-content">

    <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
            <h1 class="h3 fw-bold mb-0" th:text="${modoEdicion} ? 'Editar producto' : 'Nuevo producto'">Formulario</h1>
            <p class="text-muted mb-0"
               th:text="${modoEdicion} ? 'Modifica los datos del producto' : 'Rellena el formulario para dar de alta un nuevo producto'"></p>
        </div>
    </div>

    <div class="card">
        <div class="card-body">

            <form th:action="${modoEdicion} ? @{/productos/{id}/editar(id=${productoId})} : @{/productos/nuevo}"
                  th:object="${productoForm}" method="post" novalidate>

                <div class="row g-3">

                    <!-- Referencia -->
                    <div class="col-md-3">
                        <label for="referencia" class="form-label fw-semibold">
                            Referencia <span class="text-danger">*</span>
                        </label>
                        <input id="referencia" type="text" class="form-control" placeholder="Ej: PROD001"
                               th:field="*{referencia}"
                               th:classappend="${#fields.hasErrors('referencia')} ? ' is-invalid'" />
                        <div class="invalid-feedback" th:errors="*{referencia}">Error en la referencia.</div>
                    </div>

                    <!-- Descripción -->
                    <div class="col-md-9">
                        <label for="descripcion" class="form-label fw-semibold">
                            Descripción <span class="text-danger">*</span>
                        </label>
                        <input id="descripcion" type="text" class="form-control" placeholder="Descripción del producto"
                               th:field="*{descripcion}"
                               th:classappend="${#fields.hasErrors('descripcion')} ? ' is-invalid'" />
                        <div class="invalid-feedback" th:errors="*{descripcion}">Error en la descripción.</div>
                    </div>

                    <!-- Precio de venta -->
                    <div class="col-md-3">
                        <label for="precioVenta" class="form-label fw-semibold">
                            Precio venta (€) <span class="text-danger">*</span>
                        </label>
                        <input id="precioVenta" type="number" step="0.01" min="0.01" placeholder="0.00"
                               class="form-control"
                               th:field="*{precioVenta}"
                               th:classappend="${#fields.hasErrors('precioVenta')} ? ' is-invalid'" />
                        <div class="invalid-feedback" th:errors="*{precioVenta}">Error en el precio de venta.</div>
                    </div>

                    <!-- Precio de coste -->
                    <div class="col-md-3">
                        <label for="precioCoste" class="form-label fw-semibold">
                            Precio coste (€) <span class="text-danger">*</span>
                        </label>
                        <input id="precioCoste" type="number" step="0.01" min="0" class="form-control" placeholder="0.00"
                               th:field="*{precioCoste}"
                               th:classappend="${#fields.hasErrors('precioCoste')} ? ' is-invalid'" />
                        <div class="invalid-feedback" th:errors="*{precioCoste}">Error en el precio de coste.</div>
                    </div>

                    <!-- Stock -->
                    <div class="col-md-3">
                        <label for="stock" class="form-label fw-semibold">
                            Stock <span class="text-danger">*</span>
                        </label>
                        <input id="stock" type="number" min="0" class="form-control" placeholder="0"
                               th:field="*{stock}"
                               th:classappend="${#fields.hasErrors('stock')} ? ' is-invalid'" />
                        <div class="invalid-feedback" th:errors="*{stock}">Error en el stock.</div>
                    </div>

                    <!-- Activo -->
                    <div class="col-md-3 d-flex align-items-end">
                        <div class="form-check mb-2">
                            <input id="activo" type="checkbox" class="form-check-input"
                                   th:field="*{activo}" />
                            <label for="activo" class="form-check-label fw-semibold">Activo</label>
                        </div>
                    </div>

                </div><!-- /row -->

                <hr class="my-4" />

                <div class="d-flex gap-2">
                    <button type="submit" class="btn btn-primary"
                            th:text="${modoEdicion} ? 'Guardar cambios' : 'Crear producto'">Guardar</button>
                    <a th:href="@{/productos}" class="btn btn-outline-secondary">← Volver</a>
                </div>

            </form>
        </div>
    </div>

</th:block>
</body>
</html>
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

### `fragments/layout.html`

```html
<main class="container-fluid px-4 py-4">
    <div th:if="${mensajeExito}" class="alert alert-success alert-dismissible fade show" role="alert">
        <span th:text="${mensajeExito}"></span>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>
    </div>
    <th:block th:replace="${content}" />
</main>
```

### `productos/listado.html`

```html
<div class="d-flex gap-2">
    <input class="form-control form-control-sm" type="search" placeholder="Buscar producto…" />
    <a th:href="@{/productos/nuevo}" class="btn btn-sm btn-primary"><i class="bi bi-plus-lg"></i>  Nuevo</a>
</div>

<table class="table table-hover balmis-table mb-0">
    <thead>
        <tr>
            <th>Referencia</th>
            <th>Descripción</th>
            <th class="text-end">Precio venta</th>
            <th class="text-end">Precio coste</th>
            <th class="text-end">Stock</th>
            <!-- <th>Fecha alta</th> -->
            <th class="text-end">Activo</th>
            <th class="text-end">Acciones</th>
        </tr>
    </thead>
    <tbody>
        <!-- Aquí van las filas de cada producto -->
        <tr th:each="producto : ${productos}">
            <td th:text="${producto.referencia}"></td>
            <td th:text="${producto.descripcion}"></td>
            <td class="text-end" th:text="${#numbers.formatDecimal(producto.precioVenta, 1, 2)} + ' €'"></td>
            <td class="text-end" th:text="${#numbers.formatDecimal(producto.precioCoste, 1, 2)} + ' €'"></td>
            <td class="text-end" th:text="${producto.stock}"></td>
            <!-- <td th:text="${#temporals.format(producto.fechaAlta, 'dd/MM/yyyy')}"></td> -->
            <td class="text-end">
                <span class="badge"
                    th:classappend="${producto.activo} ? 'bg-success' : 'bg-secondary'"
                    th:text="${producto.activo} ? 'Sí' : 'No'"></span>
            </td>
            <td class="text-end">
                <a th:href="@{/productos/{id}/editar(id=${producto.id})}" 
                    class="btn btn-sm btn-outline-primary">
                    <i class="bi bi-pencil"></i> Editar</a>
                <a th:href="@{/productos/{id}/eliminar(id=${producto.id})}" 
                    class="btn btn-sm btn-outline-danger">
                    <i class="bi bi-trash"></i> Eliminar</a>
            </td>
        </tr>
    </tbody>
</table>
```

El primer enlace de eliminación solo abre la confirmación. Nunca ejecute una modificación directamente desde un `GET`.

## Paso 6 — Confirmación de baja `productos/eliminar.html`

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Eliminar producto — ERP Balmis</title>
</head>
<body>
<th:block th:fragment="main-content">

    <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
            <h1 class="h3 fw-bold mb-0">Eliminar producto</h1>
            <p class="text-muted mb-0">Esta acción no se puede deshacer</p>
        </div>
    </div>

    <div class="card border-danger">
        <div class="card-body">

            <div class="alert alert-warning" role="alert">
                ¿Estás seguro de que quieres eliminar el producto
                <strong th:text="${producto.referencia}"></strong>?
            </div>

            <dl class="row">
                <dt class="col-sm-3">Referencia</dt>
                <dd class="col-sm-9" th:text="${producto.referencia}"></dd>

                <dt class="col-sm-3">Descripción</dt>
                <dd class="col-sm-9" th:text="${producto.descripcion}"></dd>

                <dt class="col-sm-3">Precio venta</dt>
                <dd class="col-sm-9" th:text="${#numbers.formatDecimal(producto.precioVenta, 1, 2)} + ' €'"></dd>

                <dt class="col-sm-3">Stock actual</dt>
                <dd class="col-sm-9" th:text="${producto.stock}"></dd>
            </dl>

            <hr />

            <form th:action="@{/productos/{id}/eliminar(id=${producto.id})}" method="post"
                  class="d-flex gap-2">
                <button type="submit" class="btn btn-danger">Sí, eliminar</button>
                <a th:href="@{/productos}" class="btn btn-outline-secondary">← Volver</a>
            </form>

        </div>
    </div>

</th:block>
</body>
</html>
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