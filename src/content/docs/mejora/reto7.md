---
title: "Reto 7 alternativo — Empleados y Usuarios"
description: "Crear conjuntamente la ficha laboral y la cuenta de acceso, antes de aplicar Spring Security."
---

## Objetivo

Modelar personas trabajadoras y cuentas de acceso como conceptos separados pero relacionados.

## Diseño

```text
Empleado 0..1 ───── 1 Usuario
```

El vínculo se almacena como relación uno a uno opcional.

## Empleado

Campos mínimos:

| Campo | Validación |
|---|---|
| número de empleado | obligatorio y único |
| nombre | obligatorio |
| apellidos | obligatorio |
| email laboral | formato válido y único |
| cargo | obligatorio |
| departamento | obligatorio |
| fecha de incorporación | fecha válida |
| activo | sí/no |

## Usuario

| Campo | Validación |
|---|---|
| username | obligatorio y único |
| password | obligatorio al crear |
| rol | `ADMIN`, `MANAGER` o `EMPLEADO` |
| activo | sí/no |

## Fase de datos

En este reto no se configura todavía Spring Security. La contraseña puede prepararse como campo, pero:

- no se muestran contraseñas en listados;
- no se envían en DTO de salida;
- se incluirá su cifrado al incorporar Seguridad.

## Operación transaccional

El servicio puede crear empleado y usuario conjuntamente:

```java
@Transactional
public EmpleadoDTO crear(EmpleadoRequestDTO request) {
    Usuario usuario = crearUsuario(request);
    Empleado empleado = crearEmpleado(request, usuario);
    return toDTO(empleado);
}
```

Una operación fallida no debe dejar una cuenta sin ficha, ni una ficha con una cuenta incompleta.

## Formulario

Se divide visualmente en dos bloques:

```text
Datos del empleado
  - Número
  - Nombre y apellidos
  - Cargo
  - Departamento
  - Email

Datos de acceso
  - Nombre de usuario
  - Rol
  - Contraseña inicial
```

## Edición

- se editan datos laborales;
- se puede activar o desactivar la cuenta;
- no se vuelve a mostrar la contraseña almacenada;
- cambiar contraseña será una operación separada en Seguridad.

## Regla de unicidad

La cuenta debe estar vinculada como máximo a un empleado. Si se permiten cuentas técnicas, no se exige que cada usuario tenga empleado.

## API de Empleados

Este reto se centra en MVC y modelo de datos. La incorporación REST de Empleados es una ampliación posterior, siguiendo el patrón del Reto 6.

## Entregable

- entidades `Empleado`, `Usuario` y `RolUsuario`;
- relación uno a uno opcional;
- repositorios;
- DTO;
- servicio transaccional;
- CRUD MVC;
- formulario combinado;
- datos iniciales coherentes.
