---
title: "Repaso 4: Repaso 1ª Evaluación"
description: Práctica de repaso para el examen de la 1ª evaluación. Entidades JPA, repositorios, datos iniciales, listados MVC con Thymeleaf y devolución de datos JSON usando API REST.
---

> **Teoría requerida:** [UD4 — Introducción a Spring Boot](/sge/spring/ud4) · [UD5a — Spring MVC y Thymeleaf](/sge/spring/ud5a) · [UD5b — De MVC a REST](/sge/spring/ud5b)
> **Repasos de referencia:** [Repaso 1](/sge/repaso1eval/repaso4) · [Repaso 2](/sge/repaso1eval/repaso5a) · [Repaso 3](/sge/repaso1eval/repaso5b)

## 📌 Enunciado

Se va a trabajar sobre un proyecto que gestiona el calendario de exámenes del ciclo de 2º DAM semipresencial. Se adjunta el zip con el proyecto iniciado, <a href="/sge/repaso1eval/calendario_base.zip" target="_blank" style="display: inline-block; margin-top: 0rem; padding: 0rem 0.25rem; background-color: #3f51b5; color: white; border-radius: 4px; text-decoration: none;">💾 calendario_base.zip</a>, que incluye lo siguiente:

- Las dependencias configuradas en el **pom.xml**.
- El fichero **application.properties** configurado.
- El fichero **import.sql** con datos de ejemplos.
- Las entidades **Calendario**, **Modulos**, **Profesores** y el enumerado **TipoExamen** configurados.
- En **static**, **img** y **css** completas y páginas html estáticas, funcionando desde **index.html**.

Que no exista "**spring**" en donde se descomprima el zip adjuntado.

Se debe completar la aplicación con los siguientes apartados.

