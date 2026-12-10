---
title: "Reto 7: Empleados y Usuarios"
description: "UD7 — modelo de identidad con Empleado y Usuario, relación one-to-one opcional, servicio transaccional y CRUD MVC."
---

> **Prerrequisito:** `erpbalmis_6`, con la API REST de Productos, Clientes, Proveedores, Ventas y Compras ya funcional y la capa de servicios sin duplicar lógica.  
> **Conceptos teóricos:** entidades asociadas, `@OneToOne`, unicidad, transacciones y DTO que no exponen contraseñas. Consulta [UD7 — API, identidad y seguridad](/sge/spring/ud7).

## Objetivo

Crear conjuntamente el modelo laboral y el modelo de acceso:

- `Empleado`: identidad laboral de una persona en el ERP.
- `Usuario`: cuenta que permite identificarse en el sistema.
- Relación **uno a uno opcional**: puede haber un empleado sin cuenta y una cuenta técnica sin empleado, pero una cuenta no puede pertenecer a dos personas.
- CRUD MVC con un formulario que permite dar de alta al empleado, crear una cuenta nueva o vincular una cuenta disponible.

```text
Empleado   0..1 ───────── 0..1   Usuario
```

Spring Security **todavía no se configura** en este reto. Se prepara la información necesaria para usarla en el Reto 8.

## Punto de partida

Parte de `erpbalmis_6` y guarda el resultado como `erpbalmis_7`.

Antes de empezar deben estar disponibles:

- arquitectura MVC + Service + Repository;
- DTO y validación con Bean Validation;
- excepciones de dominio y mensajes de formulario;
- datos de negocio de módulos anteriores.

No hay que añadir filtros, login, JWT, `sec:authorize` ni reglas por rol. Las contraseñas se almacenarán temporalmente como dato del modelo, pero no se autentica con ellas hasta el Reto 8 y **nunca** se muestran en una respuesta.

## Diseño de datos

### Entidad `Usuario`

```java
@Entity
@Table(name = "usuarios")
@Getter @Setter
@NoArgsConstructor
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Size(min = 3, max = 50)
    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @NotBlank
    @Column(nullable = false)
    private String password;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RolUsuario rol;

    @Column(nullable = false)
    private boolean activo = true;

    @OneToOne(mappedBy = "usuario", fetch = FetchType.LAZY)
    private Empleado empleado;
}
```

```java
public enum RolUsuario {
    ADMIN, MANAGER, EMPLEADO
}
```

`password` nunca debe incluirse en un DTO de salida, en un `toString()` automático ni en un listado de depuración. En el Reto 8 se almacenará un hash BCrypt; no se debe asumir que el valor actual ya está cifrado solo por existir.

### Entidad `Empleado`

```java
@Entity
@Table(
    name = "empleados",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_empleado_numero", columnNames = "numero_empleado"),
        @UniqueConstraint(name = "uk_empleado_email", columnNames = "email"),
        @UniqueConstraint(name = "uk_empleado_usuario", columnNames = "usuario_id")
    }
)
@Getter @Setter
@NoArgsConstructor
public class Empleado {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(name = "numero_empleado", nullable = false, length = 30)
    private String numeroEmpleado;

    @NotBlank
    @Column(nullable = false, length = 80)
    private String nombre;

    @NotBlank
    @Column(nullable = false, length = 120)
    private String apellidos;

    @NotBlank @Email
    @Column(nullable = false, length = 120)
    private String email;

    @NotBlank
    @Column(nullable = false, length = 80)
    private String cargo;

    @NotBlank
    @Column(nullable = false, length = 80)
    private String departamento;

    @NotNull
    private LocalDate fechaIncorporacion;

    @Column(nullable = false)
    private boolean activo = true;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", unique = true)
    private Usuario usuario;
}
```

`unique = true` en `usuario_id` y la restricción única en BD impiden asociar la misma cuenta a dos empleados, incluso ante peticiones concurrentes.

