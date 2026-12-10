---
title: "Reto 8: Seguridad MVC y JWT"
description: "UD7 — autenticación de Usuarios, sesión HTTP para Thymeleaf, JWT sin estado para REST y autorización por roles."
---

> **Prerrequisitos:** `erpbalmis_7`; entidades `Usuario`, `Empleado` y `RolUsuario`; relación opcional entre ficha y cuenta; aplicación MVC, API REST y Swagger funcionando.  
> **Conceptos teóricos:** autenticación/autorización, BCrypt, `UserDetailsService`, sesión HTTP, JWT, filtros y `sec:authorize`. Consulta [UD7 — API, identidad y seguridad](/sge/spring/ud7).

## Objetivo

Proteger dos interfaces que ya funcionan con estrategias adecuadas para cada una:

- **MVC (`/**`)**: sesión HTTP, formulario `/login`, logout por `POST` y CSRF.
- **API REST (`/api/**`)**: JWT en `Authorization: Bearer ...`, sesión deshabilitada y CSRF innecesario.

Ambas cadenas utilizan el mismo `UsuarioRepository`, `PasswordEncoder` y tres roles (`ADMIN`, `MANAGER`, `EMPLEADO`).

## Punto de partida

Parte de `erpbalmis_7` y guarda el resultado como `erpbalmis_8`.

Antes de añadir seguridad:

1. sustituye las contraseñas temporales del Reto 7 por hashes BCrypt;
2. comprueba que `Usuario` tiene username único, password, rol y activo;
3. mantén la relación con `Empleado` opcional;
4. identifica las operaciones de lectura, escritura y borrado;
5. confirma que `/api/auth/login` no existe todavía.

La seguridad se añade **al final**: no cambia las reglas comerciales de Compras/Ventas ni obliga a duplicar los servicios.

---

## Paso 1 — Dependencias

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>

<dependency>
    <groupId>org.thymeleaf.extras</groupId>
    <artifactId>thymeleaf-extras-springsecurity6</artifactId>
</dependency>

<dependency>
    <groupId>io.jsonwebtoken</groupId>
    <artifactId>jjwt-api</artifactId>
    <version>0.12.6</version>
</dependency>
<dependency>
    <groupId>io.jsonwebtoken</groupId>
    <artifactId>jjwt-impl</artifactId>
    <version>0.12.6</version>
    <scope>runtime</scope>
</dependency>
<dependency>
    <groupId>io.jsonwebtoken</groupId>
    <artifactId>jjwt-jackson</artifactId>
    <version>0.12.6</version>
    <scope>runtime</scope>
</dependency>
```

Si un `dependencyManagement` ya fija JJWT, elimina las versiones duplicadas. No añadas una implementación JWT distinta en paralelo.

## Paso 2 — Contraseñas BCrypt

Spring Security debe comparar la contraseña enviada con un hash, no con texto claro:

```java
@Bean
public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);
}
```

Genera valores temporales para `import.sql` ejecutando un método o herramienta local una vez:

```java
new BCryptPasswordEncoder(12).encode("admin123")
```

Cada ejecución produce un hash diferente, pero todos validan la contraseña original. Los hashes son datos válidos para guardar; la contraseña clara no debe quedar en el repositorio.

```sql
INSERT INTO usuarios (username, password, rol, activo) VALUES
    ('admin',    '$2a$12$...hash...', 'ADMIN',    true),
    ('manager',  '$2a$12$...hash...', 'MANAGER',  true),
    ('empleado', '$2a$12$...hash...', 'EMPLEADO', true);
```

Al crear una cuenta desde `EmpleadoService`, usa ahora:

```java
usuario.setPassword(passwordEncoder.encode(request.getPassword()));
```

No codifiques dos veces la contraseña al editar. Mantén una operación separada `cambiarPassword` para un futuro cambio y nunca vuelvas a escribir una contraseña antigua que el navegador no conoce.

## Paso 3 — `UserDetailsService`

```java
@Service
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    @Override
    public UserDetails loadUserByUsername(String username)
            throws UsernameNotFoundException {
        Usuario usuario = usuarioRepository.findByUsername(username)
                .orElseThrow(() ->
                    new UsernameNotFoundException("Usuario no encontrado"));

        return User.withUsername(usuario.getUsername())
                .password(usuario.getPassword())
                .roles(usuario.getRol().name())
                .disabled(!usuario.isActivo())
                .build();
    }
}
```

`.roles("ADMIN")` añade internamente el prefijo `ROLE_`; por eso las expresiones se escriben `hasRole("ADMIN")`, no `hasRole("ROLE_ADMIN")`.

El mismo servicio se usa durante el login de formulario y para construir la identidad del token. Así no existen dos fuentes de roles o de cuentas activas.

## Paso 4 — Login MVC

Crea `controller/AuthPageController`:

```java
@Controller
public class AuthPageController {