- En **repository** : **CalendarioRepository**, **ModulosRepository** y **ProfesoresRepository**.
- En **controller** : **HomeController**, **CalendarioController**, **ModulosController** y **ProfesoresController**.
- En controller/**rest** : **ModulosRestController** y **ProfesoresRestController**.
- En **template** : la plantilla **fragments/layout.html**, **index.html**, **modulos/modulo.html**, **modulos/lista.html**, **calendario/lista.html** y **profesores/lista.html**, a partir de las páginas estáticas y añadiendo la configuración de **Thymeleaf** necesaria.

La primera pantalla de **inicio** deberá mostrar todos los módulos usando **index.html**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_1_inicio.png)

Se podrá seleccionar un **modulo** para ver su información usando **modulos/modulo.html**.

El enlace estático de cada tarjeta card a "modulos/modulo.html", se tiene que sustituir por: **"@{/modulos/{id}(id=${modulo.id})}"**

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_2_modulo.png)

Desde el menú se mostrará todos los registros de **Calendario** usando **calendario/lista.html**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_3_calendario.png)

Desde el menú se mostrará todos los registros de **Modulos** usando **modulos/lista.html**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_4_modulos.png)

Desde el menú se mostrará todos los registros de **Profesores** usando **profesores/lista.html**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_5_profesores.png)

Se mostrará información del recurso: **localhost:9000/api/modulos**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_6_api_modulos.png)

Se mostrará información del recurso: **localhost:9000/api/módulos/1**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_7_api_modulos_1.png)

Se mostrará información del recurso: **localhost:9000/api/módulos/999**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_8_api_modulos_999.png)

Se mostrará información del recurso: **localhost:9000/api/profesores**.

![Repaso 1ª Eval](/sge/repaso1eval/repaso1eval_9_api_profesores.png)

Al finalizar el proyecto se tendrá que hacer lo siguiente:
- Doble clic en **clean-unlock.cmd**, para quitar archivos no necesarios y ocupar menos espacio.
- Comprimir y entregar.

## 1. Repositorios JPA

Crea los repositorios en el paquete `repository`, extendiendo a `JpaRepository`:

```java
package com.iesdoctorbalmis.spring.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.iesdoctorbalmis.spring.entity.Modulos;

public interface ModulosRepository extends JpaRepository<Modulos, Long> {
    
}
```

```java
package com.iesdoctorbalmis.spring.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.iesdoctorbalmis.spring.entity.Calendario;

public interface CalendarioRepository extends JpaRepository<Calendario, Long> {
    
}
```

```java
package com.iesdoctorbalmis.spring.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.iesdoctorbalmis.spring.entity.Profesores;

public interface ProfesoresRepository extends JpaRepository<Profesores, Long> {
    
}
```

## 2. Plantillas Thymeleaf - Básico

### Layout: fragments/layout.html

Creamos `templates/fragments/layout.html` copiando del fichero `index.html` de la carpeta `static`, desde el principio hasta el inicio de la etiqueta `<main>`, después ponemos `<th:block th:replace="${content}" />`, y teminamos desde el final de la etiqueta `</main>` hasta el final.

```html
<html lang="es">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Inicio — Exámenes</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,700&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" />
    <link rel="stylesheet" href="css/examenes.css" />
</head>
<body class="exam-body">
    <div class="container-fluid py-3">
        <div class="row d-flex justify-content-center align-items-center g-3">
            <div style="text-align: left;" class="col-md-3 col-lg-3 col-xl-2">
                <img id="logo_IES" src="img/Logo_IES.png" class="img-fluid" alt="Logo_IES" />
            </div>
            <div class="col-md-6 col-lg-6 col-xl-8">
                <div class="hero-title">
                    <p><i class="bi bi-calendar2-week"></i> Calendario de Exámenes</p>
                    <small>CFGS DAM · IES Doctor Balmis</small>
                </div>
            </div>
            <div style="text-align: right;" class="col-md-3 col-lg-3 col-xl-2">
                <img id="logo_GVA" src="img/gva.png" class="img-fluid" alt="Logo_GVA" />
            </div>
        </div>
    </div>
    <!-- Menú de navegación con navbar -->
    <nav class="navbar navbar-expand-lg navbar-dark exam-navbar sticky-top">
        <div class="container-fluid px-3">
            <a class="navbar-brand d-flex align-items-center gap-2" href="#">
                <i class="bi bi-mortarboard-fill"></i> Exámenes DAM
            </a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse"
                    data-bs-target="#menuPrincipal" aria-controls="menuPrincipal"
                    aria-expanded="false" aria-label="Mostrar menú">
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="menuPrincipal">
                <ul class="navbar-nav me-auto">
                    <li class="nav-item">
                        <a class="nav-link" href="calendario/lista.html"><i class="bi bi-calendar3"></i> Calendario</a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" href="modulos/lista.html"><i class="bi bi-journal-code"></i> Módulos</a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" href="profesores/lista.html"><i class="bi bi-person-workspace"></i> Profesorado</a>
                    </li>                    
                </ul>
                <span class="exam-avatar" title="Usuario"><i class="bi bi-person-fill"></i></span>
            </div>
        </div>
    </nav>
    <main class="container-fluid px-4 py-2">
        <th:block th:replace="${content}" />
    </main>
    <footer class="exam-footer text-center py-2">
        <p class="mb-0"><i class="bi bi-code-slash"></i> Calendario de Exámenes · DAM · IES Doctor Balmis</p>
    </footer>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>	
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf.
- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
                          th:fragment="layout(title, content)">
  ```
- En la última línea de `<head>`, sustituimos `href="css/examenes.css"` por `th:href="@{/css/examenes.css}"`
- En el menú, sustituimos `href="calendario/lista.html"` por `th:href="@{/calendario}"`.
- En el menú, sustituimos `href="modulos/lista.html"` por `th:href="@{/modulos}"`.
- En el menú, sustituimos `href="profesores/lista.html"` por `th:href="@{/profesores}"`.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:fragment="layout(title, content)">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title th:replace="${title}">Exámenes</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,700&display=swap" rel="stylesheet" />
    <link rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" />
    <link rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" />
    <link rel="stylesheet" th:href="@{/css/examenes.css}" />
</head>
<body class="exam-body">
    <div class="container-fluid py-3">
        <div class="row d-flex justify-content-center align-items-center g-3">
            <div style="text-align: left;" class="col-md-3 col-lg-3 col-xl-2">
                <img id="logo_IES" src="/img/Logo_IES.png" class="img-fluid" alt="Logo_IES" />
            </div>
            <div class="col-md-6 col-lg-6 col-xl-8">
                <div class="hero-title">
                    <p><i class="bi bi-calendar2-week"></i> Calendario de Exámenes</p>
                    <small>CFGS DAM · IES Doctor Balmis</small>
                </div>
            </div>
            <div style="text-align: right;" class="col-md-3 col-lg-3 col-xl-2">
                <img id="logo_GVA" src="/img/gva.png" class="img-fluid" alt="Logo_GVA" />
            </div>
        </div>
    </div>
    <!-- Menú de navegación con navbar -->
    <nav class="navbar navbar-expand-lg navbar-dark exam-navbar sticky-top">
        <div class="container-fluid px-3">
            <a class="navbar-brand d-flex align-items-center gap-2" th:href="@{/}">
                <i class="bi bi-mortarboard-fill"></i> Exámenes DAM
            </a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse"
                    data-bs-target="#menuPrincipal" aria-controls="menuPrincipal"
                    aria-expanded="false" aria-label="Mostrar menú">
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="menuPrincipal">
                <ul class="navbar-nav me-auto">
                    <li class="nav-item">
                        <a class="nav-link" th:href="@{/calendario}"><i class="bi bi-calendar3"></i> Calendario</a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" th:href="@{/modulos}"><i class="bi bi-journal-code"></i> Módulos</a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" th:href="@{/profesores}"><i class="bi bi-person-workspace"></i> Profesorado</a>
                    </li>                    
                </ul>
                <span class="exam-avatar" title="Usuario"><i class="bi bi-person-fill"></i></span>
            </div>
        </div>
    </nav>
    <main class="container-fluid px-4 py-2">
        <th:block th:replace="${content}" />
    </main>
    <footer class="exam-footer text-center py-2">
        <p class="mb-0"><i class="bi bi-code-slash"></i> Calendario de Exámenes · DAM · IES Doctor Balmis</p>
    </footer>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
```

### Inicio: index.html

Creamos `templates/index.html` copiando el fichero `index.html` de la carpeta `static`, y realizamos los siguientes cambios.

- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
          th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
  ```
- En la etiqueta `<head>` solo dejamos `<title>Inicio — Exámenes</title>`, borrando el resto.
- En la etiqueta `<body>` la primera línea tiene que ser : `<th:block th:fragment="main-content">`, borrando lo que haya debajo hasta la etiqueta `<main>` incluida, mientras que la etiqueta `<section>` se mantiene como está.
- Después de la etiqueta `<section>` dejamos por ahora lo que hay hasta las etiquetas `</main><footer><script>` que las sustituimos por `</th:block>`.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Inicio — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Panel de Módulos</h2>
        </section>
            <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 row-cols-xxl-5 g-3">
                <div class="col">
                    <a class="module-card-link" href="modulos/modulo.html">
                    <div class="module-card w-100">
                        <div class="module-image-wrap">
                            <img class="module-image"
                                src="img/SGE.png"
                                alt="Imagen de SGE" />
                        </div>
                        <div class="module-content">
                            <h3>SGE</h3>
                            <p>Sistemas de Gestión Empresarial</p>
                        </div>
                    </div>
                    </a>
                </div>
            </div>
    </th:block>
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf.

- A la etiqueta `<div class="col">` se le añade ` th:each="modulo : ${modulos}"` al final.
- Sustituimos `href="modulos/modulo.html"` por `th:href="@{/modulos/{id}(id=${modulo.id})}"`.
- En `img` sustituimos `src="img/SGE.png"` por `th:src="@{'/img/' + ${modulo.imagen}}"` y sustituimos `alt="Imagen de SGE"` por `th:alt="${'Imagen de ' + modulo.nombreCorto}"`.
- A la etiqueta `<h3>SGE</h3>` se le añade ` th:text="${modulo.nombreCorto}"` al final.
- A la etiqueta `<p>Sistemas de Gestión Empresarial</p>` se le añade ` th:text="${modulo.nombre}"` al final.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Inicio — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Panel de Módulos</h2>
        </section>
        <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 row-cols-xxl-5 g-3">
            <div class="col" th:each="modulo : ${modulos}">
                <a class="module-card-link" th:href="@{/modulos/{id}(id=${modulo.id})}">
                <div class="module-card w-100">
                    <div class="module-image-wrap">     
                        <img class="module-image"   
                            th:src="@{'/img/' + ${modulo.imagen}}"
                            th:alt="${'Imagen de ' + modulo.nombreCorto}" />
                    </div>
                    <div class="module-content">
                        <h3 th:text="${modulo.nombreCorto}">SGE</h3>
                        <p th:text="${modulo.nombre}">Sistemas de Gestión Empresarial</p>
                    </div>
                </div>
                </a>
            </div>
        </div>
    </th:block>
</body>
</html>
```

## 3. Controlador de Inicio

Creamos en la carpeta `controller` el controlador para mostrar la página de `Inicio` llamado `HomeController.java`, que mostrará todos los módulos en tarjetas. 

```java
package com.iesdoctorbalmis.spring.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import com.iesdoctorbalmis.spring.repository.ModulosRepository;

@Controller
public class HomeController {

    private final ModulosRepository modulosRepository;

    public HomeController(ModulosRepository modulosRepository) {
        this.modulosRepository = modulosRepository;
    }

    @GetMapping("/")
    public String index(Model model) {
        model.addAttribute("modulos", modulosRepository.findAll());
        return "index";
    }
}
```

## 4. Ejecución del Inicio

Probamos a ejecutar para ver si se muestra el Inicio, de forma gráfica desde el icono lateral de `Spring Boot Dashboard`, o desde el terminal.

```bash
mvn spring-boot:run
```

## 5. Controlador ModulosController

Creamos en la carpeta `controller` el controlador `ModulosController.java`, que mostrará el listado de los módulos y la información individual del módulo seleccionado en el Inicio. 

```java
package com.iesdoctorbalmis.spring.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import com.iesdoctorbalmis.spring.repository.ModulosRepository;

@Controller
@RequestMapping("/modulos")
public class ModulosController {

    private final ModulosRepository modulosRepository;

    public ModulosController(ModulosRepository modulosRepository) {
        this.modulosRepository = modulosRepository;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("modulos", modulosRepository.findAll());
        return "modulos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model model) {
        model.addAttribute("modulo", modulosRepository.findById(id).orElse(null));
        return "modulos/modulo";
    }
}
```

## 6. Plantillas html llamadas desde ModulosController

### Desde Inicio: modulos/modulo.html

En `templates` creamos la carpeta `modulos` y dentro creamos el fichero `modulo.html` copiando el fichero `modulos/modulo.html` de la carpeta `static`, y realizamos los siguientes cambios.

- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
          th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
  ```
- En la etiqueta `<head>` solo dejamos `<title th:text="${modulo.nombreCorto + ' - ' + modulo.nombre + ' — Exámenes'}">Módulo — Exámenes</title>`, borrando el resto.
- En la etiqueta `<body>` la primera línea tiene que ser : `<th:block th:fragment="main-content">`, borrando lo que haya debajo hasta la etiqueta `<main>` incluida, mientras que desde la etiqueta ` <div class="row g-0 align-items-stretch module-detail-image-side">` se mantiene como está.
- Por el final, sustituimos las etiquetas `</main><footer><script>` por `</th:block>`.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title th:text="${modulo.nombreCorto + ' - ' + modulo.nombre + ' — Exámenes'}">Módulo — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <div class="module-detail-card card border-0">
            <div class="row g-0 align-items-stretch module-detail-image-side">
                <div class="col-lg-4">
                    <img class="module-detail-image" 
                        src="../img/SGE.png"
                        alt="Imagen de SGE" />
                </div>
                <div class="col-lg-6">
                    <div class="card-body module-detail-content">
                        <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                            <h2 class="module-detail-title mb-2">SGE · Sistemas de Gestión Empresarial</h2>
                        </div>
                        <div class="module-detail-grid">
                            <div class="module-detail-item">
                                <span class="label">Tipo de examen</span>
                                <span class="value">Examen Práctico</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Duración de examen</span>
                                <span class="value">2 h</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Fecha de examen</span>
                                <span class="value">martes 30 de noviembre</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Hora de examen</span>
                                <span class="value">18:30</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Horas semanales</span>
                                <span class="value">4</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Horas totales</span>
                                <span class="value">133</span>
                            </div>
                        </div>
                        <div class="module-detail-notes mt-3">
                            <h3>Observaciones</h3>
                            <p class="mb-0">85% Exámenes + 15% Actividades</p>
                        </div>      
                        <a class="btn btn-outline-primary btn-sm mt-3" href="../index.html">
                            <i class="bi bi-arrow-left"></i> Volver
                        </a>
                    </div>
                </div>
                <div class="col-lg-1">
                </div>
            </div>
        </div>
    </th:block>
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf.

- En `img` sustituimos `src="../img/SGE.png"` por `th:src="@{'/img/' + ${modulo.imagen}}"` y sustituimos `alt="Imagen de SGE"` por `th:alt="${'Imagen de ' + modulo.nombreCorto}"`.
- A la etiqueta `<h2 class="module-detail-title mb-2">` se le añade ` th:text="${modulo.nombreCorto + ' · ' + modulo.nombre}"` al final.
- A la etiqueta `<span class="value">Examen Práctico</span>` se le añade ` th:text="${modulo.tipoExamen.descripcion}"` al final.
- A la etiqueta `<span class="value">2 h</span>` se le añade ` th:text="${modulo.duracionExamen + ' h'}"` al final.
- A la etiqueta `<span class="value">martes 30 de noviembre</span>` se le añade ` th:text="${#temporals.format(modulo.fechaExamen, 'EEEE d ''de'' MMMM', #locale)}"` al final.
- A la etiqueta `<span class="value">18:30</span>` se le añade ` th:text="${#temporals.format(modulo.horaExamen, 'HH:mm')}"` al final.
- A la etiqueta `<span class="value">4</span>` se le añade ` th:text="${modulo.horasSemanales}"` al final.
- A la etiqueta `<span class="value">133</span>` se le añade ` th:text="${modulo.horasTotales}"` al final.
- A la etiqueta `<p class="mb-0">85% Exámenes + 15% Actividades</p>` se le añade ` th:text="${modulo.observaciones}"` al final.
- El enlace del botón de Volver `href="../index.html"` se cambia por ` th:href="@{/}"`.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title th:text="${modulo.nombreCorto + ' - ' + modulo.nombre + ' — Exámenes'}">Módulo — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <div class="module-detail-card card border-0">
            <div class="row g-0 align-items-stretch module-detail-image-side">
                <div class="col-lg-4">
                    <img class="module-detail-image" 
                        th:src="@{'/img/' + ${modulo.imagen}}"
                        th:alt="${'Imagen de ' + modulo.nombreCorto}" />
                </div>
                <div class="col-lg-6">
                    <div class="card-body module-detail-content">
                        <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                            <h2 class="module-detail-title mb-2" th:text="${modulo.nombreCorto + ' · ' + modulo.nombre}">SGE · Sistemas de Gestión Empresarial</h2>
                        </div>
                        <div class="module-detail-grid">
                            <div class="module-detail-item">
                                <span class="label">Tipo de examen</span>
                                <span class="value" th:text="${modulo.tipoExamen.descripcion}">Examen Práctico</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Duración de examen</span>
                                <span class="value" th:text="${modulo.duracionExamen + ' h'}">2 h</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Fecha de examen</span>
                                <span class="value" th:text="${#temporals.format(modulo.fechaExamen, 'EEEE d ''de'' MMMM', #locale)}">lunes 30 de noviembre</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Hora de examen</span>
                                <span class="value" th:text="${#temporals.format(modulo.horaExamen, 'HH:mm')}">18:30</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Horas semanales</span>
                                <span class="value" th:text="${modulo.horasSemanales}">4</span>
                            </div>
                            <div class="module-detail-item">
                                <span class="label">Horas totales</span>
                                <span class="value" th:text="${modulo.horasTotales}">133</span>
                            </div>
                        </div>
                        <div class="module-detail-notes mt-3">
                            <h3>Observaciones</h3>
                            <p class="mb-0" th:text="${modulo.observaciones}">85% Exámenes + 15% Actividades</p>
                        </div>      
                        <a class="btn btn-outline-primary btn-sm mt-3" th:href="@{/}">
                            <i class="bi bi-arrow-left"></i> Volver
                        </a>
                    </div>
                </div>
                <div class="col-lg-1">
                </div>
            </div>
        </div>
    </th:block>
</body>
</html>
```

### Desde el menú: modulos/lista.html

En `templates/modulos` creamos el fichero `lista.html` copiando el fichero `modulos/lista.html` de la carpeta `static`, y realizamos los siguientes cambios.

- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
          th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
  ```
- En la etiqueta `<head>` solo dejamos `<title>Módulos — Exámenes</title>`, borrando el resto.
- En la etiqueta `<body>` la primera línea tiene que ser : `<th:block th:fragment="main-content">`, borrando lo que haya debajo hasta la etiqueta `<main>` incluida, mientras que desde la etiqueta ` <section>` se mantiene como está.
- Por el final, sustituimos las etiquetas `</main><footer><script>` por `</th:block>`.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Módulos — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <h2 class="mb-0">Listado de Módulos</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th style="width: 11%;">Nombre</th>
                            <th style="width: 27%;">Nombre Completo</th>
                            <th style="text-align: center; width: 11%;">Fecha Examen</th>
                            <th style="text-align: center; width: 10%;">Hora Examen</th>
                            <th style="text-align: center; width: 11%;">Tipo Examen</th>
                            <th style="text-align: center; width: 10%;">Tiempo Examen</th>
                            <th style="text-align: center; width: 10%;">Horas Sem.</th>
                            <th style="text-align: center; width: 10%;">Horas Tot.</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>SGE</td>
                            <td>Sistemas de Gestión Empresarial</td>
                            <td style="text-align: center;">30/11/2026</td>
                            <td style="text-align: center;">18:30</td>
                            <td style="text-align: center;">
                                <span class="badge bg-success">Práctico</span>
                            </td>
                            <td style="text-align: center;">2 h</td>
                            <td style="text-align: center;">4</td>
                            <td style="text-align: center;">133</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>    
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf dentro de la etiqueta `<tbody>`.

- A la etiqueta `<tr>` se le añade `  th:each="modulo : ${modulos}"` al final.
- A la etiqueta `<td>SGE</td>` se le añade ` th:text="${modulo.nombreCorto}"` al final.
- A la etiqueta `<td style="text-align: center;">30/11/2026</td>` se le añade ` th:text="${#temporals.format(modulo.fechaExamen, 'dd/MM/yyyy')}"` al final.
- A la etiqueta `<td style="text-align: center;">18:30</td>` se le añade ` th:text="${#temporals.format(modulo.horaExamen, 'HH:mm')}"` al final.
- La etiqueta `<span class="badge bg-success">Práctico</span>` se cambia por 
  ```html
    <span class="badge" th:classappend="${modulo.tipoExamen.name() == 'Teórico' ? 'bg-primary' 
                                            : (modulo.tipoExamen.name() == 'Práctico' ? 'bg-success' 
                                                : 'bg-warning text-dark')}"
        th:text="${modulo.tipoExamen.descripcion}">Tipo Examen
    </span>
  ```
- A la etiqueta `<td style="text-align: center;">2 h</td>` se le añade ` th:text="${modulo.duracionExamen + ' h'}"` al final.
- A la etiqueta `<td style="text-align: center;">4</td>` se le añade ` th:text="${modulo.horasSemanales}"` al final.
- A la etiqueta `<td style="text-align: center;">133</td>` se le añade ` th:text="${modulo.horasTotales}"` al final.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Módulos — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <h2 class="mb-0">Listado de Módulos</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th style="width: 11%;">Nombre</th>
                            <th style="width: 27%;">Nombre Completo</th>
                            <th style="text-align: center; width: 11%;">Fecha Examen</th>
                            <th style="text-align: center; width: 10%;">Hora Examen</th>
                            <th style="text-align: center; width: 11%;">Tipo Examen</th>
                            <th style="text-align: center; width: 10%;">Tiempo Examen</th>
                            <th style="text-align: center; width: 10%;">Horas Sem.</th>
                            <th style="text-align: center; width: 10%;">Horas Tot.</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr th:each="modulo : ${modulos}">
                            <td th:text="${modulo.nombreCorto}">SGE</td>
                            <td th:text="${modulo.nombre}">Sistemas de Gestión Empresarial</td>
                            <td style="text-align: center;" th:text="${#temporals.format(modulo.fechaExamen, 'dd/MM/yyyy')}">30/11/2026</td>
                            <td style="text-align: center;" th:text="${#temporals.format(modulo.horaExamen, 'HH:mm')}">18:30</td>
                            <td style="text-align: center;">
                                <span class="badge" th:classappend="${modulo.tipoExamen.name() == 'Teórico' ? 'bg-primary' 
                                                                        : (modulo.tipoExamen.name() == 'Práctico' ? 'bg-success' 
                                                                            : 'bg-warning text-dark')}"
                                    th:text="${modulo.tipoExamen.descripcion}">Tipo Examen
                                </span>
                            </td>
                            <td style="text-align: center;" th:text="${modulo.duracionExamen + ' h'}">2 h</td>
                            <td style="text-align: center;" th:text="${modulo.horasSemanales}">4</td>
                            <td style="text-align: center;" th:text="${modulo.horasTotales}">133</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>
</body>
</html>
```

## 7. Ejecución del ModulosController

Probamos a ejecutar para ver si desde el menú `Inicio` se puede mostrar la información del módulo seleccionado, y desde el menú se muestra el listado de módulos, de forma gráfica desde el icono lateral de `Spring Boot Dashboard`, o desde el terminal.

```bash
mvn spring-boot:run
```

## 8. Controladores que faltan

### CalendarioController

Creamos en la carpeta `controller` el controlador `CalendarioController.java`, que mostrará el listado del calendario de exámenes. 

```java
package com.iesdoctorbalmis.spring.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import com.iesdoctorbalmis.spring.repository.CalendarioRepository;

@Controller
@RequestMapping("/calendario")
public class CalendarioController {

    private final CalendarioRepository calendarioRepository;

    public CalendarioController(CalendarioRepository calendarioRepository) {
        this.calendarioRepository = calendarioRepository;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("franjas", calendarioRepository.findAll());
        return "calendario/lista";
    }
}
```

### ProfesoresController

Creamos en la carpeta `controller` el controlador `ProfesoresController.java`, que mostrará el listado de profesores. 

```java
package com.iesdoctorbalmis.spring.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import com.iesdoctorbalmis.spring.repository.ProfesoresRepository;

@Controller
@RequestMapping("/profesores")
public class ProfesoresController {

    private final ProfesoresRepository profesoresRepository;

    public ProfesoresController(ProfesoresRepository profesoresRepository) {
        this.profesoresRepository = profesoresRepository;
    }

    @GetMapping
    public String lista(Model model) {
        model.addAttribute("profesores", profesoresRepository.findAll());
        return "profesores/lista";
    }
}
```

## 9. Plantillas html que faltan

### Desde el menú: calendario/lista.html

En `templates/calendario` creamos el fichero `lista.html` copiando el fichero `calendario/lista.html` de la carpeta `static`, y realizamos los siguientes cambios.

- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
          th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
  ```
- En la etiqueta `<head>` solo dejamos `<title>>Calendario — Exámenes</title>`, borrando el resto.
- En la etiqueta `<body>` la primera línea tiene que ser : `<th:block th:fragment="main-content">`, borrando lo que haya debajo hasta la etiqueta `<main>` incluida, mientras que desde la etiqueta ` <section>` se mantiene como está.
- Por el final, sustituimos las etiquetas `</main><footer><script>` por `</th:block>`.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Calendario — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Calendario de Exámenes</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th style="text-align: center; width: 10%;">Hora inicio</th>
                            <th style="text-align: center; width: 10%;">Hora final</th>
                            <th style="text-align: center; width: 20%;">24/11/2026</th>
                            <th style="text-align: center; width: 20%;">26/11/2026</th>
                            <th style="text-align: center; width: 20%;">30/11/2026</th>
                            <th style="text-align: center; width: 20%;">02/12/2026</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style="text-align: center;">14:00</td>
                            <td style="text-align: center;">15:00</td>
                            <td style="text-align: center;">SOSTENIBILIDAD</td>
                            <td style="text-align: center;"></td>
                            <td style="text-align: center;"></td>
                            <td style="text-align: center;">DIGITALIZACIÓN</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>    
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf dentro de la etiqueta `<tbody>`.

- A la etiqueta `<tr>` se le añade ` th:each="franja : ${franjas}"` al final.
- A la etiqueta `<td style="text-align: center;">14:00</td>` se le añade ` th:text="${#temporals.format(franja.horaInicio, 'HH:mm')}"` al final.
- A la etiqueta `<td style="text-align: center;">15:00</td>` se le añade ` th:text="${#temporals.format(franja.horaFin, 'HH:mm')}"` al final.
- A la etiqueta `<td style="text-align: center;">SOSTENIBILIDAD</td>` se le añade ` th:text="${franja.dia1}"` al final.
- A la etiqueta `<td style="text-align: center;"></td>` se le añade ` th:text="${franja.dia2}"` al final.
- A la etiqueta `<td style="text-align: center;"></td>` se le añade ` th:text="${franja.dia3}"` al final.
- A la etiqueta `<td style="text-align: center;">DIGITALIZACIÓN</td>` se le añade ` th:text="${franja.dia4}"` al final.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Calendario — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Calendario de Exámenes</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th style="text-align: center; width: 10%;">Hora inicio</th>
                            <th style="text-align: center; width: 10%;">Hora final</th>
                            <th style="text-align: center; width: 20%;">24/11/2026</th>
                            <th style="text-align: center; width: 20%;">26/11/2026</th>
                            <th style="text-align: center; width: 20%;">30/11/2026</th>
                            <th style="text-align: center; width: 20%;">02/12/2026</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr th:each="franja : ${franjas}">
                            <td style="text-align: center;" th:text="${#temporals.format(franja.horaInicio, 'HH:mm')}">14:00</td>
                            <td style="text-align: center;" th:text="${#temporals.format(franja.horaFin, 'HH:mm')}">15:00</td>
                            <td style="text-align: center;" th:text="${franja.dia1}">SOSTENIBILIDAD</td>
                            <td style="text-align: center;" th:text="${franja.dia2}"></td>
                            <td style="text-align: center;" th:text="${franja.dia3}"></td>
                            <td style="text-align: center;" th:text="${franja.dia4}">DIGITALIZACIÓN</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>    
</body>
</html>
```

### Desde el menú: profesores/lista.html

En `templates/modprofesoresulos` creamos el fichero `lista.html` copiando el fichero `profesores/lista.html` de la carpeta `static`, y realizamos los siguientes cambios.

- Sustituimos la primera línea de `<html lang="es">` por :
  ```html  
    <!DOCTYPE html>
    <html lang="es" xmlns:th="http://www.thymeleaf.org"
          th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
  ```
- En la etiqueta `<head>` solo dejamos `<title>Profesores — Exámenes</title>`, borrando el resto.
- En la etiqueta `<body>` la primera línea tiene que ser : `<th:block th:fragment="main-content">`, borrando lo que haya debajo hasta la etiqueta `<main>` incluida, mientras que desde la etiqueta ` <section>` se mantiene como está.
- Por el final, sustituimos las etiquetas `</main><footer><script>` por `</th:block>`.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Profesores — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Profesorado</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Nombre</th>
                            <th>Apellidos</th>
                            <th>Email</th>
                            <th>Módulos</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Luis</td>
                            <td>Estañ Herrero</td>
                            <td>
                                <a href="mailto:lestan@iesdoctorbalmis.es">lestan@iesdoctorbalmis.es</a>
                            </td>
                            <td>SGE - PRY2</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>    
</body>
</html>
```

Ahora hay que terminar de hacer las adaptaciones de Thymeleaf dentro de la etiqueta `<tbody>`.

- A la etiqueta `<tr>` se le añade `  th:each="profesor : ${profesores}"` al final.
- A la etiqueta `<td>Luis</td>` se le añade ` th:text="${profesor.nombre}"` al final.
- A la etiqueta `<td>Estañ Herrero</td>` se le añade ` th:text="${profesor.apellidos}"` al final.
- Sustituimos la línea: `<a href="mailto:lestan@iesdoctorbalmis.es">lestan@iesdoctorbalmis.es</a>` por: 
  `<a th:href="${'mailto:' + profesor.email}" th:text="${profesor.email}">lestan@iesdoctorbalmis.es</a>`
- A la etiqueta `<td>SGE - PRY2</td>` se le añade ` th:text="${profesor.modulos}"` al final.

Después de los cambios anteriores, nos quedará la plantilla completada.

```html
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      th:replace="~{fragments/layout :: layout(~{::title}, ~{::main-content})}">
<head>
    <title>Profesores — Exámenes</title>
</head>
<body class="exam-body">
    <th:block th:fragment="main-content">
        <section class="dashboard-intro mb-2">
            <h2 class="mb-2">Profesorado</h2>
        </section>
        <div class="card border-0 p-2">
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Nombre</th>
                            <th>Apellidos</th>
                            <th>Email</th>
                            <th>Módulos</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr th:each="profesor : ${profesores}">
                            <td th:text="${profesor.nombre}">Luis</td>
                            <td th:text="${profesor.apellidos}">Estañ</td>
                            <td>
                                <a th:href="${'mailto:' + profesor.email}" th:text="${profesor.email}">lestan@iesdoctorbalmis.es</a>
                            </td>
                            <td th:text="${profesor.modulos}">SGE - PRY2</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </th:block>    
</body>
</html>
```

## 10. Ejecución del CalendarioController y ProfesoresController

Probamos a ejecutar para ver si desde el menú se muestra el listado del calendario y el listado de profesores, de forma gráfica desde el icono lateral de `Spring Boot Dashboard`, o desde el terminal.

```bash
mvn spring-boot:run
```

## 11. ModulosRestController y ProfesoresRestController

Dentro de la carpeta `controller` creamos la carpeta `rest`.
Dentro de la carpeta `rest` creamos los ficheros `ModulosRestController.java` y `ProfesoresRestController.java`, para poder probar después los siguientes recursos:
- localhost:9000/api/modulos
- localhost:9000/api/módulos/1
- localhost:9000/api/módulos/999
- localhost:9000/api/profesores

### ModulosRestController

```java
package com.iesdoctorbalmis.spring.controller.rest;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.iesdoctorbalmis.spring.entity.Modulos;
import com.iesdoctorbalmis.spring.repository.ModulosRepository;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/api/modulos")
public class ModulosRestController {
    
    private final ModulosRepository modulosRepository;

    public ModulosRestController(ModulosRepository modulosRepository) {
        this.modulosRepository = modulosRepository;
    }

    @GetMapping
    public List<Modulos> listar() {
        return modulosRepository.findAll();
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<Modulos> buscarPorId(@PathVariable Long id) {
        return modulosRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
    
}
```

### ProfesoresRestController

```java
package com.iesdoctorbalmis.spring.controller.rest;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.iesdoctorbalmis.spring.entity.Profesores;
import com.iesdoctorbalmis.spring.repository.ProfesoresRepository;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;

@RestController
@RequestMapping("/api/profesores")
public class ProfesoresRestController {
    
    private final ProfesoresRepository profesoresRepository;
    
    public ProfesoresRestController(ProfesoresRepository profesoresRepository) {
        this.profesoresRepository = profesoresRepository;
    }

    @GetMapping
    public List<Profesores> listar() {
        return profesoresRepository.findAll();
    }
    
}
```

## 12. Entrega

Al finalizar el proyecto se tendrá que hacer lo siguiente:
- Doble clic en **clean-unlock.cmd**, para quitar archivos no necesarios y ocupar menos espacio.
- Comprimir y entregar por **Aules**.