> El diseño anterior de tipo `ManyToOne` no es válido para esta secuencia: una colección laboral no necesita compartir cuenta entre empleados y la propia cuenta técnica debe seguir siendo opcional. Se usa **`@OneToOne` opcional** en ambos sentidos.

## DTO

### Petición combinada

```java
public class EmpleadoRequestDTO {

    @NotBlank
    private String numeroEmpleado;

    @NotBlank
    private String nombre;

    @NotBlank
    private String apellidos;

    @NotBlank @Email
    private String email;

    @NotBlank
    private String cargo;

    @NotBlank
    private String departamento;

    @NotNull @PastOrPresent
    private LocalDate fechaIncorporacion;

    private boolean activo = true;

    // Cuenta existente opcional
    private Long usuarioId;

    // Cuenta nueva opcional
    @Size(min = 3, max = 50)
    private String username;

    @Size(min = 8, max = 100)
    private String password;

    private RolUsuario rol = RolUsuario.EMPLEADO;
    private boolean usuarioActivo = true;

    // getters y setters
}
```

La validación condicionada (`usuarioId` o cuenta nueva, nunca ambos; contraseña obligatoria solo al crear cuenta) se realiza en el servicio. Puede encapsularse también con anotaciones de clase, pero no conviene obligar siempre `username/password` para un empleado sin cuenta.

### Salida

```java
public record EmpleadoDTO(
        Long id,
        String numeroEmpleado,
        String nombre,
        String apellidos,
        String email,
        String cargo,
        String departamento,
        LocalDate fechaIncorporacion,
        boolean activo,
        Long usuarioId,
        String usuarioUsername,
        RolUsuario usuarioRol,
        Boolean usuarioActivo) {}
```

No contiene `password`. Si no hay usuario, los cuatro últimos valores son `null`.

## Repositorios

```java
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
    Optional<Usuario> findByUsername(String username);
    boolean existsByUsername(String username);
    List<Usuario> findByEmpleadoIsNull();
}

public interface EmpleadoRepository extends JpaRepository<Empleado, Long> {
    Optional<Empleado> findByEmail(String email);
    Optional<Empleado> findByNumeroEmpleado(String numeroEmpleado);
    boolean existsByUsuarioIdAndIdNot(Long usuarioId, Long id);
}
```

La consulta `findByEmpleadoIsNull()` alimenta el selector de cuentas técnicas disponibles. La constraint de BD es la garantía final.

## Servicio transaccional

El alta laboral y la creación/vinculación de la cuenta deben formar una única transacción. Si falta un dato, se duplica el username o ya está vinculada la cuenta, no debe quedar una entidad huérfana.