    @GetMapping("/login")
    public String login() {
        return "auth/login";
    }
}
```

Página `templates/auth/login.html`:

```html
<!doctype html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head>
    <meta charset="utf-8">
    <title>Iniciar sesión — ERP Balmis</title>
    <link rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
</head>
<body class="d-flex align-items-center min-vh-100 bg-light">
<main class="container" style="max-width: 440px">
    <div class="card shadow-sm">
        <div class="card-body p-4">
            <h1 class="h4 mb-4 text-center">ERP Balmis</h1>

            <div th:if="${param.error}" class="alert alert-danger">
                Usuario o contraseña incorrectos.
            </div>
            <div th:if="${param.logout}" class="alert alert-success">
                Sesión cerrada correctamente.
            </div>

            <form th:action="@{/login}" method="post">
                <label class="form-label" for="username">Usuario</label>
                <input class="form-control mb-3" id="username"
                       name="username" autocomplete="username" required autofocus>

                <label class="form-label" for="password">Contraseña</label>
                <input class="form-control mb-4" id="password" type="password"
                       name="password" autocomplete="current-password" required>

                <button class="btn btn-primary w-100" type="submit">Entrar</button>
            </form>
        </div>
    </div>
</main>
</body>
</html>
```

Los campos deben llamarse `username` y `password`, salvo que se configure explícitamente otro nombre. Thymeleaf añade CSRF al formulario `th:action`. El logout también será un `POST` protegido.

## Paso 5 — JWT

### Utilidad

```java
@Component
public class JwtUtil {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtUtil(
            @Value("${jwt.secret-base64}") String secretBase64,
            @Value("${jwt.expiration-ms:3600000}") long expirationMs) {
        this.signingKey = Keys.hmacShaKeyFor(
                Decoders.BASE64.decode(secretBase64));
        this.expirationMs = expirationMs;
    }

    public String generarToken(UserDetails user) {
        Date ahora = new Date();
        Date expira = new Date(ahora.getTime() + expirationMs);
        return Jwts.builder()
                .subject(user.getUsername())
                .claim("roles", user.getAuthorities().stream()
                        .map(GrantedAuthority::getAuthority).toList())
                .issuedAt(ahora)
                .expiration(expira)
                .signWith(signingKey)
                .compact();
    }

    public String extraerUsername(String token) {
        return parsear(token).getPayload().getSubject();
    }

    public boolean validar(String token, UserDetails user) {
        return extraerUsername(token).equals(user.getUsername())
                && parsear(token).getPayload().getExpiration().after(new Date());
    }

    private Jws<Claims> parsear(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token);
    }
}
```

Usa un secreto aleatorio de al menos 256 bits y no un mensaje de ejemplo comprometido. `application.properties` puede referenciar una variable:

```properties
jwt.secret-base64=${JWT_SECRET_BASE64}
jwt.expiration-ms=3600000
```

No publiques `JWT_SECRET_BASE64` en el código. Para desarrollo local puede cargarse desde el entorno.

### DTO de login

```java
public record LoginRequestDTO(
        @NotBlank String username,
        @NotBlank String password) {}

