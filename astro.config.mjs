// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { VISIBLE_MODULES } from './src/config/content-visibility.ts';

// Inyectar el componente de fullview en cada página
const fullViewHTML = `
<div class="fullview-toggle-buttons left-side">
  <button class="fullview-toggle-btn" id="toggle-left-sidebar" title="Ocultar/Mostrar menú lateral izquierdo" aria-label="Alternar menú lateral izquierdo">◀</button>
</div>
<div class="fullview-toggle-buttons right-side">
  <button class="fullview-toggle-btn" id="toggle-right-sidebar" title="Ocultar/Mostrar tabla de contenidos" aria-label="Alternar tabla de contenidos">▶</button>
</div>
<script>
(function() {
  function initFullViewMode() {
    const toggleLeftBtn = document.getElementById('toggle-left-sidebar');
    const toggleRightBtn = document.getElementById('toggle-right-sidebar');
    const body = document.body;
    const STORAGE_LEFT_KEY = 'fullview-left-hidden';
    const STORAGE_RIGHT_KEY = 'fullview-right-hidden';

    function restoreState() {
      if (localStorage.getItem(STORAGE_LEFT_KEY) === 'true') {
        body.setAttribute('data-fullview-left-hidden', '');
        if (toggleLeftBtn) toggleLeftBtn.textContent = '▶';
      }
      if (localStorage.getItem(STORAGE_RIGHT_KEY) === 'true') {
        body.setAttribute('data-fullview-right-hidden', '');
        if (toggleRightBtn) toggleRightBtn.textContent = '◀';
      }
    }

    if (toggleLeftBtn) {
      toggleLeftBtn.addEventListener('click', () => {
        const isHidden = body.hasAttribute('data-fullview-left-hidden');
        if (isHidden) {
          body.removeAttribute('data-fullview-left-hidden');
          localStorage.setItem(STORAGE_LEFT_KEY, 'false');
          toggleLeftBtn.textContent = '◀';
        } else {
          body.setAttribute('data-fullview-left-hidden', '');
          localStorage.setItem(STORAGE_LEFT_KEY, 'true');
          toggleLeftBtn.textContent = '▶';
        }
      });
    }

    if (toggleRightBtn) {
      toggleRightBtn.addEventListener('click', () => {
        const isHidden = body.hasAttribute('data-fullview-right-hidden');
        if (isHidden) {
          body.removeAttribute('data-fullview-right-hidden');
          localStorage.setItem(STORAGE_RIGHT_KEY, 'false');
          toggleRightBtn.textContent = '▶';
        } else {
          body.setAttribute('data-fullview-right-hidden', '');
          localStorage.setItem(STORAGE_RIGHT_KEY, 'true');
          toggleRightBtn.textContent = '◀';
        }
      });
    }

    restoreState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFullViewMode);
  } else {
    initFullViewMode();
  }
  document.addEventListener('astro:page-load', initFullViewMode);
})();
</script>
`;