```java
@Service
@Transactional(readOnly = true)
public class EmpleadoService {

    private final EmpleadoRepository empleadoRepository;
    private final UsuarioRepository usuarioRepository;

    public EmpleadoService(
            EmpleadoRepository empleadoRepository,
            UsuarioRepository usuarioRepository) {
        this.empleadoRepository = empleadoRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public List<EmpleadoDTO> listarTodos() {
        return empleadoRepository.findAll().stream()
                .map(this::toDTO).toList();
    }

    public EmpleadoDTO buscarPorId(Long id) {
        return toDTO(obtenerEntidad(id));
    }

    public List<Usuario> listarUsuariosDisponibles(Long empleadoId) {
        return usuarioRepository.findAll().stream()
                .filter(u -> u.getEmpleado() == null
                        || (empleadoId != null
                            && empleadoId.equals(u.getEmpleado().getId())))
                .toList();
    }

    @Transactional
    public EmpleadoDTO crear(EmpleadoRequestDTO request) {
        validarNumeroYEmail(request, null);

        Empleado empleado = new Empleado();
        aplicarDatosLaborales(empleado, request);
        Usuario usuario = resolverUsuario(request, null);
        empleado.setUsuario(usuario);
        if (usuario != null) {
            usuario.setEmpleado(empleado);
        }
        return toDTO(empleadoRepository.save(empleado));
    }

    @Transactional
    public EmpleadoDTO actualizar(Long id, EmpleadoRequestDTO request) {
        Empleado empleado = obtenerEntidad(id);
        validarNumeroYEmail(request, id);
        aplicarDatosLaborales(empleado, request);
        Usuario anterior = empleado.getUsuario();
        Usuario nuevo = resolverUsuario(request, anterior);
        if (anterior != null
                && (nuevo == null
                    || !anterior.getId().equals(nuevo.getId()))) {
            anterior.setEmpleado(null);
        }
        empleado.setUsuario(nuevo);
        if (nuevo != null) {
            nuevo.setEmpleado(empleado);
        }
        return toDTO(empleado);
    }

    @Transactional
    public void eliminar(Long id) {
        Empleado empleado = obtenerEntidad(id);
        // Se elimina la ficha; la cuenta se conserva como cuenta técnica disponible.
        if (empleado.getUsuario() != null) {
            empleado.getUsuario().setEmpleado(null);
            empleado.setUsuario(null);
        }
        empleadoRepository.delete(empleado);
    }

    private Usuario resolverUsuario(
            EmpleadoRequestDTO request, Usuario usuarioActual) {
        boolean vinculaExistente = request.getUsuarioId() != null;
        boolean creaNuevo = request.getUsername() != null
                && !request.getUsername().isBlank();

        if (vinculaExistente && creaNuevo) {
            throw new DatosIncoherentesException(
                    "Selecciona una cuenta existente o crea una nueva, no ambas");
        }
        if (vinculaExistente) {
            Usuario usuario = usuarioRepository.findById(request.getUsuarioId())
                    .orElseThrow(() ->
                            new RecursoNoEncontradoException(
                                    "Usuario", request.getUsuarioId()));
            if (usuario.getEmpleado() != null
                    && (usuarioActual == null
                        || !usuario.getId().equals(usuarioActual.getId()))) {
                throw new ConflictoNegocioException(
                        "La cuenta ya está vinculada a otro empleado");
            }
            usuario.setRol(request.getRol());
            usuario.setActivo(request.isUsuarioActivo());
            return usuario;
        }
        if (creaNuevo) {
            if (usuarioActual != null) {
                throw new ConflictoNegocioException(
                        "La cuenta existente debe editarse o desvincularse primero");
            }
            if (usuarioRepository.existsByUsername(request.getUsername())) {
                throw new ConflictoNegocioException(
                        "Ya existe una cuenta con ese nombre de usuario");
            }
            if (request.getPassword() == null || request.getPassword().length() < 8) {
                throw new DatosIncoherentesException(
                        "Una cuenta nueva necesita una contraseña de al menos 8 caracteres");
            }
            Usuario usuario = new Usuario();
            usuario.setUsername(request.getUsername().trim());
            usuario.setPassword(request.getPassword());
            usuario.setRol(request.getRol());
            usuario.setActivo(request.isUsuarioActivo());
            return usuarioRepository.save(usuario);
        }
        return null;
    }

    private void validarNumeroYEmail(EmpleadoRequestDTO request, Long idActual) {
        empleadoRepository.findByNumeroEmpleado(request.getNumeroEmpleado())
                .filter(e -> !e.getId().equals(idActual))
                .ifPresent(e -> {
                    throw new ConflictoNegocioException(
                            "El número de empleado ya está registrado");
                });
        empleadoRepository.findByEmail(request.getEmail())
                .filter(e -> !e.getId().equals(idActual))
                .ifPresent(e -> {
                    throw new EmailDuplicadoException(request.getEmail());
                });
    }
}
```

Puntos críticos:

