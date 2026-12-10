---
title: "Reto 3: La capa de servicios"
description: "Transición desde controladores MVC que inyectan repositorios hacia servicios y DTO de lectura para Productos y Clientes, conservando Thymeleaf."
---

> **Reto anterior:** [Reto 2 — La Vista](/sge/retos/reto2)  
> **Unidad de apoyo:** [UD5b — Peticiones MVC y controladores web](/sge/spring/ud5b)

## Objetivo

Refactorizar los listados de **Productos** y **Clientes** del Reto 2 para introducir la arquitectura por capas sin cambiar la experiencia MVC:

- los controladores siguen siendo `@Controller`;
- las respuestas siguen siendo páginas Thymeleaf;
- `Model` continúa transportando los datos que necesita cada vista;
- los controladores dejan de inyectar repositorios;
- aparecen servicios de lectura;
- las vistas reciben DTO de salida, no entidades JPA.

> La [UD5c — DTOs, validación y arquitectura por capas](/sge/spring/ud5c) continuará después con DTO de entrada, validación, escritura y transacciones. El [Reto 4](/sge/retos/reto4) completará el CRUD MVC sobre esta base.

---

## Índice

1. [Punto de partida](#1-punto-de-partida)
2. [Arquitectura que se construye](#2-arquitectura-que-se-construye)
3. [DTO de lectura](#3-dto-de-lectura)
4. [Servicios de consulta](#4-servicios-de-consulta)
5. [Controladores MVC](#5-controladores-mvc)
6. [Vistas Thymeleaf](#6-vistas-thymeleaf)
7. [Ejecución y pruebas](#7-ejecución-y-pruebas)
8. [Estructura esperada](#8-estructura-esperada)
9. [Criterios de aceptación y entrega](#9-criterios-de-aceptación-y-entrega)

---

## 1. Punto de partida

Parte del proyecto terminado en el Reto 2. Debes poder:

- abrir `http://localhost:9000/clientes`;
- abrir `http://localhost:9000/productos`;
- ver los registros insertados en H2;
- identificar `ClienteController`, `ProductoController`, sus repositorios y sus plantillas.

### Copia del proyecto

1. En tu carpeta `workspace-spring`, conserva una copia de seguridad del proyecto del Reto 2.
2. Renombra el original terminado como `reto2`.
3. Duplica ese proyecto y renómbralo como `spring`.
4. Abre `spring` en VS Code y comprueba que compila antes de empezar.

```bash
mvn test
mvn spring-boot:run
```

---

## 2. Arquitectura que se construye

En el Reto 2 los controladores llaman directamente a los repositorios:

```text
Navegador
    │
    ▼
@Controller ──> JpaRepository ──> entidad JPA
    │
    └──> Model ──> Thymeleaf ──> HTML
```

Al terminar este reto, Productos y Clientes seguirán este flujo:

```text
Navegador
    │
    ▼
@Controller
    │ DTO de lectura
    ▼
@Service
    │ reglas y conversión
    ▼
JpaRepository
    │ entidad JPA
    ▼
Base de datos
```

El resultado visible no debe cambiar: los usuarios siguen abriendo páginas HTML y recorriendo la aplicación con enlaces normales. Sí cambia la organización interna:

| Capa | Responsabilidad en este reto |
|---|---|
| Controlador | Recibir la petición, llamar al servicio, completar `Model` y elegir la vista |
| Servicio | Consultar el repositorio y convertir entidades a DTO |
| Repositorio | Acceder a las entidades JPA |
| DTO | Definir qué información puede salir hacia la vista |
| Thymeleaf | Mostrar los datos recibidos en el `Model` |

---

## 3. DTO de lectura

Crea la carpeta `dto` junto a `controller`, `entity`, `repository` y `service`.

Un DTO de lectura es inmutable porque la plantilla solo lo consume. Un `record` encaja bien para esta finalidad y hace explícitas todas las propiedades que se exponen.

### `ClienteDTO.java`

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
) {
}
```

No se incluye `fechaModificacion`: la vista actual no necesita mostrarlo. El identificador sí se conserva para poder construir enlaces y consultar un detalle.

### `ProductoDTO.java`

```java
package com.iesdoctorbalmis.spring.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProductoDTO(
        Long id,
        String referencia,
        String descripcion,
        BigDecimal precioVenta,
        BigDecimal precioCoste,
        Integer stock,
        LocalDate fechaAlta,
        Boolean activo
) {
}
```

Los componentes del `record` generan accesores como `cliente.nombre()` y `producto.precioVenta()`. Thymeleaf permite seguir escribiendo `${cliente.nombre}` y `${producto.precioVenta}`.

---

## 4. Servicios de consulta

Crea la carpeta `service`. Cada servicio:

1. inyecta su repositorio por constructor;
2. ofrece una operación para listar;
3. ofrece una operación para buscar por identificador;
4. convierte la entidad al DTO de lectura;
5. no depende de `Model`, de Thymeleaf ni de rutas MVC.

Las consultas pueden declararse con `@Transactional(readOnly = true)`. Así se indica la naturaleza de la operación y Spring puede mantener la transacción de lectura cuando sea necesaria.

### Excepción compartida

Los servicios necesitan expresar que no se encontró un registro. Crea:

```java
package com.iesdoctorbalmis.spring.service;

public class RecursoNoEncontradoException extends RuntimeException {

    public RecursoNoEncontradoException(String recurso, Long id) {
        super(recurso + " con id " + id + " no encontrado");
    }
}
```

### `ClienteService.java`

```java
package com.iesdoctorbalmis.spring.service;

import com.iesdoctorbalmis.spring.dto.ClienteDTO;
import com.iesdoctorbalmis.spring.entity.Cliente;
import com.iesdoctorbalmis.spring.repository.ClienteRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ClienteService {

    private final ClienteRepository clienteRepository;

    public ClienteService(ClienteRepository clienteRepository) {
        this.clienteRepository = clienteRepository;
    }

    @Transactional(readOnly = true)
    public List<ClienteDTO> listarTodos() {
        return clienteRepository.findAll().stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClienteDTO buscarPorId(Long id) {
        Cliente cliente = clienteRepository.findById(id)
                .orElseThrow(() ->
                        new RecursoNoEncontradoException("Cliente", id));

        return toDTO(cliente);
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

### `ProductoService.java`

```java
package com.iesdoctorbalmis.spring.service;

import com.iesdoctorbalmis.spring.dto.ProductoDTO;
import com.iesdoctorbalmis.spring.entity.Producto;
import com.iesdoctorbalmis.spring.repository.ProductoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductoService {

    private final ProductoRepository productoRepository;

    public ProductoService(ProductoRepository productoRepository) {
        this.productoRepository = productoRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductoDTO> listarTodos() {
        return productoRepository.findAll().stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductoDTO buscarPorId(Long id) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() ->
                        new RecursoNoEncontradoException("Producto", id));

        return toDTO(producto);
    }

    private ProductoDTO toDTO(Producto producto) {
        return new ProductoDTO(
                producto.getId(),
                producto.getReferencia(),
                producto.getDescripcion(),
                producto.getPrecioVenta(),
                producto.getPrecioCoste(),
                producto.getStock(),
                producto.getFechaAlta(),
                producto.getActivo());
    }
}
```

La conversión se mantiene explícita en el servicio. No se utiliza automáticamente toda la entidad como origen de datos de la vista.

---

## 5. Controladores MVC

Sustituye la dependencia del repositorio por la dependencia del servicio. Conserva `@Controller`, `@RequestMapping`, `@GetMapping`, `Model` y los nombres de las vistas existentes.

### `ClienteController.java`

```java
package com.iesdoctorbalmis.spring.controller;

import com.iesdoctorbalmis.spring.service.ClienteService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
@RequestMapping("/clientes")
public class ClienteController {

    private final ClienteService clienteService;

    public ClienteController(ClienteService clienteService) {
        this.clienteService = clienteService;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("clientes", clienteService.listarTodos());
        return "clientes/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute("cliente", clienteService.buscarPorId(id));
        return "clientes/detalle";
    }
}
```

### `ProductoController.java`

```java
package com.iesdoctorbalmis.spring.controller;

import com.iesdoctorbalmis.spring.service.ProductoService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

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

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute("producto", productoService.buscarPorId(id));
        return "productos/detalle";
    }
}
```

Los dos controladores tienen ahora una sola decisión de presentación: transformar una operación del servicio en una vista y sus atributos.

No modifiques `HomeController` ni `EmpleadoController` en este reto si ya funcionan. La transición solicitada se concentra en los dos módulos indicados.

---

## 6. Vistas Thymeleaf

Los listados existentes pueden conservar sus columnas porque los DTO contienen los mismos datos que se mostraban. Añade un enlace al detalle en cada fila.

### Enlace en `clientes/lista.html`

Localiza la fila de la tabla y añade una última celda completa:

```html
<tr th:each="cliente : ${clientes}">
    <td th:text="${cliente.codigoCliente}"></td>
    <td th:text="${cliente.nombre}"></td>
    <td th:text="${cliente.email}"></td>
    <td th:text="${cliente.telefono}"></td>
    <td th:text="${cliente.tipoCliente}"></td>
    <td th:text="${#temporals.format(cliente.fechaAlta, 'dd/MM/yyyy')}"></td>
    <td>
        <a class="btn btn-sm btn-outline-primary"
           th:href="@{/clientes/{id}(id=${cliente.id})}">
            Ver detalle
        </a>
    </td>
</tr>
```

### `clientes/detalle.html`

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title th:text="|Cliente ${cliente.codigoCliente}|">Cliente</title>
</head>
<body>
<th:block th:fragment="main-content">
    <h1 class="balmis-title h3"
        th:text="${cliente.nombre}">Nombre del cliente</h1>

    <dl class="row">
        <dt class="col-sm-3">Código</dt>
        <dd class="col-sm-9" th:text="${cliente.codigoCliente}"></dd>

        <dt class="col-sm-3">Email</dt>
        <dd class="col-sm-9" th:text="${cliente.email}"></dd>

        <dt class="col-sm-3">Teléfono</dt>
        <dd class="col-sm-9"
            th:text="${cliente.telefono} ?: 'No informado'"></dd>

        <dt class="col-sm-3">Tipo</dt>
        <dd class="col-sm-9" th:text="${cliente.tipoCliente}"></dd>

        <dt class="col-sm-3">Fecha de alta</dt>
        <dd class="col-sm-9"
            th:text="${#temporals.format(cliente.fechaAlta, 'dd/MM/yyyy')}"></dd>
    </dl>

    <a class="btn btn-outline-secondary" th:href="@{/clientes}">
        Volver al listado
    </a>
</th:block>
</body>
</html>
```

### Enlace en `productos/lista.html`

```html
<tr th:each="producto : ${productos}">
    <td th:text="${producto.referencia}"></td>
    <td th:text="${producto.descripcion}"></td>
    <td th:text="${#numbers.formatDecimal(producto.precioVenta, 1, 2)} + ' €'"></td>
    <td th:text="${#numbers.formatDecimal(producto.precioCoste, 1, 2)} + ' €'"></td>
    <td th:text="${producto.stock}"></td>
    <td th:text="${#temporals.format(producto.fechaAlta, 'dd/MM/yyyy')}"></td>
    <td th:text="${producto.activo} ? 'Sí' : 'No'"></td>
    <td>
        <a class="btn btn-sm btn-outline-primary"
           th:href="@{/productos/{id}(id=${producto.id})}">
            Ver detalle
        </a>
    </td>
</tr>
```

### `productos/detalle.html`

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title th:text="|Producto ${producto.referencia}|">Producto</title>
</head>
<body>
<th:block th:fragment="main-content">
    <h1 class="balmis-title h3"
        th:text="${producto.descripcion}">Descripción del producto</h1>

    <dl class="row">
        <dt class="col-sm-3">Referencia</dt>
        <dd class="col-sm-9" th:text="${producto.referencia}"></dd>

        <dt class="col-sm-3">Precio de venta</dt>
        <dd class="col-sm-9"
            th:text="${#numbers.formatDecimal(producto.precioVenta, 1, 2)} + ' €'"></dd>

        <dt class="col-sm-3">Precio de coste</dt>
        <dd class="col-sm-9"
            th:text="${#numbers.formatDecimal(producto.precioCoste, 1, 2)} + ' €'"></dd>

        <dt class="col-sm-3">Stock</dt>
        <dd class="col-sm-9" th:text="${producto.stock}"></dd>

        <dt class="col-sm-3">Fecha de alta</dt>
        <dd class="col-sm-9"
            th:text="${#temporals.format(producto.fechaAlta, 'dd/MM/yyyy')}"></dd>

        <dt class="col-sm-3">Estado</dt>
        <dd class="col-sm-9"
            th:text="${producto.activo} ? 'Activo' : 'Inactivo'"></dd>
    </dl>

    <a class="btn btn-outline-secondary" th:href="@{/productos}">
        Volver al listado
    </a>
</th:block>
</body>
</html>
```

Las plantillas no necesitan conocer repositorios ni servicios. Para confirmar que realmente reciben DTO, no intentes acceder desde ellas a una propiedad que exista en la entidad pero no hayas añadido al `record`.

---

## 7. Ejecución y pruebas

Ejecuta la aplicación:

```bash
mvn spring-boot:run
```

### Rutas que deben funcionar

| Ruta | Resultado esperado |
|---|---|
| `/` | Panel de control del Reto 2 |
| `/clientes` | Listado HTML generado desde `List<ClienteDTO>` |
| `/clientes/1` | Detalle HTML de ese cliente, si existe el id |
| `/productos` | Listado HTML generado desde `List<ProductoDTO>` |
| `/productos/1` | Detalle HTML de ese producto, si existe el id |
| `/empleados` | Listado anterior, sin cambios |

### Pruebas manuales

1. Compila y ejecuta sin errores.
2. Abre ambos listados y comprueba que aparecen los mismos datos del Reto 2.
3. Pulsa **Ver detalle** en dos clientes diferentes.
4. Pulsa **Ver detalle** en dos productos diferentes.
5. Comprueba que los precios, las fechas y los tipos conservan su formato.
6. Vuelve al listado mediante cada botón.
7. Reinicia el servidor y repite las pruebas.
8. Busca en ambos controladores: no deben existir imports ni atributos de `ClienteRepository` o `ProductoRepository`.
9. Busca en las vistas: todos los datos mostrados deben pertenecer a los DTO definidos.
10. Abre un identificador inexistente y confirma que el error se detecta, aunque todavía no se personalice su página.

### Prueba automática recomendada

Comprueba al menos que ambos controladores reciben servicios:

```java
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.iesdoctorbalmis.spring.controller.ClienteController;
import com.iesdoctorbalmis.spring.controller.ProductoController;

@SpringBootTest
class ControladoresMvcTest {

    @Autowired
    private ClienteController clienteController;

    @Autowired
    private ProductoController productoController;

    @Test
    void cargaLosControladoresConSusServicios() {
        assertNotNull(clienteController);
        assertNotNull(productoController);
    }
}
```

La comprobación visual es imprescindible: el contexto puede arrancar aunque una expresión Thymeleaf esté mal construida.

---

## 8. Estructura esperada

```text
src/
└── main/
    ├── java/com/iesdoctorbalmis/spring/
    │   ├── Application.java
    │   ├── controller/
    │   │   ├── ClienteController.java
    │   │   ├── EmpleadoController.java
    │   │   ├── HomeController.java
    │   │   └── ProductoController.java
    │   ├── dto/
    │   │   ├── ClienteDTO.java
    │   │   └── ProductoDTO.java
    │   ├── entity/
    │   ├── repository/
    │   └── service/
    │       ├── ClienteService.java
    │       ├── ProductoService.java
    │       └── RecursoNoEncontradoException.java
    └── resources/templates/
        ├── fragments/
        │   └── layout.html
        ├── clientes/
        │   ├── detalle.html
        │   └── lista.html
        ├── empleados/
        │   └── lista.html
        └── productos/
            ├── detalle.html
            └── lista.html
```

`pom.xml`, `application.properties`, `import.sql` y las entidades no necesitan cambios para aplicar esta transición.

---

## 9. Criterios de aceptación y entrega

### Criterios técnicos

- Los listados funcionan desde el navegador y conservan su diseño.
- Existen páginas de detalle para Productos y Clientes.
- `ClienteController` inyecta únicamente `ClienteService`.
- `ProductoController` inyecta únicamente `ProductoService`.
- Los servicios inyectan sus repositorios por constructor.
- Ninguna vista recibe directamente una entidad `Cliente` o `Producto`.
- Los DTO de lectura contienen solo los datos necesarios.
- La conversión entidad-DTO está en el servicio.
- `mvn test` termina correctamente.
- No se han creado rutas ni dependencias para otra interfaz.

### Requisitos de entrega

1. **Repositorio:** crea `Reto3_Apellido1_Nombre`, por ejemplo `Reto3_Estañ_Luis`.
2. **Commits:** usa mensajes descriptivos, como `Añadir DTO de clientes y productos` o `Refactorizar controladores MVC a servicios`.
3. **`.gitignore`:** conserva al menos:

   ```text
   target/
   .DS_Store
   .vscode/
   .idea/
   *.log
   ```

4. **README.md:** incluye título, objetivo, pasos de ejecución y rutas de prueba.
5. **Rama:** sube el resultado a `main`.
6. **Acceso:** comprueba que el profesor puede acceder al repositorio.
7. **Evidencia:** entrega una captura de cada listado y de cada pantalla de detalle.

Con este reto queda preparada la frontera `controlador → servicio → repositorio`. El Reto 4 reutilizará los servicios y añadirá DTO de entrada, validación y operaciones completas desde formularios MVC.