// Definición completa de todos los módulos disponibles
const ALL_MODULES = {
	inicio: [
		{ label: 'Presentación del módulo', slug: 'presentacion' },
	],
	odoo: [
		{ label: 'UD1 — Identificación ERP-CRM', slug: 'odoo/ud1' },
		{ label: 'UD2 — Implantación de Odoo', slug: 'odoo/ud2' },
		{ label: 'UD3 — Gestión de Odoo', slug: 'odoo/ud3' },
	],
	spring: [
		{ label: 'UD4 — Introducción a Spring Boot', slug: 'spring/ud4' },
		{ label: 'UD5a — Spring MVC y Thymeleaf', slug: 'spring/ud5a' },
		{ label: 'UD5b — De MVC a REST', slug: 'spring/ud5b' },
		{ label: 'UD5c — DTOs y arquitectura por capas', slug: 'spring/ud5c' },
		{ label: 'UD6a — Formularios MVC y maestros', slug: 'spring/ud6a' },
		{ label: 'UD6b — Compras y Ventas MVC', slug: 'spring/ud6b' },
		{ label: 'UD7 — API, identidad y seguridad', slug: 'spring/ud7' },
		{ label: 'UD8 — Despliegue, IA y Cloud', slug: 'spring/ud8' },
	],
	retos: [
		{ label: 'Reto 0: La Semilla — UD4', slug: 'retos/reto0' },
		{ label: 'Reto 1: El Modelo — UD4', slug: 'retos/reto1' },
		{ label: 'Reto 2: La Vista — UD5', slug: 'retos/reto2' },
		{ label: 'Reto 3: La Transición — UD5', slug: 'retos/reto3' },
		{ label: 'Reto 4: Maestros MVC — UD5/UD6', slug: 'retos/reto4' },
		{ label: 'Reto 5: Compras y Ventas MVC — UD6', slug: 'retos/reto5' },
		{ label: 'Reto 6: API REST y Swagger — UD7', slug: 'retos/reto6' },
		{ label: 'Reto 7: Empleados y Usuarios — UD7', slug: 'retos/reto7' },
		{ label: 'Reto 8: Seguridad — UD7', slug: 'retos/reto8' },
		{ label: 'Reto 9: La Nube y la IA — UD8', slug: 'retos/reto9' },
	],
	repaso1eval: [
		{ label: 'Repaso 1 —  UD4 + Reto 0 + Reto 1', slug: 'repaso1eval/repaso4' },
		{ label: 'Repaso 2 —  UD5a + Reto 2', slug: 'repaso1eval/repaso5a' },
		{ label: 'Repaso 3 —  UD5b + Reto 3', slug: 'repaso1eval/repaso5b' },
		{ label: 'Repaso 4 —  Repaso 1ª Evaluación', slug: 'repaso1eval/repaso1ev' },
	],
	mejora: [
		{ label: 'Propuesta general', slug: 'mejora' },
		{ label: 'Alcance educativo', slug: 'mejora/alcance' },
		{ label: 'Arquitectura', slug: 'mejora/arquitectura' },
		{ label: 'Secuencia didáctica', slug: 'mejora/secuencia' },
		{ label: 'UD5b — De MVC a REST', slug: 'mejora/ud5b' },
		{ label: 'UD5c — Servicios, DTO y validación', slug: 'mejora/ud5c' },
		{ label: 'UD6 — Aplicaciones MVC completas', slug: 'mejora/ud6' },
		{ label: 'UD7 — API, identidad y seguridad', slug: 'mejora/ud7' },
		{ label: 'Reto 3: La Transición — UD5', slug: 'mejora/reto3' },
		{ label: 'Reto 4 — Maestros MVC', slug: 'mejora/reto4' },
		{ label: 'Reto 5 — Compras y Ventas MVC', slug: 'mejora/reto5' },
		{ label: 'Reto 6 — API REST y Swagger', slug: 'mejora/reto6' },
		{ label: 'Reto 7 — Empleados y Usuarios', slug: 'mejora/reto7' },
		{ label: 'Reto 8 — Seguridad', slug: 'mejora/reto8' },
	],
};

/**
 * Función para filtrar items según visibilidad
 * @param {{ label: string, slug: string }[]} items
 */
function filterVisibleItems(items) {
	return items.filter(item => VISIBLE_MODULES.includes(item.slug));
}