- `resolverUsuario()` no recibe `usuarioId` y datos de cuenta nueva simultáneamente.
- La cuenta solo se guarda durante la misma transacción que el empleado.
- Actualizar una contraseña no forma parte de este CRUD; se incorporará como operación separada en Seguridad.
- La comparación de cuentas se basa en IDs; no depende de implementar `equals` en una entidad JPA.
- Al vincular una cuenta al empleado, la BD y el servicio deben mantener coherente el lado inverso si se muestra `usuario.getEmpleado()`.

## Controlador MVC

```java
@Controller
@RequestMapping("/empleados")
public class EmpleadoController {

    private final EmpleadoService empleadoService;

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("empleados", empleadoService.listarTodos());
        return "empleados/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute("empleado", empleadoService.buscarPorId(id));
        return "empleados/detalle";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model model) {
        EmpleadoRequestDTO form = new EmpleadoRequestDTO();
        form.setFechaIncorporacion(LocalDate.now());
        prepararFormulario(model, form, false, null);
        return "empleados/formulario";
    }

    @PostMapping("/nuevo")
    public String crear(
            @Valid @ModelAttribute("empleadoForm") EmpleadoRequestDTO form,
            BindingResult binding,
            Model model,
            RedirectAttributes redirect) {
        if (binding.hasErrors()) {
            prepararFormulario(model, form, false, null);
            return "empleados/formulario";
        }
        try {
            empleadoService.crear(form);
            redirect.addFlashAttribute("mensajeExito",
                    "Empleado creado correctamente");
            return "redirect:/empleados";
        } catch (EmailDuplicadoException | ConflictoNegocioException ex) {
            binding.rejectValue("email", "duplicado", ex.getMessage());
            prepararFormulario(model, form, false, null);
            return "empleados/formulario";
        }
    }

    private void prepararFormulario(
            Model model, EmpleadoRequestDTO form,
            boolean modoEdicion, Long empleadoId) {
        model.addAttribute("empleadoForm", form);
        model.addAttribute("modoEdicion", modoEdicion);
        model.addAttribute("empleadoId", empleadoId);
        model.addAttribute("usuarios",
                empleadoService.listarUsuariosDisponibles(empleadoId));
        model.addAttribute("roles", RolUsuario.values());
    }
}
```

Completa los endpoints `GET/POST /{id}/editar` y `GET/POST /{id}/eliminar` con el patrón de los CRUD anteriores. En edición:

- rellena el DTO desde `EmpleadoDTO`;
- no introduzcas la contraseña almacenada;
- permite conservar, sustituir o quitar la vinculación;
- conserva un formulario y un mensaje de error coherentes si el username ya existe.

## Formulario combinado

Presenta dos secciones claras:

```html
<form th:action="${modoEdicion}
        ? @{/empleados/{id}/editar(id=${empleadoId})}
        : @{/empleados/nuevo}"
      th:object="${empleadoForm}" method="post">

    <h2>Datos del empleado</h2>
    <input class="form-control" th:field="*{numeroEmpleado}">
    <div class="invalid-feedback" th:errors="*{numeroEmpleado}"></div>
    <!-- nombre, apellidos, email, cargo, departamento,
         fechaIncorporacion y activo -->

    <h2>Cuenta de acceso (opcional)</h2>
    <select class="form-select" th:field="*{usuarioId}">
        <option value="">— Sin cuenta vinculada —</option>
        <option th:each="usuario : ${usuarios}"
                th:value="${usuario.id}"
                th:text="${usuario.username} + ' (' + ${usuario.rol} + ')'">
        </option>
    </select>

    <p class="form-text">
        Para crear una cuenta nueva, deja vacío el selector.
    </p>
    <input class="form-control" th:field="*{username}" autocomplete="username">
    <input class="form-control" type="password"
           th:field="*{password}" autocomplete="new-password">
    <select class="form-select" th:field="*{rol}">
        <option th:each="rol : ${roles}" th:value="${rol}" th:text="${rol}"></option>
    </select>
    <input class="form-check-input" type="checkbox" th:field="*{usuarioActivo}">
</form>
```