public record TokenResponseDTO(String token, String tipo) {}
```

### Filtro

```java
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final UserDetailsService userDetailsService;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            chain.doFilter(request, response);
            return;
        }

        String token = authorization.substring(7);
        try {
            String username = jwtUtil.extraerUsername(token);
            if (username != null
                    && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails details = userDetailsService.loadUserByUsername(username);
                if (jwtUtil.validar(token, details)) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    details, null, details.getAuthorities());
                    authentication.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext()
                            .setAuthentication(authentication);
                }
            }
            chain.doFilter(request, response);
        } catch (JwtException | IllegalArgumentException
                 | UsernameNotFoundException ex) {
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write(objectMapper.writeValueAsString(
                    Map.of("status", 401, "mensaje", "Token JWT inválido o expirado")));
        }
    }
}
```

Un token expirado o con firma incorrecta no debe acabar como `500`. Si el usuario se desactiva después de emitir el token, `loadUserByUsername` conserva el estado `disabled`, pero es importante que el acceso se reevalúe en cada petición.

### Endpoint público de autenticación

```java
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final JwtUtil jwtUtil;

    @PostMapping("/login")
    public ResponseEntity<TokenResponseDTO> login(
            @Valid @RequestBody LoginRequestDTO request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.username(), request.password()));
        UserDetails user = (UserDetails) authentication.getPrincipal();
        return ResponseEntity.ok(
                new TokenResponseDTO(jwtUtil.generarToken(user), "Bearer"));
    }
}
```

No confíes en una excepción de autenticación genérica: configura respuestas `401` para credenciales o token inválidos. Las credenciales correctas con permisos insuficientes producirán después `403`.

---

## Paso 6 — Dos `SecurityFilterChain`

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    @Order(1)
    SecurityFilterChain apiSecurity(
            HttpSecurity http,
            JwtAuthFilter jwtAuthFilter) throws Exception {
        http
            .securityMatcher("/api/**")
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session
                    .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers("/api/auth/login").permitAll()
                    .requestMatchers(HttpMethod.DELETE, "/api/**").hasRole("ADMIN")
                    .requestMatchers(HttpMethod.POST, "/api/**")
                        .hasAnyRole("ADMIN", "MANAGER")
                    .requestMatchers(HttpMethod.PUT, "/api/**")
                        .hasAnyRole("ADMIN", "MANAGER")
                    .requestMatchers(HttpMethod.PATCH, "/api/**")
                        .hasAnyRole("ADMIN", "MANAGER")
                    .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                    .anyRequest().authenticated())
            .exceptionHandling(ex -> ex
                    .authenticationEntryPoint((request, response, auth) -> {
                        response.setStatus(401);
                        response.setContentType("application/json");
                        response.getWriter().write(
                                "{\"status\":401,\"mensaje\":\"Autenticación requerida\"}");
                    })
                    .accessDeniedHandler((request, response, denied) -> {
                        response.setStatus(403);
                        response.setContentType("application/json");
                        response.getWriter().write(
                                "{\"status\":403,\"mensaje\":\"Acceso denegado\"}");
                    }))
            .addFilterBefore(
                    jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    @Order(2)
    SecurityFilterChain mvcSecurity(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers(
                            "/login", "/error", "/css/**", "/js/**", "/images/**",
                            "/swagger-ui/**", "/swagger-ui.html",
                            "/v3/api-docs/**"
                    ).permitAll()
                    .requestMatchers(HttpMethod.POST,
                            "/clientes/*/eliminar",
                            "/productos/*/eliminar",
                            "/proveedores/*/eliminar",
                            "/pedidos/*/eliminar",
                            "/ordenes-compra/*/eliminar",
                            "/empleados/*/eliminar").hasRole("ADMIN")
                    .requestMatchers("/empleados/**")
                        .hasAnyRole("ADMIN", "MANAGER")
                    .requestMatchers(
                            HttpMethod.POST, "/clientes/**",
                            "/productos/**", "/proveedores/**",
                            "/pedidos/**", "/ordenes-compra/**")
                        .hasAnyRole("ADMIN", "MANAGER")
                    .anyRequest().authenticated())
            .formLogin(form -> form
                    .loginPage("/login")
                    .defaultSuccessUrl("/", true)
                    .permitAll())
            .logout(logout -> logout
                    .logoutUrl("/logout")
                    .logoutSuccessUrl("/login?logout")
                    .invalidateHttpSession(true)
                    .deleteCookies("JSESSIONID"));
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
```

La tabla por método debe coincidir con la política funcional. Si una vista GET queda accesible a todo usuario autenticado, las mutaciones del mismo recurso se mantienen para `ADMIN`/`MANAGER`; borrar queda solo para `ADMIN`.

Con `securityMatcher("/api/**")`, la primera cadena no procesa `/login`, `/swagger-ui` ni HTML. La segunda no debe manejar las solicitudes `/api/**`.

Swagger UI requiere acceso público para probar `/api/auth/login`, pero las operaciones de negocio siguen exigiendo token:

```java
.requestMatchers(
    "/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**"
).permitAll()
```

El bean `passwordEncoder()` se define una sola vez; el fragmento inicial del
Paso 2 debe integrarse en `SecurityConfig`, no duplicarse en otra clase.

## Paso 7 — Protección del servidor, no solo botones

La autorización de red o anotaciones protege el endpoint. `sec:authorize` solo mejora la interfaz:

```java
@PreAuthorize("hasRole('ADMIN')")
@PostMapping("/{id}/eliminar")
public String eliminar(@PathVariable Long id) {
    // ...
}
```

Para que `@PreAuthorize` sea efectivo se necesita `@EnableMethodSecurity`.

### Política de referencia