// https://astro.build/config
export default defineConfig({
	site: 'https://lestan-balmis.github.io',
	base: '/sge',
	integrations: [
		starlight({
			title: 'SGE — IES Doctor Balmis',
			description: 'Módulo Sistemas de Gestión Empresarial · DAM · IES Doctor Balmis · Curso 2026-2027',
			expressiveCode: false,
			customCss: ['./src/styles/custom.css'],
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/lestan-balmis' }],
			head: [
				{
					tag: 'script',
					attrs: {
						type: 'text/javascript',
					},
					content: `
					(function() {
						// Crear y insertar los botones en el DOM
						function createFullViewButtons() {
							const leftDiv = document.createElement('div');
							leftDiv.className = 'fullview-toggle-buttons left-side';
							leftDiv.innerHTML = '<button class="fullview-toggle-btn" id="toggle-left-sidebar" title="Ocultar/Mostrar menú lateral izquierdo" aria-label="Alternar menú lateral izquierdo">◀</button>';
							document.body.appendChild(leftDiv);

							const rightDiv = document.createElement('div');
							rightDiv.className = 'fullview-toggle-buttons right-side';
							rightDiv.innerHTML = '<button class="fullview-toggle-btn" id="toggle-right-sidebar" title="Ocultar/Mostrar tabla de contenidos" aria-label="Alternar tabla de contenidos">▶</button>';
							document.body.appendChild(rightDiv);
						}

						function initFullViewMode() {
							// Crear botones si no existen
							if (!document.getElementById('toggle-left-sidebar')) {
								createFullViewButtons();
							}

							const toggleLeftBtn = document.getElementById('toggle-left-sidebar');
							const toggleRightBtn = document.getElementById('toggle-right-sidebar');
							const body = document.body;
							const STORAGE_LEFT_KEY = 'fullview-left-hidden';
							const STORAGE_RIGHT_KEY = 'fullview-right-hidden';

							function restoreState() {
								if (localStorage.getItem(STORAGE_LEFT_KEY) === 'true') {
									body.setAttribute('data-fullview-left-hidden', '');
									if (toggleLeftBtn) toggleLeftBtn.textContent = '▶';
								}
								if (localStorage.getItem(STORAGE_RIGHT_KEY) === 'true') {
									body.setAttribute('data-fullview-right-hidden', '');
									if (toggleRightBtn) toggleRightBtn.textContent = '◀';
								}
							}

							if (toggleLeftBtn) {
								toggleLeftBtn.addEventListener('click', () => {
									const isHidden = body.hasAttribute('data-fullview-left-hidden');
									if (isHidden) {
										body.removeAttribute('data-fullview-left-hidden');
										localStorage.setItem(STORAGE_LEFT_KEY, 'false');
										toggleLeftBtn.textContent = '◀';
									} else {
										body.setAttribute('data-fullview-left-hidden', '');
										localStorage.setItem(STORAGE_LEFT_KEY, 'true');
										toggleLeftBtn.textContent = '▶';
									}
								});
							}

							if (toggleRightBtn) {
								toggleRightBtn.addEventListener('click', () => {
									const isHidden = body.hasAttribute('data-fullview-right-hidden');
									if (isHidden) {
										body.removeAttribute('data-fullview-right-hidden');
										localStorage.setItem(STORAGE_RIGHT_KEY, 'false');
										toggleRightBtn.textContent = '▶';
									} else {
										body.setAttribute('data-fullview-right-hidden', '');
										localStorage.setItem(STORAGE_RIGHT_KEY, 'true');
										toggleRightBtn.textContent = '◀';
									}
								});
							}

							restoreState();
						}

						if (document.readyState === 'loading') {
							document.addEventListener('DOMContentLoaded', initFullViewMode);
						} else {
							initFullViewMode();
						}
						document.addEventListener('astro:page-load', initFullViewMode);
					})();
					`,
				},
			],
			components: {
				// @ts-ignore
				Page: './src/overrides/pages/index.astro',
			},
			sidebar: [
				{
					label: 'Inicio',
					items: filterVisibleItems(ALL_MODULES.inicio),
				},
				// Fase Odoo - Solo si hay items visibles
				...(filterVisibleItems(ALL_MODULES.odoo).length > 0 ? [
					{
						label: 'Odoo',
						items: filterVisibleItems(ALL_MODULES.odoo),
					},
				] : []),
				// Fase Spring Boot - Solo si hay items visibles
				...(filterVisibleItems(ALL_MODULES.spring).length > 0 ? [
					{
						label: 'Spring Boot',
						items: filterVisibleItems(ALL_MODULES.spring),
					},
				] : []),
				// Fase Retos ERP Balmis - Solo si hay items visibles
				...(filterVisibleItems(ALL_MODULES.retos).length > 0 ? [
					{
						label: 'Retos - ERP Balmis',
						items: filterVisibleItems(ALL_MODULES.retos),
					},
				] : []),
				// Fase Repaso 1ª Evaluación - Solo si hay items visibles
				...(filterVisibleItems(ALL_MODULES.repaso1eval).length > 0 ? [
					{
						label: '1ª Evaluación - Repaso',
						items: filterVisibleItems(ALL_MODULES.repaso1eval),
					},
				] : []),
				// Propuesta alternativa pendiente de adopción
				...(filterVisibleItems(ALL_MODULES.mejora).length > 0 ? [
					{
						label: 'Mejora — guía del rediseño',
						items: filterVisibleItems(ALL_MODULES.mejora),
					},
				] : []),
			],
		}),
	],
});