El formulario no debe ofrecer a la vez una cuenta existente y una nueva sin explicar qué se ha seleccionado. En edición, un bloque «Cambiar contraseña» separado puede mostrarse desactivado hasta el Reto 8.

## Vistas

### Lista

Columnas mínimas:

- número;
- nombre completo;
- cargo y departamento;
- usuario vinculado (o «Sin cuenta»);
- estado;
- acciones Ver/Editar/Eliminar.

### Detalle

Muestra email, incorporación y estado del empleado. Si hay cuenta, muestra `usuarioUsername`, rol y activo, **nunca la contraseña**.

### Confirmación de baja

La baja se ejecuta por `POST`, no por un enlace con efecto lateral. Decide y documenta que la cuenta queda como cuenta técnica al borrar la ficha; no la borres implícitamente.

## Datos iniciales

Añade al menos:

- un empleado vinculado a `admin`;
- otro vinculado a `manager`;
- un empleado sin cuenta;
- una cuenta técnica sin empleado.

Ejemplo coherente, sin reutilizarlo después como hash seguro:

```sql
INSERT INTO usuarios (username, password, rol, activo)
VALUES ('admin', 'pendiente-bcrypt', 'ADMIN', true);

INSERT INTO empleados
    (numero_empleado, nombre, apellidos, email, cargo, departamento,
     fecha_incorporacion, activo, usuario_id)
VALUES
    ('EMP001', 'Ada', 'López', 'ada@balmis.local', 'Dirección',
     'Administración', '2026-09-01', true, 1);
```

No uses estas contraseñas temporales para probar autenticación. El Reto 8 las reemplazará con hashes BCrypt.

## Pruebas

1. Crear un empleado sin cuenta.
2. Crear empleado + usuario nuevo en una sola petición POST.
3. Provocar username duplicado: formulario conserva datos y no crea empleado.
4. Vincular una cuenta disponible.
5. Intentar vincular esa cuenta a otro empleado: debe producir conflicto y seguir asociada al primero.
6. Editar datos laborales sin perder la relación.
7. Desvincular cuenta, comprobar que no se borra `Usuario`.
8. Borrar la ficha y comprobar la decisión documentada sobre la cuenta.
9. Inspeccionar JSON o Swagger existente: ninguna respuesta contiene `password`.

## Estructura de resultado

```text
erpbalmis_7/
  src/main/java/com/iesdoctorbalmis/spring/
    controller/EmpleadoController.java
    dto/EmpleadoDTO.java
    dto/EmpleadoRequestDTO.java
    entity/Empleado.java
    entity/Usuario.java
    entity/RolUsuario.java
    repository/EmpleadoRepository.java
    repository/UsuarioRepository.java
    service/EmpleadoService.java
  src/main/resources/templates/empleados/
    lista.html
    formulario.html
    detalle.html
    confirmar-eliminar.html
```

## Odoo como referencia funcional

En un ERP, la persona trabajadora y su cuenta de acceso suelen ser conceptos relacionados pero distintos. Aquí se conserva únicamente esa equivalencia funcional simplificada: Odoo puede administrar usuarios y personas de manera más extensa, con permisos, grupos y modelos adicionales que no forman parte del reto.

## Entregable

- Entidades `Empleado`, `Usuario` y `RolUsuario`.
- Relación uno a uno opcional y restricción única en BD.
- DTO de entrada/salida sin exponer contraseña.
- Servicio transaccional para crear, vincular, desvincular y mantener unicidad.
- CRUD MVC completo con formulario combinado.
- Datos iniciales coherentes, sin Spring Security ni JWT todavía.

> **Siguiente:** [Reto 8 — Seguridad MVC con sesión y API con JWT](/sge/retos/reto8)