| Operación | EMPLEADO | MANAGER | ADMIN |
|---|:---:|:---:|:---:|
| Listas y detalles | sí | sí | sí |
| Crear/editar | no | sí | sí |
| Confirmar pedido / recibir compra | no | sí | sí |
| Borrar | no | no | sí |
| Gestionar empleados | no | sí | sí |

Comprueba además que la baja de productos/proveedores no rompa claves foráneas: la seguridad no sustituye las reglas de integridad del servicio.

## Paso 8 — Templates con `sec:authorize`

Declara el namespace en el HTML:

```html
<html xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
```

Botones:

```html
<a th:href="@{/clientes/nuevo}"
   class="btn btn-primary"
   sec:authorize="hasAnyRole('ADMIN','MANAGER')">
    Nuevo cliente
</a>

<form th:action="@{/clientes/{id}/eliminar(id=${cliente.id})}"
      method="post"
      sec:authorize="hasRole('ADMIN')">
    <button class="btn btn-danger" type="submit">Eliminar</button>
</form>
```

Navbar:

```html
<div sec:authorize="isAuthenticated()">
    <span sec:authentication="name"></span>
    <form th:action="@{/logout}" method="post" class="d-inline">
        <button type="submit">Cerrar sesión</button>
    </form>
</div>
```

Si el HTML oculta un botón pero el servidor no protege la URL, un cliente puede seguir llamándola manualmente. Prueba siempre ambas capas.

## Paso 9 — Swagger con Bearer

```java
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI openApi() {
        return new OpenAPI()
            .addSecurityItem(new SecurityRequirement().addList("bearerAuth"))
            .components(new Components().addSecuritySchemes(
                "bearerAuth",
                new SecurityScheme()
                    .name("Authorization")
                    .type(SecurityScheme.Type.HTTP)
                    .scheme("bearer")
                    .bearerFormat("JWT")));
    }
}
```

El endpoint de login es público y debe quedar documentado. Los demás:

1. llaman a `POST /api/auth/login`;
2. copian únicamente el token;
3. pulsan **Authorize**;
4. introducen el valor sin escribir otra vez `Bearer `;
5. ejecutan una operación protegida.

## Paso 10 — Pruebas obligatorias

### MVC

1. Abrir `/clientes` sin sesión: redirige a `/login`.
2. Enviar credenciales incorrectas: vuelve a `?error`.
3. Entrar como `EMPLEADO`: puede consultar, no ve ni puede ejecutar alta, edición o borrado.
4. Entrar como `MANAGER`: crea/edita y confirma/recibe, pero no elimina.
5. Entrar como `ADMIN`: puede eliminar.
6. Llamar manualmente una URL prohibida: el servidor responde con acceso denegado.
7. Cerrar sesión con POST: invalida sesión y muestra `/login?logout`.

### API

```text
POST /api/auth/login
Content-Type: application/json

{"username":"admin","password":"admin123"}
```

```text
GET /api/clientes
Authorization: Bearer <token>
```

Comprueba:

| Prueba | Resultado |
|---|---:|
| API sin token | 401 |
| Token mal formado, alterado o expirado | 401 |
| Usuario correcto sin rol suficiente | 403 |
| `EMPLEADO` hace GET | 200 |
| `EMPLEADO` hace POST/PUT/PATCH | 403 |
| `MANAGER` hace DELETE | 403 |
| `ADMIN` hace DELETE | 204 |

Las respuestas 401/403 deben ser JSON en API y no una página HTML de login.

## Estructura final relevante

```text
erpbalmis_8/
  src/main/java/com/iesdoctorbalmis/spring/
    controller/AuthPageController.java
    controller/rest/AuthController.java
    dto/LoginRequestDTO.java
    dto/TokenResponseDTO.java
    security/
      JwtAuthFilter.java
      JwtUtil.java
      SecurityConfig.java
      UserDetailsServiceImpl.java
    config/OpenApiConfig.java
  src/main/resources/
    application.properties
    import.sql
    templates/auth/login.html
    templates/fragments/layout.html
```

## Odoo como referencia funcional

La separación entre sesión para web y token para clientes API es una comparación funcional simplificada con un ERP profesional. La autorización real de Odoo incluye modelos, grupos y reglas de registro más amplios; este reto solo introduce el patrón mínimo equivalente necesario en Spring Security.

## Entregable

- Contraseñas BCrypt y `UserDetailsService`.
- Dos cadenas con sesión MVC y JWT stateless.
- Login/logout visual con CSRF.
- Filtro JWT robusto, endpoint de login y respuestas 401/403.
- Autorización por roles en el servidor y `sec:authorize` en vistas.
- Swagger con esquema Bearer.
- Pruebas de todos los roles y de accesos directos no autorizados.
