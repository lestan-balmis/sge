---
title: "Alcance educativo del mini ERP-CRM"
description: "Criterios para tomar Odoo como referencia sin convertir el proyecto Spring Boot en un ERP completo."
---

## Referencia, no clon

Odoo sirve para observar procesos empresariales reales:

- fichas de clientes, productos, proveedores y empleados;
- pedidos de venta y órdenes de compra;
- estado de los documentos;
- movimientos de stock;
- usuarios, grupos y permisos;
- navegación desde formularios y listados.

El objetivo no es reproducir Odoo. El objetivo es construir un modelo reducido que permita explicar con claridad cómo se transforma un proceso de negocio en una aplicación Spring Boot.

## Alcance funcional

### Módulos incluidos

| Módulo | Función principal |
|---|---|
| Clientes | Mantener los datos de los clientes del CRM |
| Proveedores | Mantener empresas que suministran productos |
| Productos | Gestionar catálogo, precios y stock |
| Ventas | Crear pedidos y disminuir stock al confirmar |
| Compras | Crear órdenes e incrementar stock al recibir |
| Empleados | Mantener la ficha laboral del personal |
| Usuarios | Gestionar credenciales y roles |
| Seguridad | Proteger MVC y REST |
| Dashboard | Ampliación opcional para consultar indicadores |

### Funcionalidades excluidas

Para conservar el enfoque educativo se excluyen:

- contabilidad general;
- facturación fiscal;
- impuestos;
- almacenes múltiples;
- lotes y números de serie;
- inventario perpetuo avanzado;
- permisos por registro o por campo;
- workflows configurables;
- auditoría empresarial;
- concurrencia avanzada;
- informes profesionales.

## Modelo de Empleado y Usuario

Se mantienen dos conceptos separados:

- **Empleado:** ficha laboral de una persona.
- **Usuario:** cuenta que permite iniciar sesión.

```text
Empleado  ───── 0..1 Usuario
```

La relación se plantea como opcional porque:

- puede existir un empleado que no utilice la aplicación;
- puede existir una cuenta administrativa o técnica sin empleado asociado;
- el modelo continúa siendo parecido al de Odoo sin copiar su complejidad.

Ejemplo simplificado:

```java
@OneToOne
@JoinColumn(name = "usuario_id", unique = true)
private Usuario usuario;
```

## Roles iniciales

| Rol | Acceso educativo previsto |
|---|---|
| `ADMIN` | Gestión completa |
| `MANAGER` | Gestión de operaciones de negocio |
| `EMPLEADO` | Consulta y operaciones limitadas |

No se implementan grupos anidados ni matrices de permisos.

## Reglas técnicas de simplificación

- Un único almacén y un único contador de stock por producto.
- Estados lineales, sin workflows configurables.
- Un servicio transaccional por operación de negocio.
- Un DTO de entrada mutable compartido por MVC y REST.
- DTO de salida como `record` cuando proceda.
- Mapeos Entity–DTO explícitos.
- Sin librerías de mapeo automático.
- Seguridad aplicada una vez que el dominio y las interfaces ya funcionen.

## Resultado esperado

El alumnado obtiene una aplicación comprensible que permite:

1. trabajar con datos mediante formularios;
2. utilizar servicios con reglas de negocio;
3. exponer esos servicios como API;
4. documentar la API;
5. crear empleados y usuarios;
6. proteger la aplicación con esos usuarios.
