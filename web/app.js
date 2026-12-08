"use strict";
/*
 * Frontend fiel al mockup "Herramienta de Marcos" (Claude Design), recoloreado
 * en azul, sin build step: HTML generado por template strings + un pequeño
 * router por hash. Habla con la misma API (Starlette) que ya usa el resto del
 * sistema; no reimplementa ninguna regla de negocio ni cálculo, solo consume
 * los endpoints existentes.
 */

// ---------------------------------------------------------------------------
// Cliente API
// ---------------------------------------------------------------------------

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// La sesión vive en localStorage (persiste al cerrar la pestaña/navegador) o
// en sessionStorage (se pierde al cerrar), según el checkbox "Mantener la
// sesión iniciada" del login — ambos storages se consultan al leer para no
// perder la sesión ya iniciada si el usuario cambia de preferencia después.
function guardarSesion(token, usuario, mantener) {
  const store = mantener ? localStorage : sessionStorage;
  store.setItem("token", token);
  store.setItem("usuario", JSON.stringify(usuario));
}
function leerSesion(clave) {
  return localStorage.getItem(clave) || sessionStorage.getItem(clave);
}

function authHeaders() {
  const token = leerSesion("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function api(method, path, body) {
  const resp = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await resp.json();
  } catch (e) {
    /* respuesta sin cuerpo */
  }
  if (resp.status === 401 && path !== "/auth/login") {
    cerrarSesion();
    location.hash = "#/login";
    throw new ApiError("Sesión expirada", 401, data);
  }
  if (!resp.ok) {
    const msg = (data && (data.mensaje || data.error)) || `Error ${resp.status}`;
    throw new ApiError(msg, resp.status, data);
  }
  return data;
}

async function apiUpload(path, file) {
  const fd = new FormData();
  fd.append("archivo", file);
  const resp = await fetch(path, { method: "POST", headers: authHeaders(), body: fd });
  let data = null;
  try {
    data = await resp.json();
  } catch (e) {
    /* respuesta sin cuerpo */
  }
  if (resp.status === 401) {
    cerrarSesion();
    location.hash = "#/login";
    throw new ApiError("Sesión expirada", 401, data);
  }
  if (!resp.ok) {
    const msg = (data && (data.mensaje || data.error)) || `Error ${resp.status}`;
    throw new ApiError(msg, resp.status, data);
  }
  return data;
}

async function descargarPdfEvaluacion(evId, nombreOrg, boton) {
  const textoOriginal = boton ? boton.innerHTML : null;
  if (boton) {
    boton.disabled = true;
    boton.innerHTML = '<span class="spinner"></span>Generando…';
  }
  try {
    const resp = await fetch(`/evaluaciones/${evId}/informe/pdf`, { headers: authHeaders() });
    if (!resp.ok) {
      let msg = `Error ${resp.status}`;
      try {
        const data = await resp.json();
        msg = (data && (data.mensaje || data.error)) || msg;
      } catch (e) {
        /* respuesta sin cuerpo JSON */
      }
      throw new ApiError(msg, resp.status, null);
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const nombreSeguro = (nombreOrg || "organizacion").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "organizacion";
    a.download = `informe-evaluacion-${nombreSeguro}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    toast(err.message, true);
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.innerHTML = textoOriginal;
    }
  }
}

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

function getUsuario() {
  try {
    return JSON.parse(leerSesion("usuario"));
  } catch (e) {
    return null;
  }
}
function estaAutenticado() {
  return !!leerSesion("token");
}
function esAdmin() {
  const u = getUsuario();
  return !!u && u.rol === "ADMIN";
}
function cerrarSesion() {
  localStorage.removeItem("token");
  localStorage.removeItem("usuario");
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("usuario");
}

// ---------------------------------------------------------------------------
// Catálogos estáticos (mismo texto que ya usaba la interfaz de Streamlit)
// ---------------------------------------------------------------------------

const NIVEL_MADUREZ_LABELS = { 1: "Inicial", 2: "Repetible", 3: "Definido", 4: "Gestionado", 5: "Optimizado" };
const NIVEL_MADUREZ_DESC = {
  1: "La capacidad es inexistente o se realiza de forma informal, reactiva y dependiente de personas.",
  2: "Existen prácticas parciales o recurrentes, pero no están estandarizadas en toda la organización.",
  3: "Existen procesos, roles y criterios documentados y aplicados de manera relativamente consistente.",
  4: "La capacidad se mide, controla, revisa y mejora mediante responsables e indicadores.",
  5: "La capacidad está integrada a la estrategia, se mejora continuamente y se apoya en evidencia sistemática.",
};
const ENTORNO_LABELS = { 1: "Inicial", 2: "Básico", 3: "Estandarizado", 4: "Integrado", 5: "Avanzado" };
const ENTORNO_DESC = {
  1: "Predominan tareas manuales, archivos aislados y herramientas sin integración.",
  2: "Existen sistemas digitales, pero funcionan de forma fragmentada y con integraciones limitadas.",
  3: "Los sistemas principales están identificados, existen procedimientos definidos y algunas integraciones estables.",
  4: "Existe interoperabilidad entre sistemas, automatización relevante, controles consistentes y una arquitectura tecnológica gestionada.",
  5: "Existe una plataforma tecnológica escalable, automatización extensa, monitoreo, integración gobernada y capacidades avanzadas de datos o analítica.",
};
const PRIORIDADES_CATALOGO = [
  "mejorar la calidad de los datos",
  "fortalecer la gobernanza",
  "asegurar el cumplimiento normativo",
  "mejorar la seguridad y privacidad",
  "integrar sistemas y fuentes de datos",
  "mejorar la disponibilidad y accesibilidad",
  "optimizar la toma de decisiones",
  "desarrollar capacidades analíticas",
  "reducir costos e ineficiencias",
  "definir roles y responsabilidades",
  "gestionar datos maestros",
  "modernizar la arquitectura de datos",
];

// ---------------------------------------------------------------------------
// Íconos (trazos Lucide, mismos que el mockup — open source, recoloreados
// vía currentColor)
// ---------------------------------------------------------------------------

const ICONS = {
  organizaciones: '<path d="M4 21V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15"></path><path d="M15 10h3a2 2 0 0 1 2 2v9"></path><path d="M2 21h20"></path><path d="M8 8h3M8 12h3M8 16h3"></path>',
  evaluaciones: '<path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"></path><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"></path><path d="M9 12h6M9 16h4"></path>',
  marcos: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>',
  ajustes: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6h.09A1.65 1.65 0 0 0 10.6 3.09V3a2 2 0 1 1 4 0v.09A1.65 1.65 0 0 0 16.11 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.4 9v.09c.36.14.66.4.85.72"></path>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"></rect><rect x="14" y="3" width="7" height="7" rx="2"></rect><rect x="3" y="14" width="7" height="7" rx="2"></rect><rect x="14" y="14" width="7" height="7" rx="2"></rect>',
  buscar: '<circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4-4"></path>',
  plus: '<path d="M12 5v14M5 12h14"></path>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="M16 17l5-5-5-5M21 12H9"></path>',
  check: '<path d="M20 6 9 17l-5-5"></path>',
  reprocesar: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path><path d="M3 21v-5h5"></path>',
  cerrar: '<path d="M18 6 6 18"></path><path d="M6 6l12 12"></path>',
  descargar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="M7 10l5 5 5-5"></path><path d="M12 15V3"></path>',
  editar: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path>',
};
function icon(name, size, strokeWidth) {
  size = size || 18;
  strokeWidth = strokeWidth || 2.75;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

// Logo del sistema: dos "marcos" (encuadres) superpuestos con un check en el
// de adelante — compara varios marcos de gestión de datos y valida el
// recomendado, que es justamente lo que hace la herramienta.
function logoMarcos(size) {
  size = size || 32;
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logoMarcosGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color:var(--color-accent)"></stop>
        <stop offset="1" style="stop-color:var(--color-accent-2)"></stop>
      </linearGradient>
    </defs>
    <rect width="32" height="32" rx="9" fill="url(#logoMarcosGrad)"></rect>
    <rect x="6.5" y="6.5" width="14" height="14" rx="3.5" stroke="#fff" stroke-opacity="0.5" stroke-width="2"></rect>
    <rect x="11.5" y="11.5" width="14" height="14" rx="3.5" stroke="#fff" stroke-width="2"></rect>
    <path d="M15 18.7l2.1 2.1 4.2-4.6" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  </svg>`;
}

// ---------------------------------------------------------------------------
// Utilidades de render
// ---------------------------------------------------------------------------

function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function fmtFecha(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fmtFechaHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  return d.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function siglas(nombre) {
  const palabras = (nombre || "").trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return "—";
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
}
function estadoTagClase(estadoLabel) {
  if (estadoLabel === "En progreso") return "tag-accent";
  if (estadoLabel === "Validada") return "tag-accent-2";
  if (estadoLabel === "Finalizada") return "tag-accent-2";
  return "tag-neutral";
}
function debounce(fn, ms) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

let _toastTimer = null;
function toast(message, isError) {
  const root = document.getElementById("toast-root");
  root.innerHTML = `<div class="toast${isError ? " is-error" : ""}">${esc(message)}</div>`;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    root.innerHTML = "";
  }, 3200);
}

// ---------------------------------------------------------------------------
// Estado global de navegación + caches de catálogos
// ---------------------------------------------------------------------------

const cache = { capacidades: null, marcos: null };

async function getCapacidades() {
  if (!cache.capacidades) cache.capacidades = await api("GET", "/capacidades");
  return cache.capacidades;
}
async function getMarcos() {
  if (!cache.marcos) cache.marcos = await api("GET", "/marcos");
  return cache.marcos;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

function parseHash() {
  const h = location.hash.replace(/^#\/?/, "");
  const parts = h.split("/").filter(Boolean);
  return { screen: parts[0] || "menu", params: parts.slice(1) };
}
function navigate(path) {
  location.hash = path;
}

const root = () => document.getElementById("root");

async function route() {
  const { screen, params } = parseHash();

  if (!estaAutenticado()) {
    if (screen !== "login") {
      location.hash = "#/login";
      return;
    }
    renderLogin();
    return;
  }
  if (screen === "login") {
    location.hash = "#/menu";
    return;
  }

  try {
    switch (screen) {
      case "menu":
        await renderMenu();
        break;
      case "organizaciones":
        if (params[0] === "nueva") await renderRegistrar();
        else if (params[0] && params[1] === "editar") await renderEditarOrganizacion(params[0]);
        else if (params[0]) await renderPerfil(params[0]);
        else await renderBuscar();
        break;
      case "evaluaciones":
        if (params[0] && params[1] === "resultado") await renderResultado(params[0]);
        else if (params[0] && params[1] === "ponderacion") await renderPonderacionPendiente(params[0]);
        else if (params[0] && params[1] === "editar") await renderEvalForm(params[0], { forzar: true });
        else if (params[0]) await renderEvalForm(params[0]);
        else await renderEvaluaciones();
        break;
      case "marcos":
        await renderMarcos();
        break;
      case "ajustes":
        if (params[0] === "usuarios") await renderUsuarios();
        else if (params[0] === "ia") await renderEstadoIA();
        else if (params[0] === "umbrales") await renderUmbrales();
        else if (params[0] === "marcos" && params[1]) await renderGestionMarco(params[1]);
        else if (params[0] === "marcos") await renderAjustesMarcos();
        else await renderAjustes();
        break;
      default:
        navigate("#/menu");
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return; // ya redirigido
    console.error(err);
    mountApp(
      "",
      `<div class="banner banner-error" style="max-width:640px;">Ocurrió un error inesperado: ${esc(err.message)}</div>`
    );
  }
}
window.addEventListener("hashchange", route);
window.addEventListener("DOMContentLoaded", route);

// ---------------------------------------------------------------------------
// Shell de la aplicación (sidebar + main), igual que el mockup
// ---------------------------------------------------------------------------

const NAV_ITEMS = [
  { key: "menu", label: "Menú principal", icon: "grid", href: "#/menu" },
  { key: "organizaciones", label: "Organizaciones", icon: "organizaciones", href: "#/organizaciones" },
  { key: "evaluaciones", label: "Evaluaciones", icon: "evaluaciones", href: "#/evaluaciones" },
  { key: "marcos", label: "Marcos", icon: "marcos", href: "#/marcos" },
  { key: "ajustes", label: "Ajustes", icon: "ajustes", href: "#/ajustes" },
];

async function sidebarHtml(activeKey) {
  const usuario = getUsuario() || {};
  const inic = siglas(usuario.nombre || usuario.email || "?");

  let evalEnCursoHtml = "";
  try {
    const evals = await api("GET", "/evaluaciones");
    const activas = evals
      .filter((e) => e.estado === "registro_informacion" || e.estado === "ponderacion_pendiente" || e.estado === "observado_reproceso")
      .sort((a, b) => new Date(b.actualizado_en || b.creado_en) - new Date(a.actualizado_en || a.creado_en));
    if (activas.length) {
      const e = activas[0];
      evalEnCursoHtml = `
        <div style="padding:16px; border-radius:24px; background:var(--color-accent-2-100);">
          <div style="font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:var(--color-accent-2-800); margin-bottom:6px;">Evaluación en curso</div>
          <div style="font-family:var(--font-heading); font-size:15px; line-height:1.25; margin-bottom:10px;">${esc(e.organizacion_nombre || "—")}</div>
          <div style="height:6px; border-radius:999px; background:var(--color-accent-2-300); overflow:hidden; margin-bottom:10px;">
            <div style="height:100%; width:${e.progreso_pct || 0}%; background:var(--color-accent-2-600);"></div>
          </div>
          <button class="btn btn-secondary" style="width:100%; font-size:13px;" data-nav="#/evaluaciones/${e.id}">Continuar</button>
        </div>`;
    }
  } catch (e) {
    /* sidebar no debe romper la pantalla si esto falla */
  }

  return `
    <aside style="width:272px; flex:none; padding:26px 18px 22px; display:flex; flex-direction:column; gap:28px; background:var(--color-surface); border-radius:0 34px 34px 0;">
      <div style="display:flex; align-items:center; gap:11px; padding-inline:8px;">
        ${logoMarcos(32)}
        <span style="font-family:var(--font-heading); font-size:17px; line-height:1.1;">GDP</span>
      </div>
      <nav class="side-nav" style="display:flex; flex-direction:column; gap:4px;">
        ${NAV_ITEMS.map(
          (n) => `<button data-nav="${n.href}" ${n.key === activeKey ? 'aria-current="page"' : ""}>${icon(n.icon)}${esc(n.label)}</button>`
        ).join("")}
      </nav>
      <div style="margin-top:auto; display:flex; flex-direction:column; gap:14px;">
        ${evalEnCursoHtml}
        <div style="display:flex; align-items:center; gap:10px; padding:8px;">
          <div style="width:34px; height:34px; border-radius:50%; background:var(--color-accent-300); display:grid; place-items:center; font-family:var(--font-heading); font-size:14px; color:var(--color-accent-900);">${esc(inic)}</div>
          <div style="min-width:0;">
            <div style="font-size:13px; font-weight:600;">${esc(usuario.nombre || "—")}</div>
            <div class="text-muted" style="font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(usuario.email || "")}</div>
          </div>
          <button class="btn btn-icon btn-ghost" style="margin-left:auto;" title="Cerrar sesión" id="btn-logout">${icon("logout", 17)}</button>
        </div>
      </div>
    </aside>`;
}

function mountApp(sidebarHtmlStr, mainHtmlStr, activeKey) {
  root().innerHTML = `
    <div style="min-height:100vh; display:flex; background:var(--color-bg); font-family:var(--font-body);">
      ${sidebarHtmlStr}
      <main style="flex:1; min-width:0; padding:28px 44px 72px;">${mainHtmlStr}</main>
    </div>`;
  bindNav();
}

function bindNav() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-nav"));
    });
  });
  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", () => {
      cerrarSesion();
      navigate("#/login");
    });
  }
}

async function mountScreen(activeKey, mainHtmlStr) {
  const sb = await sidebarHtml(activeKey);
  mountApp(sb, mainHtmlStr, activeKey);
}

// ---------------------------------------------------------------------------
// Progreso del procesamiento por IA (finalizar / ajustar-pesos): ambos
// endpoints responden enseguida y procesan en segundo plano; acá se sondea
// el avance real (cantidad de llamadas a la IA ya completadas) hasta que
// termina, en vez de dejar al usuario sin ninguna señal durante la espera.
// ---------------------------------------------------------------------------

function pintarProcesandoIA(hecho, total) {
  const pct = total ? Math.min(100, Math.round((100 * hecho) / total)) : 0;
  mountScreen(
    "evaluaciones",
    `<div style="max-width:560px; margin:90px auto 0; text-align:center;">
      <div class="spinner" style="width:34px; height:34px; border-width:4px; margin:0 auto 24px;"></div>
      <h2 style="font-size:26px; margin-bottom:8px;">Procesando con inteligencia artificial</h2>
      <p class="text-muted" style="font-size:14px; margin-bottom:28px;">Puede tardar varios minutos: cada factor de adecuación y cada acción del roadmap se redactan con el modelo conectado.</p>
      <div style="display:flex; align-items:center; gap:16px;">
        <div style="flex:1; height:10px; border-radius:999px; background:var(--color-surface); overflow:hidden;">
          <div style="height:100%; width:${pct}%; background:var(--color-accent); transition:width .4s ease;"></div>
        </div>
        <span style="font-size:13px; font-family:var(--font-heading); flex:none; min-width:40px;">${pct}%</span>
      </div>
      <p class="text-muted" style="font-size:12px; margin-top:10px;">${hecho} de ${total || "?"} llamadas a la IA completadas.</p>
    </div>`
  );
}

function esperarProcesamientoIA(evId, totalInicial) {
  return new Promise((resolve, reject) => {
    pintarProcesandoIA(0, totalInicial);
    const intervalo = setInterval(async () => {
      try {
        const estado = await api("GET", `/evaluaciones/${evId}/progreso-ia`);
        pintarProcesandoIA(estado.hecho, estado.total || totalInicial);
        if (estado.terminado) {
          clearInterval(intervalo);
          if (estado.error) reject(new Error(estado.error));
          else resolve();
        }
      } catch (err) {
        clearInterval(intervalo);
        reject(err);
      }
    }, 1200);
  });
}

// ---------------------------------------------------------------------------
// Pantalla: login
// ---------------------------------------------------------------------------

function renderLogin() {
  root().innerHTML = `
    <div style="min-height:100vh; display:grid; grid-template-columns:1.05fr 1fr; background:var(--color-bg);">
      <div style="position:relative; overflow:hidden; padding:64px 64px 56px; display:flex; flex-direction:column; justify-content:space-between; background:var(--color-accent-2-800); color:var(--color-neutral-100);">
        <div style="position:absolute; width:520px; height:520px; border-radius:50%; background:color-mix(in srgb, #fff 8%, transparent); right:-180px; top:-160px;"></div>
        <div style="position:absolute; width:260px; height:260px; border-radius:50%; background:color-mix(in srgb, var(--color-accent) 26%, transparent); left:-90px; bottom:40px;"></div>
        <div style="position:relative; display:flex; align-items:center; gap:12px;">
          ${logoMarcos(34)}
          <span style="font-family:var(--font-heading); font-size:19px;">GDP</span>
        </div>
        <div style="position:relative; max-width:520px;">
          <h1 style="font-size:48px; color:var(--color-neutral-100); margin-bottom:20px;">Apoyo a la decisión en la selección de marcos de gestión de datos</h1>
          <p style="font-size:16px; opacity:.82; max-width:440px;">Diagnóstico de capacidades, valoración de factores de adecuación y recomendación trazable de marcos, con validación profesional del consultor.</p>
        </div>
        <div style="position:relative; display:flex; gap:10px; flex-wrap:wrap;">
          ${["DAMA-DMBOK", "DCAM", "COBIT 2019", "ISO 8000", "ISO/IEC 27001", "DMM"].map((t) => `<span class="tag tag-neutral">${t}</span>`).join("")}
        </div>
      </div>
      <div style="display:grid; place-items:center; padding:48px;">
        <div style="width:min(420px, 100%);">
          <h2 style="font-size:34px; margin-bottom:6px;">Iniciar sesión</h2>
          <p class="text-muted" style="font-size:14px; margin-bottom:32px;">Acceso restringido a consultores registrados.</p>
          <form id="form-login" style="display:flex; flex-direction:column; gap:18px;">
            <div class="field">
              <label>Correo electrónico institucional</label>
              <input class="input" type="email" name="email" placeholder="nombre@consultora.com" required autocomplete="username">
            </div>
            <div class="field">
              <label>Contraseña</label>
              <input class="input" type="password" name="password" placeholder="••••••••••" required autocomplete="current-password">
            </div>
            <div id="login-error"></div>
            <button class="btn btn-primary btn-block" style="min-height:46px; font-size:15px;" type="submit" id="btn-login">Ingresar</button>
          </form>
        </div>
      </div>
    </div>`;

  document.getElementById("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = document.getElementById("btn-login");
    const errBox = document.getElementById("login-error");
    errBox.innerHTML = "";
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
    try {
      const data = await api("POST", "/auth/login", { email: fd.get("email"), password: fd.get("password") });
      localStorage.setItem("token", data.token);
      localStorage.setItem("usuario", JSON.stringify(data.usuario));
      navigate("#/menu");
    } catch (err) {
      errBox.innerHTML = `<div class="banner banner-error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = "Ingresar";
    }
  });
}

// ---------------------------------------------------------------------------
// Pantalla: menú principal
// ---------------------------------------------------------------------------

async function renderMenu() {
  await mountScreen("menu", `<div style="max-width:1080px;"><div class="skeleton-row"></div></div>`);

  const usuario = getUsuario() || {};
  const nombre = (usuario.nombre || "").split(" ")[0] || "consultor/a";

  const [orgsResp, evals] = await Promise.all([
    api("GET", "/organizaciones?tamano_pagina=1"),
    api("GET", "/evaluaciones"),
  ]);
  const totalOrgs = orgsResp.total;
  const enCurso = evals.filter((e) => e.estado === "registro_informacion" || e.estado === "ponderacion_pendiente" || e.estado === "observado_reproceso").length;
  const finalizadas = evals.filter((e) => ["pendiente_validacion", "aprobado", "rechazado"].includes(e.estado)).length;

  const actividad = evals
    .slice()
    .sort((a, b) => new Date(b.actualizado_en || b.creado_en) - new Date(a.actualizado_en || a.creado_en))
    .slice(0, 3)
    .map((e) => ({
      titulo: `${esc(e.organizacion_nombre || "Evaluación")} · Evaluación ${e.numero || "—"} — ${esc(e.estado_label)}`,
      detalle: `Progreso: ${e.progreso_pct ?? 0}%`,
      fecha: fmtFecha(e.actualizado_en || e.creado_en),
      href: e.resultado ? `#/evaluaciones/${e.id}/resultado` : `#/evaluaciones/${e.id}`,
    }));

  const modulos = [
    { icono: "organizaciones", bg: "var(--color-accent-200)", fg: "var(--color-accent-800)", titulo: "Organizaciones", desc: "Registro, búsqueda y perfil de las organizaciones evaluadas.", meta: `${totalOrgs} organización(es) registrada(s)`, href: "#/organizaciones" },
    { icono: "evaluaciones", bg: "var(--color-accent-2-200)", fg: "var(--color-accent-2-800)", titulo: "Evaluaciones", desc: "Diagnóstico de capacidades, resultados consolidados y validación.", meta: `${enCurso} en curso · ${finalizadas} finalizada(s)`, href: "#/evaluaciones" },
    { icono: "marcos", bg: "var(--color-neutral-200)", fg: "var(--color-neutral-800)", titulo: "Marcos", desc: "Base de conocimiento de los marcos caracterizados.", meta: "6 marcos · versiones vigentes", href: "#/marcos" },
    { icono: "ajustes", bg: "var(--color-neutral-200)", fg: "var(--color-neutral-800)", titulo: "Ajustes", desc: "Configuración de la herramienta.", meta: "Administración", href: "#/ajustes" },
  ];

  const html = `
    <div style="max-width:1080px;">
      <h1 style="font-size:44px; margin-bottom:10px;">Buen día, ${esc(nombre)}.</h1>
      <p class="text-muted" style="font-size:16px; max-width:560px; margin-bottom:40px;">Seleccioná un módulo para continuar con el proceso de evaluación y recomendación.</p>
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:20px; margin-bottom:44px;">
        ${modulos
          .map(
            (m) => `
          <div class="card mod-card elev-sm" style="padding:26px;" data-nav="${m.href}">
            <div style="width:54px; height:54px; border-radius:50%; background:${m.bg}; display:grid; place-items:center; color:${m.fg}; margin-bottom:6px;">${icon(m.icono, 24)}</div>
            <div class="card-title" style="font-size:22px;">${esc(m.titulo)}</div>
            <p class="card-body" style="font-size:14px;">${esc(m.desc)}</p>
            <div class="card-meta">${esc(m.meta)}</div>
          </div>`
          )
          .join("")}
      </div>
      <h4 style="margin-bottom:14px;">Actividad reciente</h4>
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${
          actividad.length
            ? actividad
                .map(
                  (a) => `
          <div class="row-card" style="display:flex; align-items:center; gap:18px; padding:16px 22px; border-radius:999px; background:var(--color-surface); cursor:pointer;" data-nav="${a.href}">
            <div style="width:8px; height:8px; border-radius:50%; background:var(--color-accent);"></div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:14px; font-weight:600;">${a.titulo}</div>
              <div class="text-muted" style="font-size:12px;">${a.detalle}</div>
            </div>
            <span class="tag tag-neutral">${a.fecha}</span>
          </div>`
                )
                .join("")
            : `<p class="text-muted">Todavía no hay actividad registrada.</p>`
        }
      </div>
    </div>`;

  await mountScreen("menu", html);
}

// ---------------------------------------------------------------------------
// Pantalla: buscar organizaciones
// ---------------------------------------------------------------------------

async function renderBuscar(filtros, pagina) {
  filtros = filtros || {};
  pagina = pagina || 1;
  await mountScreen("organizaciones", `<div style="max-width:1080px;"><div class="skeleton-row"></div></div>`);

  const qp = new URLSearchParams();
  if (filtros.busqueda) qp.set("busqueda", filtros.busqueda);
  if (filtros.pais) qp.set("pais", filtros.pais);
  if (filtros.localidad) qp.set("localidad", filtros.localidad);
  if (filtros.sector) qp.set("sector", filtros.sector);
  qp.set("pagina", String(pagina));
  qp.set("tamano_pagina", "10");

  const resp = await api("GET", `/organizaciones?${qp.toString()}`);
  const totalPaginas = Math.max(1, Math.ceil(resp.total / resp.tamano_pagina));

  const html = `
    <div style="max-width:1080px;">
      <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:24px; margin-bottom:30px;">
        <div>
          <h1 style="font-size:40px; margin-bottom:6px;">Organizaciones</h1>
          <p class="text-muted" style="font-size:15px; margin:0;">${resp.total} organización(es) registrada(s) en la base de la consultora.</p>
        </div>
        <button class="btn btn-primary" style="min-height:42px;" data-nav="#/organizaciones/nueva">${icon("plus", 17)}Registrar organización</button>
      </div>
      <form id="form-filtros" class="card elev-sm" style="padding:18px 22px; margin-bottom:26px;">
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr auto; gap:14px; align-items:end;">
          <div class="field">
            <label>Buscar por nombre</label>
            <div style="position:relative; display:flex; align-items:center;">
              <span style="position:absolute; left:11px; display:flex; color:color-mix(in srgb, var(--color-text) 45%, transparent);">${icon("buscar", 15)}</span>
              <input class="input" name="busqueda" placeholder="Nombre de la organización" style="padding-left:32px;" value="${esc(filtros.busqueda || "")}">
            </div>
          </div>
          <div class="field"><label>País</label><input class="input" name="pais" placeholder="Argentina" value="${esc(filtros.pais || "")}"></div>
          <div class="field"><label>Localidad</label><input class="input" name="localidad" placeholder="Ciudad" value="${esc(filtros.localidad || "")}"></div>
          <div class="field"><label>Sector</label><input class="input" name="sector" placeholder="Rubro" value="${esc(filtros.sector || "")}"></div>
          <button class="btn btn-primary" type="submit" style="min-height:36px;">Filtrar</button>
        </div>
      </form>
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${
          resp.items.length
            ? resp.items
                .map((o) => {
                  const estado = o.evaluaciones_count === 0 ? "Sin evaluar" : "Evaluada";
                  const tagClase = o.evaluaciones_count === 0 ? "tag-neutral" : "tag-accent-2";
                  return `
          <div class="row-card card elev-sm" style="flex-direction:row; align-items:center; gap:24px; padding:20px 26px;">
            <div style="width:46px; height:46px; flex:none; border-radius:50%; background:var(--color-accent-2-200); display:grid; place-items:center; font-family:var(--font-heading); font-size:15px; color:var(--color-accent-2-800);">${esc(siglas(o.nombre))}</div>
            <div style="flex:2.2; min-width:0;">
              <div style="font-family:var(--font-heading); font-size:17px;">${esc(o.nombre)}</div>
              <div class="text-muted" style="font-size:13px;">${esc(o.sector)} · ${esc(o.categoria_tamano || "—")}</div>
            </div>
            <div style="flex:1.4; font-size:13px;">
              <div>${esc(o.localidad)}, ${esc(o.pais)}</div>
              <div class="text-muted" style="font-size:12px;">${o.evaluaciones_count} evaluación(es)${o.ultima_evaluacion ? " · última " + fmtFecha(o.ultima_evaluacion) : ""}</div>
            </div>
            <span class="tag ${tagClase}">${estado}</span>
            <button class="btn btn-secondary" style="flex:none;" data-nav="#/organizaciones/${o.id}">Ver perfil</button>
          </div>`;
                })
                .join("")
            : `<div class="banner">Todavía no hay organizaciones registradas con esos criterios. Probá con otros filtros o registrá una nueva.</div>`
        }
      </div>
      ${
        totalPaginas > 1
          ? `<div style="display:flex; align-items:center; justify-content:center; gap:8px; margin-top:30px;">
              <button class="btn btn-secondary btn-icon" id="pg-prev" ${pagina <= 1 ? "disabled" : ""}>‹</button>
              <span class="tag tag-neutral" style="padding:8px 14px;">${pagina} / ${totalPaginas}</span>
              <button class="btn btn-secondary btn-icon" id="pg-next" ${pagina >= totalPaginas ? "disabled" : ""}>›</button>
            </div>`
          : ""
      }
    </div>`;

  await mountScreen("organizaciones", html);

  document.getElementById("form-filtros").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    renderBuscar(
      { busqueda: fd.get("busqueda"), pais: fd.get("pais"), localidad: fd.get("localidad"), sector: fd.get("sector") },
      1
    );
  });
  const prev = document.getElementById("pg-prev");
  const next = document.getElementById("pg-next");
  if (prev) prev.addEventListener("click", () => renderBuscar(filtros, pagina - 1));
  if (next) next.addEventListener("click", () => renderBuscar(filtros, pagina + 1));
}

// ---------------------------------------------------------------------------
// Pantalla: registrar organización (wizard de 2 pasos: datos, prioridades)
// ---------------------------------------------------------------------------

const registrarState = {
  paso: 1,
  nombre: "",
  sector: "",
  telefono: "",
  email: "",
  pais: "",
  localidad: "",
  codigo_postal: "",
  nivel_regulacion: "medio",
  cantidad_personas: "",
  entorno_tecnologico_nivel: 2,
  entorno_tecnologico_descripcion: "",
  prioridades: [], // [{texto, orden, descripcion, horizonte}]
  documentos: [], // nombres de archivo adjuntados (solo visual, no se suben al servidor todavía)
  // Relevamiento para la ponderación de factores de adecuación.
  cantidad_sedes: "1",
  opera_en_mas_de_un_pais: false,
  cantidad_sistemas_criticos: "",
  intercambios_automatizados: true,
  conviven_sistemas_heredados_y_nube: false,
  organismo_control_audita: false,
  certificacion_exigida: false,
  trata_datos_sensibles: false,
  personal_gestion_datos: "",
  presupuesto_asignado: false,
  error: null,
  duplicados: null,
  guardando: false,
};

function resetRegistrarState() {
  Object.assign(registrarState, {
    paso: 1,
    nombre: "",
    sector: "",
    telefono: "",
    email: "",
    pais: "",
    localidad: "",
    codigo_postal: "",
    nivel_regulacion: "medio",
    cantidad_personas: "",
    entorno_tecnologico_nivel: 2,
    entorno_tecnologico_descripcion: "",
    prioridades: [],
    documentos: [],
    cantidad_sedes: "1",
    opera_en_mas_de_un_pais: false,
    cantidad_sistemas_criticos: "",
    intercambios_automatizados: true,
    conviven_sistemas_heredados_y_nube: false,
    organismo_control_audita: false,
    certificacion_exigida: false,
    trata_datos_sensibles: false,
    personal_gestion_datos: "",
    presupuesto_asignado: false,
    error: null,
    duplicados: null,
    guardando: false,
  });
}

// Campos booleanos del relevamiento que se editan con un <select>
// Sí/No (segControl de dos opciones, valor "si"/"no" convertido a boolean).
const CAMPOS_BOOLEANOS_PONDERACION = [
  "opera_en_mas_de_un_pais",
  "intercambios_automatizados",
  "conviven_sistemas_heredados_y_nube",
  "organismo_control_audita",
  "certificacion_exigida",
  "trata_datos_sensibles",
  "presupuesto_asignado",
];

function segSiNo(name, current) {
  return segControl(name, [{ value: "si", label: "Sí" }, { value: "no", label: "No" }], current ? "si" : "no", { compacto: true });
}

function segControl(name, options, current, opciones) {
  const { compacto = false } = opciones || {};
  const claseExtra = compacto ? " seg-mini seg-compacto" : "";
  return `<div class="seg${claseExtra}" data-seg="${name}">
    ${options
      .map(
        (o) => `<label class="seg-opt${String(o.value) === String(current) ? " is-checked" : ""}" data-seg-opt="${esc(o.value)}"><span>${esc(o.label)}</span></label>`
      )
      .join("")}
  </div>`;
}

function renderRegistrarPaso1(footerBotones) {
  const s = registrarState;
  const footer =
    footerBotones !== undefined
      ? footerBotones
      : `<button class="btn btn-ghost" type="button" data-nav="#/organizaciones">Cancelar</button>
         <button class="btn btn-primary" type="submit">Siguiente: prioridades</button>`;
  return `
    <div class="card elev-sm" style="padding:32px; gap:26px;">
      <div>
        <h4 style="margin-bottom:4px;">Identificación y contacto</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">Se requiere al menos un dato de contacto: teléfono o correo electrónico.</p>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:18px;">
        <div class="field"><label>Nombre de la organización *</label><input class="input" name="nombre" placeholder="Cooperativa Agrícola del Litoral" value="${esc(s.nombre)}" required></div>
        <div class="field"><label>Sector o rubro de actividad *</label><input class="input" name="sector" placeholder="Agroindustria" value="${esc(s.sector)}" required></div>
        <div class="field"><label>Teléfono (con prefijo internacional)</label><input class="input" name="telefono" placeholder="+54 342 000 0000" value="${esc(s.telefono)}"></div>
        <div class="field"><label>Correo electrónico</label><input class="input" type="email" name="email" placeholder="contacto@organizacion.coop" value="${esc(s.email)}"></div>
      </div>
      <hr class="hr" style="margin:0;">
      <div><h4 style="margin-bottom:4px;">Ubicación</h4></div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:18px;">
        <div class="field"><label>País *</label><input class="input" name="pais" placeholder="Argentina" value="${esc(s.pais)}" required></div>
        <div class="field"><label>Localidad o ciudad *</label><input class="input" name="localidad" placeholder="Santa Fe" value="${esc(s.localidad)}" required></div>
        <div class="field"><label>Código postal *</label><input class="input" name="codigo_postal" placeholder="S3000" value="${esc(s.codigo_postal)}" required></div>
      </div>
      <hr class="hr" style="margin:0;">
      <div>
        <h4 style="margin-bottom:4px;">Contexto organizacional</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">La categoría de tamaño se deriva automáticamente a partir de la cantidad de personas.</p>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px; align-items:start;">
        <div class="field">
          <label>Nivel de regulación aplicable</label>
          ${segControl("nivel_regulacion", [{ value: "bajo", label: "Bajo" }, { value: "medio", label: "Medio" }, { value: "alto", label: "Alto" }], s.nivel_regulacion)}
        </div>
        <div class="field"><label>Cantidad aproximada de personas *</label><input class="input" type="number" min="1" name="cantidad_personas" placeholder="180" value="${esc(s.cantidad_personas)}" required></div>
      </div>
      <div class="field">
        <label>Nivel de desarrollo del entorno tecnológico</label>
        ${segControl(
          "entorno_tecnologico_nivel",
          [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} · ${ENTORNO_LABELS[n]}` })),
          s.entorno_tecnologico_nivel
        )}
        <div class="banner" style="margin-top:10px; display:flex; align-items:center; gap:12px; font-size:13px;">
          <span style="flex:none; width:24px; height:24px; border-radius:50%; background:var(--color-accent); color:#fff; display:grid; place-items:center; font-family:var(--font-heading); font-size:12px;">${esc(s.entorno_tecnologico_nivel)}</span>
          <span>${esc(ENTORNO_DESC[s.entorno_tecnologico_nivel])}</span>
        </div>
      </div>
      <div class="field">
        <label>Descripción del entorno tecnológico (opcional)</label>
        <textarea class="input" name="entorno_tecnologico_descripcion" placeholder="Sistemas principales, infraestructura, integraciones u otras observaciones.">${esc(s.entorno_tecnologico_descripcion)}</textarea>
      </div>
      <hr class="hr" style="margin:0;">
      <div>
        <h4 style="margin-bottom:4px;">Datos para el cálculo de pesos</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">Con estos datos del relevamiento el sistema determina el nivel de importancia (1 a 3) de cada factor de adecuación y, a partir de él, su peso. El consultor podrá ajustar el nivel más adelante, con justificación.</p>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px;">
        <div class="field"><label>Cantidad de sedes</label><input class="input" type="number" min="1" name="cantidad_sedes" value="${esc(s.cantidad_sedes)}"></div>
        <div class="field"><label>¿Opera en más de un país?</label>${segSiNo("opera_en_mas_de_un_pais", s.opera_en_mas_de_un_pais)}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:22px;">
        <div class="field"><label>Sistemas que almacenan datos críticos</label><input class="input" type="number" min="0" name="cantidad_sistemas_criticos" value="${esc(s.cantidad_sistemas_criticos)}"></div>
        <div class="field"><label>¿Intercambios entre sistemas automatizados?</label>${segSiNo("intercambios_automatizados", s.intercambios_automatizados)}</div>
        <div class="field"><label>¿Conviven sistemas heredados con la nube?</label>${segSiNo("conviven_sistemas_heredados_y_nube", s.conviven_sistemas_heredados_y_nube)}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px;">
        <div class="field"><label>¿Un organismo de control puede auditar o sancionar la gestión de la información? (p. ej. BCRA)</label>${segSiNo("organismo_control_audita", s.organismo_control_audita)}</div>
        <div class="field"><label>¿Se exige una certificación por ley, regulador o contrato?</label>${segSiNo("certificacion_exigida", s.certificacion_exigida)}</div>
      </div>
      <div class="field" style="max-width:320px;"><label>¿Se tratan datos sensibles?</label>${segSiNo("trata_datos_sensibles", s.trata_datos_sensibles)}</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px;">
        <div class="field"><label>Personas dedicadas a la gestión de datos</label><input class="input" type="number" min="0" name="personal_gestion_datos" value="${esc(s.personal_gestion_datos)}"></div>
        <div class="field"><label>¿Hay presupuesto específico asignado?</label>${segSiNo("presupuesto_asignado", s.presupuesto_asignado)}</div>
      </div>
      ${s.error ? `<div class="banner banner-error">${esc(s.error)}</div>` : ""}
      ${footer ? `<div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px;">${footer}</div>` : ""}
    </div>`;
}

function renderDuplicadosWarning() {
  const s = registrarState;
  return `
    <div class="banner banner-error">
      <div style="margin-bottom:8px;"><strong>Ya existe una organización con nombre, país y localidad similares:</strong></div>
      <ul style="margin:0 0 10px 18px; padding:0;">
        ${s.duplicados.map((o) => `<li>${esc(o.nombre)} — ${esc(o.localidad)}, ${esc(o.pais)}</li>`).join("")}
      </ul>
      <button class="btn btn-secondary" type="button" id="btn-confirmar-duplicado">Registrar de todas formas</button>
    </div>`;
}

function renderRegistrarPaso2(footerBotones) {
  const s = registrarState;
  const seleccionadas = new Set(s.prioridades.map((p) => p.texto));
  const footer =
    footerBotones !== undefined
      ? footerBotones
      : `<button class="btn btn-ghost" type="button" id="btn-paso-atras">Atrás</button>
         <button class="btn btn-primary" type="submit">Siguiente: documentos</button>`;
  return `
    <div class="card elev-sm" style="padding:32px; gap:22px;">
      <div>
        <h4 style="margin-bottom:4px;">Prioridades estratégicas declaradas</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">Elegí del catálogo o agregá las tuyas propias, hasta 5 en total. El orden en que se agregan define su prioridad relativa.</p>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:10px;" id="prioridades-grid">
        ${PRIORIDADES_CATALOGO.map(
          (p) => `<span class="check${seleccionadas.has(p) ? " is-checked" : ""}" data-prioridad="${esc(p)}">${esc(p)}</span>`
        ).join("")}
      </div>
      <div class="field">
        <label>Agregar una prioridad propia</label>
        <div style="display:flex; gap:10px;">
          <input class="input" id="prioridad-personalizada" placeholder="Escribí una prioridad estratégica que no esté en el catálogo">
          <button class="btn btn-secondary" type="button" id="btn-agregar-prioridad" style="flex:none;">${icon("plus", 16)}Agregar</button>
        </div>
      </div>
      <div>
        <label style="display:block; font-size:12px; margin-bottom:8px; color:color-mix(in srgb, var(--color-text) 70%, transparent);">Prioridades agregadas (en orden)</label>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${
            s.prioridades.length
              ? s.prioridades
                  .map(
                    (p, i) => `<div style="display:flex; align-items:center; gap:12px; padding:9px 16px; border-radius:999px; background:var(--color-bg);">
                <span class="tag tag-accent" style="flex:none;">${i + 1}</span>
                <span style="flex:1; font-size:13px;">${esc(p.texto)}</span>
                <button class="btn btn-icon btn-ghost" type="button" data-quitar-prioridad="${i}" title="Quitar">✕</button>
              </div>`
                  )
                  .join("")
              : `<p class="text-muted" style="font-size:12px; margin:0;">Todavía no agregaste ninguna prioridad.</p>`
          }
        </div>
      </div>
      ${s.error ? `<div class="banner banner-error">${esc(s.error)}</div>` : ""}
      ${footer ? `<div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px;">${footer}</div>` : ""}
    </div>`;
}

function renderRegistrarPaso3() {
  const s = registrarState;
  return `
    <div class="card elev-sm" style="padding:32px; gap:22px;">
      <div>
        <h4 style="margin-bottom:4px;">Documentos de respaldo</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">Relevamientos, organigramas, políticas u otra documentación de referencia (opcional).</p>
      </div>
      <div>
        <label class="btn btn-secondary" for="input-documentos" style="cursor:pointer;">${icon("plus", 16)}Adjuntar archivos</label>
        <input type="file" id="input-documentos" multiple style="display:none;">
        <div style="display:flex; flex-direction:column; gap:8px; margin-top:14px;">
          ${
            s.documentos.length
              ? s.documentos
                  .map(
                    (f, i) => `<div style="display:flex; align-items:center; gap:12px; padding:10px 16px; border-radius:999px; background:var(--color-bg);">
                <span style="flex:1; font-size:13px;">📄 ${esc(f.name)}</span>
                <button class="btn btn-icon btn-ghost" type="button" data-quitar-doc="${i}" title="Quitar">✕</button>
              </div>`
                  )
                  .join("")
              : `<p class="text-muted" style="font-size:12px; margin:0;">Todavía no se adjuntó ningún archivo.</p>`
          }
        </div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px;">
        <button class="btn btn-ghost" type="button" id="btn-paso-atras">Atrás</button>
        <button class="btn btn-primary" type="submit">Siguiente: revisión</button>
      </div>
    </div>`;
}

function renderRegistrarPaso4() {
  const s = registrarState;
  const filaResumen = (label, valor) => `<div style="display:flex; justify-content:space-between; gap:16px; padding:9px 0; border-bottom:1px solid var(--color-divider);"><span class="text-muted">${label}</span><strong style="text-align:right;">${valor}</strong></div>`;
  return `
    <div class="card elev-sm" style="padding:32px; gap:22px;">
      <div>
        <h4 style="margin-bottom:4px;">Revisión y alta</h4>
        <p class="text-muted" style="font-size:13px; margin:0;">Revisá los datos antes de confirmar el registro.</p>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:28px;">
        <div>
          <h5 style="margin-bottom:8px;">Identificación y contacto</h5>
          ${filaResumen("Nombre", esc(s.nombre))}
          ${filaResumen("Sector", esc(s.sector))}
          ${filaResumen("Teléfono", esc(s.telefono || "—"))}
          ${filaResumen("Correo", esc(s.email || "—"))}
          <h5 style="margin:18px 0 8px;">Ubicación</h5>
          ${filaResumen("País", esc(s.pais))}
          ${filaResumen("Localidad", esc(s.localidad))}
          ${filaResumen("Código postal", esc(s.codigo_postal))}
        </div>
        <div>
          <h5 style="margin-bottom:8px;">Contexto organizacional</h5>
          ${filaResumen("Regulación", esc(s.nivel_regulacion))}
          ${filaResumen("Cantidad de personas", esc(s.cantidad_personas))}
          ${filaResumen("Entorno tecnológico", `${s.entorno_tecnologico_nivel} · ${esc(ENTORNO_LABELS[s.entorno_tecnologico_nivel])}`)}
          <h5 style="margin:18px 0 8px;">Datos para el cálculo de pesos</h5>
          ${filaResumen("Sedes / ¿Multipaís?", `${esc(s.cantidad_sedes || "—")} / ${s.opera_en_mas_de_un_pais ? "Sí" : "No"}`)}
          ${filaResumen("Sistemas críticos / automatizados", `${esc(s.cantidad_sistemas_criticos || "—")} / ${s.intercambios_automatizados ? "Sí" : "No"}`)}
          ${filaResumen("Organismo de control / certificación", `${s.organismo_control_audita ? "Sí" : "No"} / ${s.certificacion_exigida ? "Sí" : "No"}`)}
          ${filaResumen("Personal / presupuesto", `${esc(s.personal_gestion_datos || "0")} / ${s.presupuesto_asignado ? "Sí" : "No"}`)}
          <h5 style="margin:18px 0 8px;">Prioridades estratégicas</h5>
          ${
            s.prioridades.length
              ? `<div style="display:flex; flex-direction:column; gap:6px;">${s.prioridades.map((p, i) => `<div style="font-size:13px;">${i + 1}. ${esc(p.texto)}</div>`).join("")}</div>`
              : `<p class="text-muted" style="font-size:13px; margin:0;">Sin prioridades declaradas.</p>`
          }
          <h5 style="margin:18px 0 8px;">Documentos</h5>
          ${
            s.documentos.length
              ? `<div style="display:flex; flex-direction:column; gap:6px;">${s.documentos.map((f) => `<div style="font-size:13px;">📄 ${esc(f.name)}</div>`).join("")}</div>`
              : `<p class="text-muted" style="font-size:13px; margin:0;">Sin documentos adjuntos.</p>`
          }
        </div>
      </div>
      ${s.error ? `<div class="banner banner-error">${esc(s.error)}</div>` : ""}
      ${s.duplicados ? renderDuplicadosWarning() : ""}
      <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px;">
        <button class="btn btn-ghost" type="button" id="btn-paso-atras">Atrás</button>
        <button class="btn btn-primary" type="submit" ${s.guardando ? "disabled" : ""}>${s.guardando ? '<span class="spinner"></span>' : "Registrar organización"}</button>
      </div>
    </div>`;
}

async function renderRegistrar() {
  resetRegistrarState();
  await paintRegistrar();
}

const REGISTRAR_PASOS = [
  { n: 1, titulo: "Datos generales" },
  { n: 2, titulo: "Prioridades estratégicas" },
  { n: 3, titulo: "Documentos" },
  { n: 4, titulo: "Revisión y alta" },
];

function renderRegistrarPasoActual() {
  const s = registrarState;
  if (s.paso === 1) return renderRegistrarPaso1();
  if (s.paso === 2) return renderRegistrarPaso2();
  if (s.paso === 3) return renderRegistrarPaso3();
  return renderRegistrarPaso4();
}

async function paintRegistrar() {
  const s = registrarState;
  const html = `
    <div style="max-width:940px;">
      <h1 style="font-size:40px; margin-bottom:8px;">Registrar organización</h1>
      <p class="text-muted" style="font-size:15px; max-width:620px; margin-bottom:32px;">El registro se divide en cuatro pasos; el avance se conserva mientras completás el formulario.</p>
      <div style="display:flex; align-items:center; gap:0; margin-bottom:38px;">
        ${REGISTRAR_PASOS
          .map(
            (p) => `<div style="flex:1; display:flex; align-items:center; gap:12px;">
              <div style="width:34px; height:34px; flex:none; border-radius:50%; display:grid; place-items:center; font-family:var(--font-heading); font-size:14px; background:${p.n === s.paso ? "var(--color-accent)" : "var(--color-neutral-200)"}; color:${p.n === s.paso ? "#fff" : "var(--color-neutral-700)"};">${p.n}</div>
              <div style="font-size:13px; line-height:1.2;">${p.titulo}</div>
              <div style="flex:1; height:2px; background:var(--color-divider);"></div>
            </div>`
          )
          .join("")}
      </div>
      <form id="form-registrar">
        ${renderRegistrarPasoActual()}
      </form>
    </div>`;
  await mountScreen("organizaciones", html);
  bindRegistrarEvents();
}

function readPaso1Form() {
  const form = document.getElementById("form-registrar");
  const fd = new FormData(form);
  const s = registrarState;
  s.nombre = fd.get("nombre") || "";
  s.sector = fd.get("sector") || "";
  s.telefono = fd.get("telefono") || "";
  s.email = fd.get("email") || "";
  s.pais = fd.get("pais") || "";
  s.localidad = fd.get("localidad") || "";
  s.codigo_postal = fd.get("codigo_postal") || "";
  s.cantidad_personas = fd.get("cantidad_personas") || "";
  s.entorno_tecnologico_descripcion = fd.get("entorno_tecnologico_descripcion") || "";
  s.cantidad_sedes = fd.get("cantidad_sedes") || "";
  s.cantidad_sistemas_criticos = fd.get("cantidad_sistemas_criticos") || "";
  s.personal_gestion_datos = fd.get("personal_gestion_datos") || "";
}

async function submitRegistrar() {
  const s = registrarState;
  s.guardando = true;
  s.error = null;
  await paintRegistrar();
  try {
    const payload = {
      nombre: s.nombre,
      sector: s.sector,
      nivel_regulacion: s.nivel_regulacion,
      pais: s.pais,
      localidad: s.localidad,
      codigo_postal: s.codigo_postal,
      telefono: s.telefono || null,
      email: s.email || null,
      entorno_tecnologico_nivel: s.entorno_tecnologico_nivel,
      entorno_tecnologico_descripcion: s.entorno_tecnologico_descripcion || null,
      cantidad_personas: parseInt(s.cantidad_personas, 10),
      prioridades: s.prioridades,
      confirmar_duplicado: !!s._confirmarDuplicado,
      cantidad_sedes: s.cantidad_sedes ? parseInt(s.cantidad_sedes, 10) : null,
      opera_en_mas_de_un_pais: s.opera_en_mas_de_un_pais,
      cantidad_sistemas_criticos: s.cantidad_sistemas_criticos ? parseInt(s.cantidad_sistemas_criticos, 10) : null,
      intercambios_automatizados: s.intercambios_automatizados,
      conviven_sistemas_heredados_y_nube: s.conviven_sistemas_heredados_y_nube,
      organismo_control_audita: s.organismo_control_audita,
      certificacion_exigida: s.certificacion_exigida,
      trata_datos_sensibles: s.trata_datos_sensibles,
      personal_gestion_datos: s.personal_gestion_datos ? parseInt(s.personal_gestion_datos, 10) : null,
      presupuesto_asignado: s.presupuesto_asignado,
    };
    const org = await api("POST", "/organizaciones", payload);
    for (const file of s.documentos) {
      try {
        await apiUpload(`/organizaciones/${org.id}/documentos`, file);
      } catch (err) {
        toast(`No se pudo adjuntar "${file.name}": ${err.message}`, true);
      }
    }
    toast("Organización registrada correctamente.");
    navigate(`#/organizaciones/${org.id}`);
  } catch (err) {
    s.guardando = false;
    if (err instanceof ApiError && err.status === 409 && err.data && err.data.error === "posible_duplicado") {
      s.duplicados = err.data.coincidencias;
      s._confirmarDuplicado = true;
    } else {
      s.error = err.message;
    }
    await paintRegistrar();
  }
}

function bindRegistrarEvents() {
  const form = document.getElementById("form-registrar");
  const s = registrarState;

  // inputs de texto: solo mutan estado, sin re-render (para no perder foco/cursor)
  form.querySelectorAll("input[name], textarea[name]").forEach((el) => {
    el.addEventListener("input", () => {
      /* el valor se lee recién al enviar/avanzar, vía readPaso1Form() */
    });
  });

  if (s.paso === 1) {
    form.querySelectorAll("[data-seg]").forEach((seg) => {
      const name = seg.getAttribute("data-seg");
      seg.querySelectorAll("[data-seg-opt]").forEach((opt) => {
        opt.addEventListener("click", () => {
          readPaso1Form();
          const raw = opt.getAttribute("data-seg-opt");
          if (name === "entorno_tecnologico_nivel") {
            s[name] = parseInt(raw, 10);
          } else if (CAMPOS_BOOLEANOS_PONDERACION.includes(name)) {
            s[name] = raw === "si";
          } else {
            s[name] = raw;
          }
          paintRegistrar();
        });
      });
    });
  }

  if (s.paso === 2) {
    const agregarPrioridad = (texto) => {
      const limpio = texto.trim();
      if (!limpio) return;
      if (s.prioridades.some((p) => p.texto.toLowerCase() === limpio.toLowerCase())) {
        toast("Esa prioridad ya está agregada.", true);
        return;
      }
      if (s.prioridades.length >= 5) {
        toast("Ya agregaste el máximo de 5 prioridades.", true);
        return;
      }
      s.prioridades.push({ texto: limpio, orden: s.prioridades.length + 1, descripcion: null, horizonte: null });
      s.prioridades.forEach((p, i) => (p.orden = i + 1));
      paintRegistrar();
    };

    document.querySelectorAll("[data-prioridad]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const texto = chip.getAttribute("data-prioridad");
        const idx = s.prioridades.findIndex((p) => p.texto === texto);
        if (idx >= 0) {
          s.prioridades.splice(idx, 1);
          s.prioridades.forEach((p, i) => (p.orden = i + 1));
          paintRegistrar();
        } else {
          agregarPrioridad(texto);
        }
      });
    });

    const btnAgregar = document.getElementById("btn-agregar-prioridad");
    const inputPersonalizada = document.getElementById("prioridad-personalizada");
    if (btnAgregar && inputPersonalizada) {
      btnAgregar.addEventListener("click", () => agregarPrioridad(inputPersonalizada.value));
      inputPersonalizada.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          agregarPrioridad(inputPersonalizada.value);
        }
      });
    }

    document.querySelectorAll("[data-quitar-prioridad]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.prioridades.splice(parseInt(btn.getAttribute("data-quitar-prioridad"), 10), 1);
        s.prioridades.forEach((p, i) => (p.orden = i + 1));
        paintRegistrar();
      });
    });
  }

  if (s.paso === 3) {
    const inputDocs = document.getElementById("input-documentos");
    if (inputDocs) {
      inputDocs.addEventListener("change", () => {
        Array.from(inputDocs.files || []).forEach((f) => s.documentos.push(f));
        paintRegistrar();
      });
    }
    document.querySelectorAll("[data-quitar-doc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.documentos.splice(parseInt(btn.getAttribute("data-quitar-doc"), 10), 1);
        paintRegistrar();
      });
    });
  }

  const btnAtras = document.getElementById("btn-paso-atras");
  if (btnAtras) {
    btnAtras.addEventListener("click", () => {
      s.paso -= 1;
      s.error = null;
      paintRegistrar();
    });
  }

  const btnConfirmarDup = document.getElementById("btn-confirmar-duplicado");
  if (btnConfirmarDup) {
    btnConfirmarDup.addEventListener("click", () => {
      submitRegistrar();
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (s.paso === 1) {
      readPaso1Form();
      if (!s.telefono && !s.email) {
        s.error = "Se requiere al menos un dato de contacto: teléfono o correo.";
        await paintRegistrar();
        return;
      }
      s.error = null;
      s.paso = 2;
      await paintRegistrar();
      return;
    }
    if (s.paso === 2) {
      s.error = null;
      s.paso = 3;
      await paintRegistrar();
      return;
    }
    if (s.paso === 3) {
      s.error = null;
      s.paso = 4;
      await paintRegistrar();
      return;
    }
    // paso 4: revisión y alta -> envío real
    await submitRegistrar();
  });
}

// ---------------------------------------------------------------------------
// Pantalla: editar organización
// ---------------------------------------------------------------------------

async function renderEditarOrganizacion(orgId) {
  await mountScreen("organizaciones", `<div style="max-width:940px;"><div class="skeleton-row"></div></div>`);
  const org = await api("GET", `/organizaciones/${orgId}`);
  Object.assign(registrarState, {
    paso: 1,
    nombre: org.nombre || "",
    sector: org.sector || "",
    telefono: org.telefono || "",
    email: org.email || "",
    pais: org.pais || "",
    localidad: org.localidad || "",
    codigo_postal: org.codigo_postal || "",
    nivel_regulacion: org.nivel_regulacion || "medio",
    cantidad_personas: org.cantidad_personas != null ? String(org.cantidad_personas) : "",
    entorno_tecnologico_nivel: org.entorno_tecnologico_nivel || 2,
    entorno_tecnologico_descripcion: org.entorno_tecnologico_descripcion || "",
    prioridades: (org.prioridades || []).map((p) => ({ ...p })),
    documentos: [],
    cantidad_sedes: org.cantidad_sedes != null ? String(org.cantidad_sedes) : "",
    opera_en_mas_de_un_pais: !!org.opera_en_mas_de_un_pais,
    cantidad_sistemas_criticos: org.cantidad_sistemas_criticos != null ? String(org.cantidad_sistemas_criticos) : "",
    intercambios_automatizados: !!org.intercambios_automatizados,
    conviven_sistemas_heredados_y_nube: !!org.conviven_sistemas_heredados_y_nube,
    organismo_control_audita: !!org.organismo_control_audita,
    certificacion_exigida: !!org.certificacion_exigida,
    trata_datos_sensibles: !!org.trata_datos_sensibles,
    personal_gestion_datos: org.personal_gestion_datos != null ? String(org.personal_gestion_datos) : "",
    presupuesto_asignado: !!org.presupuesto_asignado,
    error: null,
    duplicados: null,
    guardando: false,
  });
  await paintEditarOrganizacion(orgId);
}

async function paintEditarOrganizacion(orgId) {
  const s = registrarState;
  const html = `
    <div style="max-width:940px;">
      <h1 style="font-size:40px; margin-bottom:8px;">Editar organización</h1>
      <p class="text-muted" style="font-size:15px; max-width:620px; margin-bottom:32px;">Los documentos adjuntos y las evaluaciones se gestionan desde el perfil de la organización.</p>
      <form id="form-registrar">
        <div style="display:flex; flex-direction:column; gap:22px;">
          ${renderRegistrarPaso1("")}
          ${renderRegistrarPaso2("")}
        </div>
        ${s.error ? `<div class="banner banner-error" style="margin-top:18px;">${esc(s.error)}</div>` : ""}
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:22px;">
          <button class="btn btn-ghost" type="button" data-nav="#/organizaciones/${orgId}">Cancelar</button>
          <button class="btn btn-primary" type="submit" ${s.guardando ? "disabled" : ""}>${s.guardando ? '<span class="spinner"></span>' : "Guardar cambios"}</button>
        </div>
      </form>
    </div>`;
  await mountScreen("organizaciones", html);
  bindEditarOrganizacionEvents(orgId);
}

function bindEditarOrganizacionEvents(orgId) {
  const form = document.getElementById("form-registrar");
  const s = registrarState;

  form.querySelectorAll("[data-seg]").forEach((seg) => {
    const name = seg.getAttribute("data-seg");
    seg.querySelectorAll("[data-seg-opt]").forEach((opt) => {
      opt.addEventListener("click", () => {
        readPaso1Form();
        const raw = opt.getAttribute("data-seg-opt");
        if (name === "entorno_tecnologico_nivel") {
          s[name] = parseInt(raw, 10);
        } else if (CAMPOS_BOOLEANOS_PONDERACION.includes(name)) {
          s[name] = raw === "si";
        } else {
          s[name] = raw;
        }
        paintEditarOrganizacion(orgId);
      });
    });
  });

  const agregarPrioridad = (texto) => {
    const limpio = texto.trim();
    if (!limpio) return;
    if (s.prioridades.some((p) => p.texto.toLowerCase() === limpio.toLowerCase())) {
      toast("Esa prioridad ya está agregada.", true);
      return;
    }
    if (s.prioridades.length >= 5) {
      toast("Ya agregaste el máximo de 5 prioridades.", true);
      return;
    }
    readPaso1Form();
    s.prioridades.push({ texto: limpio, orden: s.prioridades.length + 1, descripcion: null, horizonte: null });
    s.prioridades.forEach((p, i) => (p.orden = i + 1));
    paintEditarOrganizacion(orgId);
  };

  document.querySelectorAll("[data-prioridad]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const texto = chip.getAttribute("data-prioridad");
      const idx = s.prioridades.findIndex((p) => p.texto === texto);
      readPaso1Form();
      if (idx >= 0) {
        s.prioridades.splice(idx, 1);
        s.prioridades.forEach((p, i) => (p.orden = i + 1));
        paintEditarOrganizacion(orgId);
      } else {
        agregarPrioridad(texto);
      }
    });
  });

  const btnAgregar = document.getElementById("btn-agregar-prioridad");
  const inputPersonalizada = document.getElementById("prioridad-personalizada");
  if (btnAgregar && inputPersonalizada) {
    btnAgregar.addEventListener("click", () => agregarPrioridad(inputPersonalizada.value));
    inputPersonalizada.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        agregarPrioridad(inputPersonalizada.value);
      }
    });
  }

  document.querySelectorAll("[data-quitar-prioridad]").forEach((btn) => {
    btn.addEventListener("click", () => {
      readPaso1Form();
      s.prioridades.splice(parseInt(btn.getAttribute("data-quitar-prioridad"), 10), 1);
      s.prioridades.forEach((p, i) => (p.orden = i + 1));
      paintEditarOrganizacion(orgId);
    });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    readPaso1Form();
    if (!s.telefono && !s.email) {
      s.error = "Se requiere al menos un dato de contacto: teléfono o correo.";
      await paintEditarOrganizacion(orgId);
      return;
    }
    await submitEditarOrganizacion(orgId);
  });
}

async function submitEditarOrganizacion(orgId) {
  const s = registrarState;
  s.guardando = true;
  s.error = null;
  await paintEditarOrganizacion(orgId);
  try {
    const payload = {
      nombre: s.nombre,
      sector: s.sector,
      nivel_regulacion: s.nivel_regulacion,
      pais: s.pais,
      localidad: s.localidad,
      codigo_postal: s.codigo_postal,
      telefono: s.telefono || null,
      email: s.email || null,
      entorno_tecnologico_nivel: s.entorno_tecnologico_nivel,
      entorno_tecnologico_descripcion: s.entorno_tecnologico_descripcion || null,
      cantidad_personas: parseInt(s.cantidad_personas, 10),
      prioridades: s.prioridades,
      cantidad_sedes: s.cantidad_sedes ? parseInt(s.cantidad_sedes, 10) : null,
      opera_en_mas_de_un_pais: s.opera_en_mas_de_un_pais,
      cantidad_sistemas_criticos: s.cantidad_sistemas_criticos ? parseInt(s.cantidad_sistemas_criticos, 10) : null,
      intercambios_automatizados: s.intercambios_automatizados,
      conviven_sistemas_heredados_y_nube: s.conviven_sistemas_heredados_y_nube,
      organismo_control_audita: s.organismo_control_audita,
      certificacion_exigida: s.certificacion_exigida,
      trata_datos_sensibles: s.trata_datos_sensibles,
      personal_gestion_datos: s.personal_gestion_datos ? parseInt(s.personal_gestion_datos, 10) : null,
      presupuesto_asignado: s.presupuesto_asignado,
    };
    await api("PUT", `/organizaciones/${orgId}`, payload);
    toast("Organización actualizada correctamente.");
    navigate(`#/organizaciones/${orgId}`);
  } catch (err) {
    s.guardando = false;
    s.error = err.message;
    await paintEditarOrganizacion(orgId);
  }
}

// ---------------------------------------------------------------------------
// Pantalla: perfil de organización
// ---------------------------------------------------------------------------

function fmtTamano(bytes) {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function renderPerfil(orgId) {
  await mountScreen("organizaciones", `<div style="max-width:1080px;"><div class="skeleton-row"></div></div>`);

  const [org, evaluaciones, documentos] = await Promise.all([
    api("GET", `/organizaciones/${orgId}`),
    api("GET", `/organizaciones/${orgId}/evaluaciones`),
    api("GET", `/organizaciones/${orgId}/documentos`),
  ]);

  const activa = evaluaciones.find((e) => e.estado === "registro_informacion" || e.estado === "ponderacion_pendiente" || e.estado === "observado_reproceso");
  const aprobadas = evaluaciones.filter((e) => e.estado === "aprobado").sort((a, b) => new Date(b.actualizado_en) - new Date(a.actualizado_en));
  const ultimaAprobada = aprobadas[0];

  let recomendacionHtml = "";
  if (ultimaAprobada && ultimaAprobada.resultado) {
    const rec = ultimaAprobada.resultado.recomendacion;
    const nombrePorId = Object.fromEntries(ultimaAprobada.resultado.ranking.map((x) => [x.marco_id, x.marco_nombre]));
    const marcosCatalogo = await getMarcos();
    const versionPorId = Object.fromEntries(marcosCatalogo.map((m) => [m.id, m.version_vigente]));
    const nombres = rec.marcos_recomendados.map((id) => nombrePorId[id] || id);
    recomendacionHtml = `
      <div style="padding:24px; border-radius:32px; background:var(--color-accent-2-800); color:var(--color-neutral-100);">
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:8px;">
          <div style="font-size:11px; letter-spacing:.1em; text-transform:uppercase; opacity:.7;">Última recomendación</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
            ${rec.marcos_recomendados
              .map((id) => `<span class="tag tag-neutral" style="background:color-mix(in srgb, #fff 15%, transparent); color:#fff;">${esc(nombrePorId[id] || id)} · ${esc(versionPorId[id] || "—")}</span>`)
              .join("")}
          </div>
        </div>
        <div style="font-family:var(--font-heading); font-size:24px; line-height:1.15; margin-bottom:10px;">${esc(nombres.join(" + "))}</div>
        <p style="font-size:13px; opacity:.8; margin:0;">Aprobada el ${fmtFecha(ultimaAprobada.validado_en)}.</p>
      </div>`;
  }

  const html = `
    <div style="max-width:1080px;">
      <div style="display:flex; gap:24px; align-items:center; margin-bottom:34px;">
        <div style="width:78px; height:78px; flex:none; border-radius:50%; background:var(--color-accent-2-300); display:grid; place-items:center; font-family:var(--font-heading); font-size:24px; color:var(--color-accent-2-900);">${esc(siglas(org.nombre))}</div>
        <div style="flex:1;">
          <h1 style="font-size:38px; margin-bottom:8px;">${esc(org.nombre)}</h1>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="tag tag-accent-2">${esc(org.sector)}</span>
            <span class="tag tag-neutral">${esc(org.categoria_tamano || "—")} · ${esc(org.cantidad_personas)} personas</span>
            <span class="tag tag-neutral">${esc(org.localidad)}, ${esc(org.pais)}</span>
            <span class="tag tag-outline">Regulación ${esc(org.nivel_regulacion)}</span>
          </div>
        </div>
        <button class="btn btn-secondary" style="min-height:42px;" data-nav="#/organizaciones/${orgId}/editar">${icon("editar", 16)}Editar</button>
        <button class="btn btn-primary" style="min-height:42px;" id="btn-eval-accion">${activa ? "Continuar evaluación" : "Iniciar evaluación"}</button>
      </div>
      <div style="display:grid; grid-template-columns:1.35fr 1fr; gap:22px; align-items:start;">
        <div style="display:flex; flex-direction:column; gap:22px;">
          <div class="card elev-sm" style="padding:26px;">
            <h4 style="margin-bottom:14px;">Ficha</h4>
            <div style="display:flex; flex-direction:column; gap:12px; font-size:13px;">
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Entorno tecnológico</span><strong>${org.entorno_tecnologico_nivel} · ${esc(ENTORNO_LABELS[org.entorno_tecnologico_nivel])}</strong></div>
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Nivel de regulación</span><strong>${esc(org.nivel_regulacion)}</strong></div>
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Código postal</span><strong>${esc(org.codigo_postal || "—")}</strong></div>
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Correo</span><strong>${esc(org.email || "—")}</strong></div>
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Teléfono</span><strong>${esc(org.telefono || "—")}</strong></div>
              <div style="display:flex; justify-content:space-between; gap:16px;"><span class="text-muted">Alta</span><strong>${fmtFecha(org.creado_en)}</strong></div>
            </div>
          </div>
          <div class="card elev-sm" style="padding:26px;">
            <h4 style="margin-bottom:14px;">Evaluaciones</h4>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${
                evaluaciones.length
                  ? evaluaciones
                      .map((e) => {
                        const href = e.resultado ? `#/evaluaciones/${e.id}/resultado` : `#/evaluaciones/${e.id}`;
                        const accion = e.resultado ? "Consultar" : "Continuar";
                        return `
                <div class="row-card" style="display:flex; align-items:center; gap:18px; padding:14px 18px; border-radius:22px; background:var(--color-bg);">
                  <div style="flex:1;">
                    <div style="font-size:14px; font-weight:600;">Evaluación ${e.numero || "—"}</div>
                    <div class="text-muted" style="font-size:12px;">Creada el ${fmtFecha(e.creado_en)} · ${e.progreso_pct ?? 0}% completado</div>
                  </div>
                  <span class="tag ${estadoTagClase(e.estado_label)}">${esc(e.estado_label)}</span>
                  <button class="btn btn-ghost" data-nav="${href}">${accion}</button>
                </div>`;
                      })
                      .join("")
                  : `<p class="text-muted" style="margin:0;">Esta organización todavía no tiene evaluaciones.</p>`
              }
            </div>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:22px;">
          <div class="card elev-sm" style="padding:26px;">
            <h4 style="margin-bottom:12px;">Prioridades estratégicas declaradas</h4>
            <div style="display:flex; flex-direction:column; gap:14px;">
              ${
                org.prioridades && org.prioridades.length
                  ? org.prioridades
                      .map(
                        (p, i) => `
                <div style="display:flex; gap:14px; align-items:flex-start;">
                  <div style="width:26px; height:26px; flex:none; border-radius:50%; background:var(--color-accent-200); color:var(--color-accent-800); display:grid; place-items:center; font-family:var(--font-heading); font-size:12px;">${i + 1}</div>
                  <div style="flex:1;">
                    <div style="font-size:14px; font-weight:600;">${esc(p.texto)}</div>
                    ${p.descripcion ? `<div class="text-muted" style="font-size:12px;">${esc(p.descripcion)}</div>` : ""}
                  </div>
                  ${p.horizonte ? `<span class="tag tag-neutral">${esc(p.horizonte)}</span>` : ""}
                </div>`
                      )
                      .join("")
                  : `<p class="text-muted" style="margin:0;">No se declararon prioridades estratégicas.</p>`
              }
            </div>
          </div>
          ${recomendacionHtml}
          <div class="card elev-sm" style="padding:18px 22px;">
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
              <h5 style="margin:0;">Documentos adjuntos</h5>
              <label class="btn btn-ghost" for="input-documentos-perfil" style="cursor:pointer; margin:0; font-size:12px; padding:4px 10px;">${icon("plus", 13)}Agregar</label>
              <input type="file" id="input-documentos-perfil" multiple style="display:none;">
            </div>
            <div style="display:flex; flex-direction:column; gap:6px; margin-top:10px;">
              ${
                documentos.length
                  ? documentos
                      .map(
                        (d) => `<div style="display:flex; align-items:center; gap:8px; padding:7px 12px; border-radius:999px; background:var(--color-bg); font-size:12px;">
                <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; cursor:pointer;" data-descargar-doc="${d.id}" title="Descargar">📄 ${esc(d.nombre_original)} <span class="text-muted">(${fmtTamano(d.tamano_bytes)})</span></span>
                <button class="btn btn-icon btn-ghost" type="button" data-quitar-doc-perfil="${d.id}" style="width:22px; height:22px; font-size:11px;" title="Quitar">✕</button>
              </div>`
                      )
                      .join("")
                  : `<p class="text-muted" style="font-size:12px; margin:0;">Sin documentos cargados.</p>`
              }
            </div>
          </div>
        </div>
      </div>
    </div>`;

  await mountScreen("organizaciones", html);

  const inputDocsPerfil = document.getElementById("input-documentos-perfil");
  if (inputDocsPerfil) {
    inputDocsPerfil.addEventListener("change", async () => {
      const archivos = Array.from(inputDocsPerfil.files || []);
      for (const file of archivos) {
        try {
          await apiUpload(`/organizaciones/${orgId}/documentos`, file);
        } catch (err) {
          toast(`No se pudo adjuntar "${file.name}": ${err.message}`, true);
        }
      }
      renderPerfil(orgId);
    });
  }
  document.querySelectorAll("[data-quitar-doc-perfil]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api("DELETE", `/organizaciones/${orgId}/documentos/${btn.getAttribute("data-quitar-doc-perfil")}`);
        renderPerfil(orgId);
      } catch (err) {
        toast(err.message, true);
      }
    });
  });
  document.querySelectorAll("[data-descargar-doc]").forEach((el) => {
    el.addEventListener("click", async () => {
      try {
        const docId = el.getAttribute("data-descargar-doc");
        const resp = await fetch(`/organizaciones/${orgId}/documentos/${docId}`, { headers: authHeaders() });
        if (!resp.ok) throw new Error(`Error ${resp.status}`);
        const blob = await resp.blob();
        const nombre = (documentos.find((d) => d.id === docId) || {}).nombre_original || "documento";
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        toast("No se pudo descargar el documento.", true);
      }
    });
  });

  document.getElementById("btn-eval-accion").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (activa) {
      navigate(`#/evaluaciones/${activa.id}`);
      return;
    }
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
    try {
      const ev = await api("POST", "/evaluaciones", { organizacion_id: orgId });
      navigate(`#/evaluaciones/${ev.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data && err.data.evaluacion) {
        navigate(`#/evaluaciones/${err.data.evaluacion.id}`);
      } else {
        toast(err.message, true);
        btn.disabled = false;
        btn.innerHTML = "Iniciar evaluación";
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Pantalla: listado de evaluaciones
// ---------------------------------------------------------------------------

async function renderEvaluaciones(filtros) {
  filtros = filtros || {};
  await mountScreen("evaluaciones", `<div style="max-width:1080px;"><div class="skeleton-row"></div></div>`);

  const qp = new URLSearchParams();
  if (filtros.organizacion_id) qp.set("organizacion_id", filtros.organizacion_id);
  if (filtros.estado) qp.set("estado", filtros.estado);
  const evals = await api("GET", `/evaluaciones?${qp.toString()}`);

  const ESTADOS = [
    { value: "", label: "Todos" },
    { value: "registro_informacion", label: "Borrador" },
    { value: "ponderacion_pendiente", label: "Ponderación pendiente" },
    { value: "pendiente_validacion", label: "Pendiente de validación" },
    { value: "aprobado", label: "Aprobada" },
    { value: "observado_reproceso", label: "Observada" },
    { value: "rechazado", label: "Rechazada" },
  ];

  const html = `
    <div style="max-width:1080px;">
      <h1 style="font-size:40px; margin-bottom:8px;">Evaluaciones</h1>
      <p class="text-muted" style="font-size:15px; margin-bottom:26px;">Evaluaciones de todas las organizaciones registradas.</p>
      <form id="form-filtro-eval" style="display:flex; gap:14px; align-items:center; margin-bottom:26px; flex-wrap:wrap;">
        <div class="field" style="min-width:180px;"><label>Estado</label>
          <select class="input" name="estado" style="border-radius:999px;">
            ${ESTADOS.map((o) => `<option value="${o.value}" ${filtros.estado === o.value ? "selected" : ""}>${o.label}</option>`).join("")}
          </select>
        </div>
        <button class="btn btn-secondary" type="submit" style="align-self:flex-end;">Filtrar</button>
      </form>
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${
          evals.length
            ? evals
                .map((e) => {
                  const href = e.resultado ? `#/evaluaciones/${e.id}/resultado` : `#/evaluaciones/${e.id}`;
                  const accion = e.resultado ? "Consultar" : "Continuar";
                  return `
          <div class="row-card card elev-sm" style="flex-direction:row; align-items:center; gap:20px; padding:20px 26px;">
            <div style="flex:1; min-width:0;">
              <div style="font-family:var(--font-heading); font-size:16px;">${esc(e.organizacion_nombre || "—")} · Evaluación ${e.numero || "—"}</div>
              <div class="text-muted" style="font-size:12px;">Progreso: ${e.progreso_pct ?? 0}% · última modificación: ${fmtFecha(e.actualizado_en || e.creado_en)}</div>
            </div>
            <span class="tag ${estadoTagClase(e.estado_label)}">${esc(e.estado_label)}</span>
            <button class="btn btn-secondary" data-nav="${href}">${accion}</button>
          </div>`;
                })
                .join("")
            : `<div class="banner">No hay evaluaciones que coincidan con los filtros.</div>`
        }
      </div>
    </div>`;

  await mountScreen("evaluaciones", html);
  document.getElementById("form-filtro-eval").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    renderEvaluaciones({ estado: fd.get("estado") });
  });
}

// ---------------------------------------------------------------------------
// Pantalla: diagnóstico de capacidades (evalForm)
// ---------------------------------------------------------------------------

const evalFormState = { evId: null, niveles: null, org: null, guardando: false, guardadoOk: false };

const guardarRespuestasDebounced = debounce(async () => {
  const s = evalFormState;
  if (!s.evId || !s.niveles) return;
  s.guardando = true;
  paintEvalFormStatus();
  try {
    const respuestas = Object.entries(s.niveles)
      .filter(([, n]) => n.actual != null)
      .map(([capacidad_id, n]) => ({ capacidad_id, nivel_actual: n.actual }));
    const objetivos = Object.entries(s.niveles)
      .filter(([, n]) => n.objetivo != null)
      .map(([capacidad_id, n]) => ({ capacidad_id, nivel_objetivo: n.objetivo }));
    await api("PATCH", `/evaluaciones/${s.evId}/respuestas`, { respuestas, objetivos });
    s.guardadoOk = true;
  } catch (err) {
    toast(err.message, true);
  } finally {
    s.guardando = false;
    paintEvalFormStatus();
  }
}, 700);

function paintEvalFormStatus() {
  const el = document.getElementById("eval-guardado-tag");
  if (!el) return;
  el.className = "tag " + (evalFormState.guardando ? "tag-neutral" : "tag-accent-2");
  el.textContent = evalFormState.guardando ? "Guardando…" : evalFormState.guardadoOk ? "Guardado automático" : "Sin guardar";
}

async function renderEvalForm(evId, opciones) {
  const { forzar = false } = opciones || {};
  await mountScreen("evaluaciones", `<div style="max-width:1120px;"><div class="skeleton-row"></div></div>`);

  const [ev, capacidades] = await Promise.all([api("GET", `/evaluaciones/${evId}`), getCapacidades()]);
  const org = await api("GET", `/organizaciones/${ev.organizacion_id}`);

  if (!forzar) {
    if (ev.resultado && ev.estado !== "observado_reproceso") {
      navigate(`#/evaluaciones/${evId}/resultado`);
      return;
    }
    if (ev.estado === "ponderacion_pendiente") {
      navigate(`#/evaluaciones/${evId}/ponderacion`);
      return;
    }
  }

  const respuestasPorCap = Object.fromEntries(ev.respuestas.map((r) => [r.capacidad_id, r.nivel_actual]));
  const objetivosPorCap = Object.fromEntries(ev.objetivos.map((o) => [o.capacidad_id, o.nivel_objetivo]));
  const niveles = {};
  capacidades.forEach((c) => {
    niveles[c.id] = { actual: respuestasPorCap[c.id] ?? null, objetivo: objetivosPorCap[c.id] ?? null };
  });
  Object.assign(evalFormState, {
    evId,
    numero: ev.numero,
    niveles,
    org,
    guardando: false,
    guardadoOk: true,
    reprocesando: ev.estado === "observado_reproceso",
    editandoPonderado: ev.estado === "ponderacion_pendiente",
  });

  await paintEvalForm(capacidades);
}

function capacidadCardHtml(c, idx, n) {
  const brecha = n.actual != null && n.objetivo != null ? n.objetivo - n.actual : null;
  const brechaClase = brecha === null ? "tag-neutral" : brecha >= 3 ? "tag-accent" : brecha >= 2 ? "tag-accent-2" : "tag-neutral";
  const seg = (campo, valor) => `
    <div class="seg seg-mini" data-seg-nivel="${c.id}:${campo}">
      ${[1, 2, 3, 4, 5]
        .map((v) => `<label class="seg-opt${valor === v ? " is-checked" : ""}" data-seg-opt="${v}"><span>${v}</span></label>`)
        .join("")}
    </div>`;
  return `
    <div class="card elev-sm" style="padding:24px 26px; gap:18px;">
      <div style="display:flex; align-items:flex-start; gap:14px;">
        <div style="width:30px; height:30px; flex:none; border-radius:50%; background:var(--color-accent-200); color:var(--color-accent-800); display:grid; place-items:center; font-family:var(--font-heading); font-size:13px;">${idx + 1}</div>
        <div style="flex:1;">
          <div style="font-family:var(--font-heading); font-size:17px; line-height:1.2;">${esc(c.nombre)}</div>
          <div class="text-muted" style="font-size:12px; text-transform:uppercase; letter-spacing:.08em;">${esc(c.dominio)}</div>
        </div>
        <span class="tag ${brechaClase}">${brecha === null ? "Sin completar" : "Brecha " + brecha}</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px;">
        <div class="field">
          <label>Nivel actual (EA)</label>
          ${seg("actual", n.actual)}
          ${
            n.actual
              ? `<div class="banner" style="margin-top:8px; display:flex; align-items:center; gap:10px; font-size:12px; padding:10px 14px;">
                  <span style="flex:none; width:20px; height:20px; border-radius:50%; background:var(--color-accent); color:#fff; display:grid; place-items:center; font-family:var(--font-heading); font-size:11px;">${n.actual}</span>
                  <span>${esc(NIVEL_MADUREZ_DESC[n.actual])}</span>
                </div>`
              : `<p class="text-muted" style="font-size:12px; margin:8px 0 0;">Sin definir todavía.</p>`
          }
        </div>
        <div class="field">
          <label>Nivel objetivo (EO)</label>
          ${seg("objetivo", n.objetivo)}
          ${
            n.objetivo
              ? `<div class="banner" style="margin-top:8px; display:flex; align-items:center; gap:10px; font-size:12px; padding:10px 14px; background:var(--color-accent-2-100); color:var(--color-accent-2-800);">
                  <span style="flex:none; width:20px; height:20px; border-radius:50%; background:var(--color-accent-2); color:#fff; display:grid; place-items:center; font-family:var(--font-heading); font-size:11px;">${n.objetivo}</span>
                  <span>${esc(NIVEL_MADUREZ_DESC[n.objetivo])}</span>
                </div>`
              : `<p class="text-muted" style="font-size:12px; margin:8px 0 0;">Sin definir todavía.</p>`
          }
        </div>
      </div>
    </div>`;
}

async function paintEvalForm(capacidades) {
  const s = evalFormState;
  const totalCaps = capacidades.length;
  const completas = Object.values(s.niveles).filter((n) => n.actual != null && n.objetivo != null).length;
  const progreso = totalCaps ? Math.round((100 * completas) / totalCaps) : 0;

  const html = `
    <div style="max-width:1120px;">
      <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:24px; margin-bottom:8px;">
        <div>
          <h1 style="font-size:38px; margin-bottom:6px;">Diagnóstico de capacidades</h1>
          <p class="text-muted" style="font-size:15px; margin:0;">${esc(s.org.nombre)} · evaluación ${s.numero || "—"}</p>
        </div>
        <div style="display:flex; align-items:center; gap:14px;">
          <span class="tag tag-accent-2" id="eval-guardado-tag">Guardado automático</span>
          <button class="btn btn-primary" style="min-height:42px;" id="btn-finalizar" ${progreso < 100 ? "disabled" : ""}>Calcular ponderación</button>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:16px; margin:26px 0 30px;">
        <div style="flex:1; height:10px; border-radius:999px; background:var(--color-surface); overflow:hidden;">
          <div style="height:100%; width:${progreso}%; background:var(--color-accent);"></div>
        </div>
        <span style="font-size:13px; font-family:var(--font-heading);">${progreso}% completado</span>
      </div>
      <div id="eval-banner">${
        s.reprocesando
          ? `<div class="banner" style="margin-bottom:20px;">Resultado observado: ajustá lo que haga falta en el diagnóstico y volvé a calcular la ponderación para generar un resultado nuevo.</div>`
          : s.editandoPonderado
            ? `<div class="banner" style="margin-bottom:20px;">Ya habías calculado la ponderación: si cambiás algo acá, volvé a tocar "Calcular ponderación" para actualizarla antes de generar la evaluación final.</div>`
            : ""
      }</div>
      <div style="display:grid; grid-template-columns:1fr 300px; gap:26px; align-items:start;">
        <div style="display:flex; flex-direction:column; gap:14px;" id="capacidades-list">
          ${capacidades.map((c, i) => capacidadCardHtml(c, i, s.niveles[c.id])).join("")}
        </div>
        <div style="position:sticky; top:24px; display:flex; flex-direction:column; gap:18px;">
          <div class="card elev-sm" style="padding:22px;">
            <h5 style="margin-bottom:12px;">Escala de madurez</h5>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${[1, 2, 3, 4, 5]
                .map(
                  (n) => `<div style="display:flex; gap:10px; align-items:flex-start;">
                <span class="tag tag-accent" style="flex:none;">${n}</span>
                <div style="font-size:12px; line-height:1.4;"><strong>${NIVEL_MADUREZ_LABELS[n]}</strong><div class="text-muted">${esc(NIVEL_MADUREZ_DESC[n])}</div></div>
              </div>`
                )
                .join("")}
            </div>
          </div>
          <div style="padding:20px 22px; border-radius:28px; background:var(--color-accent-100); font-size:13px; color:var(--color-accent-900);">
            El nivel actual y el objetivo son establecidos por el consultor a partir del relevamiento y de la evidencia disponible; las descripciones operan como criterios orientativos.
          </div>
        </div>
      </div>
    </div>`;

  await mountScreen("evaluaciones", html);
  bindEvalFormEvents(capacidades);
}

function bindEvalFormEvents(capacidades) {
  const s = evalFormState;
  document.querySelectorAll("[data-seg-nivel]").forEach((seg) => {
    const [capId, campo] = seg.getAttribute("data-seg-nivel").split(":");
    seg.querySelectorAll("[data-seg-opt]").forEach((opt) => {
      opt.addEventListener("click", () => {
        const valor = parseInt(opt.getAttribute("data-seg-opt"), 10);
        const n = s.niveles[capId];
        n[campo] = valor;
        if (campo === "actual" && n.objetivo != null && n.objetivo < valor) n.objetivo = valor;
        if (campo === "objetivo" && n.actual != null && n.actual > valor) n.actual = valor;
        s.guardadoOk = false;
        paintEvalForm(capacidades);
        guardarRespuestasDebounced();
      });
    });
  });

  document.getElementById("btn-finalizar").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
    try {
      await api("POST", `/evaluaciones/${s.evId}/calcular-pesos`);
      navigate(`#/evaluaciones/${s.evId}/ponderacion`);
    } catch (err) {
      await paintEvalForm(capacidades);
      const banner = document.getElementById("eval-banner");
      banner.innerHTML = `<div class="banner banner-error" style="margin-bottom:20px;">${esc(err.message)}</div>`;
    }
  });
}

// ---------------------------------------------------------------------------
// Pantalla: resultado consolidado
// ---------------------------------------------------------------------------

const FACTOR_LABELS = { funcional: "Funcional", organizacional: "Organizacional", tecnica: "Técnica", normativa: "Normativa", viabilidad: "Viabilidad" };

// Redondea los pesos a enteros de presentación (%) garantizando que la suma
// dé siempre 100 (método del resto mayor), en vez de redondear cada uno por
// separado (que puede dar 99 o 101 aunque la suma de los pesos sea 1).
function pesosAPorcentajesEnteros(pesos) {
  const piso = {};
  let sumaPiso = 0;
  Object.entries(pesos).forEach(([factor, peso]) => {
    piso[factor] = Math.floor(peso * 100);
    sumaPiso += piso[factor];
  });
  const faltan = 100 - sumaPiso;
  const porResto = Object.keys(pesos).sort((a, b) => (pesos[b] * 100 - piso[b]) - (pesos[a] * 100 - piso[a]));
  for (let i = 0; i < faltan; i++) piso[porResto[i]] += 1;
  return piso;
}

const ajustePesoState = { factor: null, nivel: null, justificacion: "", guardando: false, error: null };

function renderPonderacionPanel(ev, pesos, detalle, labelGuardar) {
  labelGuardar = labelGuardar || "Guardar ajuste y reprocesar";
  if (!pesos) return "";
  const puedeAjustar = ["ponderacion_pendiente", "pendiente_validacion", "observado_reproceso"].includes(ev.estado);
  const s = ajustePesoState;
  return `<div>
    <h4 style="margin-bottom:4px;">Ponderación de factores de adecuación</h4>
    <p class="text-muted" style="font-size:13px; margin:0 0 14px;">Calculada con un procedimiento de tres pasos (nivel neutro, ajuste por regla, normalización). El consultor puede ajustar el nivel de un factor — nunca el peso de manera directa — cuando disponga de información que las reglas no contemplan, dejando constancia de la justificación.</p>
    ${ev.resultado && ev.resultado.explicacion_pesos ? `<p style="font-size:12.5px; background:var(--color-bg); border-radius:14px; padding:12px 16px; margin:0 0 14px;">${esc(ev.resultado.explicacion_pesos)}</p>` : ""}
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:14px;">
      ${(() => {
        const pct = pesosAPorcentajesEnteros(pesos);
        return Object.entries(pesos)
        .map(([factor, peso]) => {
          const d = (detalle && detalle[factor]) || {};
          const enEdicion = s.factor === factor;
          return `<div style="${enEdicion ? "grid-column:1 / -1; " : ""}border-radius:18px; background:var(--color-bg); padding:14px 16px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <span style="font-size:13px; font-family:var(--font-heading); font-weight:600;">${esc(FACTOR_LABELS[factor] || factor)}</span>
              <span class="tag ${d.ajustado ? "tag-accent-2" : "tag-neutral"}" style="min-width:58px; justify-content:center; flex:none;">Nivel ${d.nivel_final != null ? d.nivel_final : "—"}</span>
            </div>
            ${puedeAjustar ? `<div style="margin-top:6px;"><button class="btn btn-ghost" type="button" data-ajustar-factor="${esc(factor)}" style="font-size:12px; padding-inline:0;">${enEdicion ? "Cancelar" : "Ajustar nivel"}</button></div>` : ""}
            <div style="display:flex; align-items:center; gap:10px; margin-top:8px;">
              <div style="flex:1; height:8px; border-radius:999px; background:var(--color-neutral-200); overflow:hidden;"><div style="height:100%; width:${peso * 100}%; background:var(--color-accent);"></div></div>
              <span style="width:40px; text-align:right; flex:none; font-size:12px; font-family:var(--font-heading);">${pct[factor]}%</span>
            </div>
            <p class="text-muted" style="font-size:11.5px; margin:8px 0 0;">${esc(d.dato || "")}: ${esc(d.regla || "")}${d.parcial ? " (sustento parcial: dato no relevado)" : ""}</p>
            ${d.ajustado ? `<p style="font-size:11.5px; margin:6px 0 0; color:var(--color-accent-700);">Ajustado por el consultor desde el nivel de regla (${d.nivel_regla}). Justificación: ${esc(d.justificacion_consultor || "")}</p>` : ""}
            ${
              enEdicion
                ? `<div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--color-divider); display:flex; flex-direction:column; gap:10px;">
                    <div class="field">
                      <label>Nuevo nivel</label>
                      ${segControl("ajuste-nivel", [1, 2, 3].map((n) => ({ value: n, label: `${n}` })), s.nivel != null ? s.nivel : d.nivel_final)}
                    </div>
                    <div class="field"><label>Justificación (obligatoria)</label><textarea class="input" id="ajuste-justificacion" placeholder="Información del relevamiento no contemplada por las reglas vigentes.">${esc(s.justificacion)}</textarea></div>
                    ${s.error ? `<div class="banner banner-error" style="font-size:12px;">${esc(s.error)}</div>` : ""}
                    <div><button class="btn btn-primary" type="button" id="btn-guardar-ajuste" ${s.guardando ? "disabled" : ""}>${s.guardando ? '<span class="spinner"></span>' : esc(labelGuardar)}</button></div>
                  </div>`
                : ""
            }
          </div>`;
        })
        .join("");
      })()}
    </div>
  </div>`;
}

function bindPonderacionPanelEvents(evId, detalle, opciones) {
  const { endpoint = "/ajustar-pesos", esperarIA = true, alRenderizar, alGuardar } = opciones || {};
  const repintar = alRenderizar || (() => renderResultado(evId));
  const s = ajustePesoState;
  document.querySelectorAll("[data-ajustar-factor]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const factor = btn.getAttribute("data-ajustar-factor");
      if (s.factor === factor) {
        s.factor = null;
      } else {
        s.factor = factor;
        s.nivel = detalle[factor] ? detalle[factor].nivel_final : 2;
        s.justificacion = "";
        s.error = null;
      }
      repintar();
    });
  });
  const segNivel = document.querySelector('[data-seg="ajuste-nivel"]');
  if (segNivel) {
    segNivel.querySelectorAll("[data-seg-opt]").forEach((opt) => {
      opt.addEventListener("click", () => {
        s.nivel = parseInt(opt.getAttribute("data-seg-opt"), 10);
        const ta = document.getElementById("ajuste-justificacion");
        if (ta) s.justificacion = ta.value;
        repintar();
      });
    });
  }
  const btnGuardar = document.getElementById("btn-guardar-ajuste");
  if (btnGuardar) {
    btnGuardar.addEventListener("click", async () => {
      const ta = document.getElementById("ajuste-justificacion");
      s.justificacion = ta ? ta.value : s.justificacion;
      if (!s.justificacion || !s.justificacion.trim()) {
        s.error = "La justificación es obligatoria: contá qué información del relevamiento no contemplan las reglas.";
        repintar();
        return;
      }
      s.guardando = true;
      s.error = null;
      repintar();
      try {
        const resp = await api("POST", `/evaluaciones/${evId}${endpoint}`, {
          ajustes: { [s.factor]: { nivel: s.nivel, justificacion: s.justificacion } },
        });
        if (esperarIA) await esperarProcesamientoIA(evId, resp.total_pasos_ia);
        ajustePesoState.factor = null;
        ajustePesoState.nivel = null;
        ajustePesoState.justificacion = "";
        ajustePesoState.guardando = false;
        toast(esperarIA ? "Ajuste registrado: se recalcularon los pesos y el resultado." : "Ajuste registrado: se recalculó la ponderación.");
        if (alGuardar) await alGuardar();
        else repintar();
      } catch (err) {
        s.guardando = false;
        s.error = err.message;
        repintar();
      }
    });
  }
}

async function renderPonderacionPendiente(evId) {
  await mountScreen("evaluaciones", `<div style="max-width:860px;"><div class="skeleton-row"></div></div>`);
  const ev = await api("GET", `/evaluaciones/${evId}`);
  const org = await api("GET", `/organizaciones/${ev.organizacion_id}`);

  if (ev.resultado) {
    navigate(`#/evaluaciones/${evId}/resultado`);
    return;
  }
  if (ev.estado !== "ponderacion_pendiente") {
    navigate(`#/evaluaciones/${evId}`);
    return;
  }

  const html = `
    <div style="max-width:860px;">
      <div style="display:flex; align-items:center; gap:12px; margin-bottom:8px;">
        <h1 style="font-size:36px; margin:0;">Ponderación de factores</h1>
        <span class="tag ${estadoTagClase(ev.estado_label)}">${esc(ev.estado_label)}</span>
      </div>
      <p class="text-muted" style="font-size:15px; margin-bottom:28px;">${esc(org.nombre)} · evaluación ${ev.numero || "—"}. Revisá o ajustá el nivel de cada factor antes de generar la evaluación final — esta sí usa el componente de IA y puede tardar varios minutos.</p>
      <div class="card elev-sm" style="padding:28px;">
        ${renderPonderacionPanel(ev, ev.pesos_pendientes, ev.detalle_pesos_pendiente, "Guardar ajuste")}
      </div>
      <div id="ponderacion-banner" style="margin-top:20px;"></div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:24px;">
        <button class="btn btn-ghost" type="button" data-nav="#/evaluaciones/${evId}/editar">← Volver al diagnóstico</button>
        <button class="btn btn-primary" type="button" id="btn-generar-final" style="min-height:42px;">Generar evaluación final</button>
      </div>
    </div>`;
  await mountScreen("evaluaciones", html);

  bindPonderacionPanelEvents(evId, ev.detalle_pesos_pendiente, {
    endpoint: "/ajustar-pesos-pendiente",
    esperarIA: false,
    alRenderizar: () => renderPonderacionPendiente(evId),
    alGuardar: () => renderPonderacionPendiente(evId),
  });

  document.getElementById("btn-generar-final").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
    try {
      const resp = await api("POST", `/evaluaciones/${evId}/finalizar`);
      await esperarProcesamientoIA(evId, resp.total_pasos_ia);
      navigate(`#/evaluaciones/${evId}/resultado`);
    } catch (err) {
      await renderPonderacionPendiente(evId);
      const banner = document.getElementById("ponderacion-banner");
      if (banner) banner.innerHTML = `<div class="banner banner-error">${esc(err.message)}</div>`;
    }
  });
}

async function renderResultado(evId) {
  await mountScreen("evaluaciones", `<div style="max-width:1120px;"><div class="skeleton-row"></div></div>`);
  const ev = await api("GET", `/evaluaciones/${evId}`);
  const org = await api("GET", `/organizaciones/${ev.organizacion_id}`);

  if (ev.estado === "observado_reproceso") {
    navigate(`#/evaluaciones/${evId}`);
    return;
  }
  if (!ev.resultado) {
    navigate(ev.estado === "ponderacion_pendiente" ? `#/evaluaciones/${evId}/ponderacion` : `#/evaluaciones/${evId}`);
    return;
  }
  const r = ev.resultado;
  const rec = r.recomendacion;
  const capacidades = await getCapacidades();
  const nombrePorCap = Object.fromEntries(capacidades.map((c) => [c.id, c.nombre]));

  const brechasOrdenadas = r.brechas.slice().sort((a, b) => b.valor - a.valor);
  const nombrePorMarcoId = Object.fromEntries(r.ranking.map((x) => [x.marco_id, x.marco_nombre]));
  const nombresRecomendados = rec.marcos_recomendados.map((id) => nombrePorMarcoId[id] || id);
  const rankingPrincipal = r.ranking.find((x) => rec.marcos_recomendados.includes(x.marco_id)) || r.ranking[0];

  const validado = ["aprobado", "rechazado"].includes(ev.estado) || ev.estado === "observado_reproceso" && ev.validado_en;
  const puedeValidar = ev.estado === "pendiente_validacion";

  const html = `
    <div style="max-width:1120px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:18px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <h1 style="font-size:38px; margin:0;">Resultado consolidado</h1>
          <span class="tag ${estadoTagClase(ev.estado_label)}">${esc(ev.estado_label)}</span>
        </div>
        ${ev.estado === "aprobado" ? `<button class="btn btn-secondary" type="button" id="btn-descargar-pdf">${icon("descargar", 16)}Descargar PDF</button>` : ""}
      </div>
      <p class="text-muted" style="font-size:15px; margin-bottom:34px;">${esc(org.nombre)} · evaluación ${ev.numero || "—"} · procesada el ${fmtFecha(ev.procesado_en)}</p>

      <div style="padding:40px; border-radius:40px; background:var(--color-accent-2-800); color:var(--color-neutral-100); margin-bottom:26px; position:relative; overflow:hidden;">
        <div style="position:relative; display:grid; grid-template-columns:1.5fr 1fr; gap:40px; align-items:center;">
          <div>
            <div style="font-size:11px; letter-spacing:.12em; text-transform:uppercase; opacity:.7; margin-bottom:12px;">Recomendación ${rec.tipo === "combinada" ? "combinada" : "individual"}</div>
            <h2 style="font-size:42px; color:var(--color-neutral-100); line-height:1.05; margin-bottom:18px;">${esc(nombresRecomendados.join(" + "))}</h2>
            <p style="font-size:15px; opacity:.85; max-width:560px; margin:0;">${esc(rec.justificacion)}</p>
          </div>
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div style="padding:20px 24px; border-radius:26px; background:color-mix(in srgb, #fff 12%, transparent);">
              <div style="font-size:11px; letter-spacing:.1em; text-transform:uppercase; opacity:.7;">Nivel de adecuación</div>
              <div style="font-family:var(--font-heading); font-size:36px; line-height:1.1;">${rankingPrincipal ? rankingPrincipal.nivel_adecuacion.toFixed(4) : "—"}</div>
              <div style="font-size:12px; opacity:.75;">${esc((rankingPrincipal && rankingPrincipal.marco_nombre) || "")}</div>
            </div>
            <div style="padding:20px 24px; border-radius:26px; background:color-mix(in srgb, #fff 12%, transparent);">
              <div style="font-size:11px; letter-spacing:.1em; text-transform:uppercase; opacity:.7;">Capacidades con brecha</div>
              <div style="font-family:var(--font-heading); font-size:36px; line-height:1.1;">${r.brechas.filter((b) => b.valor > 0).length} / ${r.brechas.length}</div>
              <div style="font-size:12px; opacity:.75;">Brecha promedio: ${(r.brechas.reduce((s, b) => s + b.valor, 0) / r.brechas.length).toFixed(1)} niveles</div>
            </div>
          </div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:22px; align-items:start; margin-bottom:26px;">
        <div class="card elev-sm" style="padding:28px;">
          <h4 style="margin-bottom:4px;">Brechas por capacidad</h4>
          <p class="text-muted" style="font-size:13px; margin-bottom:20px;">Bj = EOj − EAj. La barra clara indica el estado objetivo; la sólida, el estado actual.</p>
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${brechasOrdenadas
              .map((b) => {
                const clase = b.valor >= 3 ? "tag-accent" : b.valor >= 2 ? "tag-accent-2" : "tag-neutral";
                const pctActual = (b.estado_actual / 5) * 100;
                const pctObjetivo = (b.estado_objetivo / 5) * 100;
                return `
              <div style="display:grid; grid-template-columns:210px 1fr 34px; gap:14px; align-items:center;">
                <div style="font-size:13px; line-height:1.25;">${esc(nombrePorCap[b.capacidad_id] || b.capacidad_id)}</div>
                <div style="position:relative; height:14px; border-radius:999px; background:var(--color-neutral-200);">
                  <div style="position:absolute; inset:0; width:${pctObjetivo}%; border-radius:999px; background:var(--color-accent-2-300);"></div>
                  <div style="position:absolute; inset:0; width:${pctActual}%; border-radius:999px; background:var(--color-accent-600);"></div>
                </div>
                <span class="tag ${clase}" style="justify-content:center;">${b.valor}</span>
              </div>`;
              })
              .join("")}
          </div>
        </div>
        <div class="card elev-sm" style="padding:28px;">
          <h4 style="margin-bottom:4px;">Ranking de alternativas</h4>
          <p class="text-muted" style="font-size:13px; margin-bottom:16px;">Nivel de adecuación NAm sobre los cinco factores ponderados.</p>
          <table class="table">
            <thead><tr><th>Marco</th><th style="text-align:right;">NAm</th></tr></thead>
            <tbody>
              ${r.ranking
                .map((row, i) => `
                <tr>
                  <td><div style="display:flex; align-items:center; gap:10px;"><span class="tag ${i === 0 ? "tag-accent" : "tag-neutral"}" style="min-width:26px; justify-content:center;">${i + 1}</span><span>${esc(row.marco_nombre)}</span></div></td>
                  <td style="text-align:right; font-family:var(--font-heading);">${row.nivel_adecuacion.toFixed(4)}</td>
                </tr>`)
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card elev-sm" style="padding:28px; margin-bottom:26px;">
        ${renderPonderacionPanel(ev, r.ranking[0] && r.ranking[0].pesos, r.detalle_pesos)}
      </div>

      <div class="card elev-sm" style="padding:28px; margin-bottom:26px;">
        <h4 style="margin-bottom:4px;">Roadmap propuesto</h4>
        <p class="text-muted" style="font-size:13px; margin-bottom:22px;">Secuencia de adopción derivada de la prioridad de las brechas y de la cobertura de los marcos recomendados.</p>
        ${(() => {
          const FASE_META = {
            1: { titulo: "Cimientos de gobierno", plazo: "Corto plazo" },
            2: { titulo: "Calidad y seguridad", plazo: "Mediano plazo" },
            3: { titulo: "Consolidación y mejora", plazo: "Largo plazo" },
          };
          const fases = {};
          r.roadmap.acciones.forEach((a) => {
            (fases[a.fase] = fases[a.fase] || []).push(a);
          });
          const numFases = Object.keys(fases).sort((a, b) => a - b);
          return `<div style="display:grid; grid-template-columns:repeat(${Math.max(numFases.length, 1)}, 1fr); gap:20px; align-items:start;">
            ${numFases
              .map((fase) => {
                const meta = FASE_META[fase] || { titulo: `Fase ${fase}`, plazo: "" };
                const acciones = fases[fase].slice().sort((a, b) => b.brecha - a.brecha);
                return `
              <div style="padding:24px; border-radius:30px; background:var(--color-bg);">
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px;">
                  <div style="width:30px; height:30px; border-radius:50%; background:var(--color-accent); color:#fff; display:grid; place-items:center; font-family:var(--font-heading); font-size:13px;">${fase}</div>
                  <div>
                    <div style="font-family:var(--font-heading); font-size:16px; line-height:1.1;">${esc(meta.titulo)}</div>
                    <div class="text-muted" style="font-size:12px;">${esc(meta.plazo)}</div>
                  </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:12px;">
                  ${acciones
                    .map(
                      (a) => `
                    <div style="display:flex; gap:10px; align-items:flex-start; font-size:13px; line-height:1.4;">
                      <span style="width:6px; height:6px; margin-top:7px; flex:none; border-radius:50%; background:var(--color-accent-2-600);"></span>
                      <div>
                        <div style="display:flex; align-items:center; gap:8px;">
                          <strong>${esc(a.titulo)}</strong>
                          <span class="tag tag-accent-2" style="flex:none;">${esc(a.marco_referencia)}</span>
                        </div>
                        ${a.descripcion ? `<p class="text-muted" style="font-size:12.5px; margin:4px 0 0;">${esc(a.descripcion)}</p>` : ""}
                      </div>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>`;
              })
              .join("")}
          </div>`;
        })()}
      </div>

      <div class="card elev-sm" style="padding:28px;">
        <h4 style="margin-bottom:4px;">Validación del consultor</h4>
        <p class="text-muted" style="font-size:13px; margin-bottom:18px;">Único punto de intervención humana del proceso. La decisión queda registrada junto con el resultado.</p>
        ${
          puedeValidar
            ? `
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:14px; margin-bottom:20px;" id="validacion-botones">
            <button class="btn-decision btn-decision-aprobar" type="button" data-decision="aprobar">
              <span class="btn-decision-icono">${icon("check", 18)}</span>
              <span class="btn-decision-titulo">Aprobar resultado</span>
              <span class="btn-decision-desc">Queda cerrada con este resultado como definitivo.</span>
            </button>
            <button class="btn-decision btn-decision-observar" type="button" data-decision="observar">
              <span class="btn-decision-icono">${icon("reprocesar", 18)}</span>
              <span class="btn-decision-titulo">Observar y reprocesar</span>
              <span class="btn-decision-desc">Permite ajustar un factor y generar el resultado de nuevo.</span>
            </button>
            <button class="btn-decision btn-decision-rechazar" type="button" data-decision="rechazar">
              <span class="btn-decision-icono">${icon("cerrar", 18)}</span>
              <span class="btn-decision-titulo">Rechazar</span>
              <span class="btn-decision-desc">Descarta este resultado sin aprobarlo.</span>
            </button>
          </div>
          <div class="field">
            <label>Observaciones (opcional)</label>
            <textarea class="input" id="obs-validacion" placeholder="Fundamentación de la decisión, ajustes solicitados o salvedades metodológicas."></textarea>
          </div>`
            : `<div class="banner">Esta evaluación ya fue ${esc((ev.estado_label || "").toLowerCase())}${ev.observaciones_validacion ? ": " + esc(ev.observaciones_validacion) : "."}</div>`
        }
      </div>
    </div>`;

  await mountScreen("evaluaciones", html);
  bindPonderacionPanelEvents(evId, r.detalle_pesos);

  const btnPdf = document.getElementById("btn-descargar-pdf");
  if (btnPdf) {
    btnPdf.addEventListener("click", () => descargarPdfEvaluacion(evId, org.nombre, btnPdf));
  }

  const botones = document.getElementById("validacion-botones");
  if (botones) {
    botones.querySelectorAll("[data-decision]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const decision = btn.getAttribute("data-decision");
        const obs = document.getElementById("obs-validacion").value;
        botones.querySelectorAll("button").forEach((b) => (b.disabled = true));
        try {
          await api("POST", `/evaluaciones/${evId}/validar`, { decision, observaciones: obs || null });
          if (decision === "observar") {
            toast("Observado: volvés al diagnóstico para ajustar lo que haga falta.");
            navigate(`#/evaluaciones/${evId}`);
          } else {
            toast("Validación registrada.");
            renderResultado(evId);
          }
        } catch (err) {
          toast(err.message, true);
          botones.querySelectorAll("button").forEach((b) => (b.disabled = false));
        }
      });
    });
  }
}

// ---------------------------------------------------------------------------
// Pantalla: marcos
// ---------------------------------------------------------------------------

async function renderMarcos() {
  await mountScreen("marcos", `<div style="max-width:1080px;"><div class="skeleton-row"></div></div>`);
  const marcos = await getMarcos();
  const html = `
    <div style="max-width:1080px;">
      <h1 style="font-size:40px; margin-bottom:8px;">Marcos</h1>
      <p class="text-muted" style="font-size:15px; max-width:640px; margin-bottom:32px;">Base de conocimiento de los marcos de gestión y gobernanza de datos. La comparación y el ranking se generan dentro de una evaluación.</p>
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:20px;">
        ${marcos
          .map(
            (m) => `
          <div class="card row-card elev-sm" style="padding:26px; gap:12px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px;">
              <div>
                <div class="card-kicker">${esc(m.tipo)}</div>
                <div class="card-title" style="font-size:22px;">${esc(m.nombre)}</div>
              </div>
              <span class="tag tag-neutral">${esc(m.version_vigente)}</span>
            </div>
            <p class="card-body" style="font-size:13.5px;">${esc(m.descripcion_breve)}</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
              <span class="tag tag-outline">Complejidad ${esc(m.complejidad_adopcion)}</span>
              <span class="tag tag-accent-2">${m.aplicable_pyme ? "Aplicable a PyME" : "No orientado a PyME"}</span>
              <span class="tag tag-accent">${m.permite_certificacion ? "Certificable" : "Sin certificación"}</span>
            </div>
          </div>`
          )
          .join("")}
      </div>
    </div>`;
  await mountScreen("marcos", html);
}

// ---------------------------------------------------------------------------
// Pantalla: ajustes
// ---------------------------------------------------------------------------

async function renderAjustes() {
  const usuario = getUsuario() || {};
  const items = [
    {
      titulo: "Usuarios y roles",
      desc: "Alta de consultores y administradores, activación y desactivación de cuentas.",
      disponible: esAdmin(),
      href: "#/ajustes/usuarios",
      soloAdmin: true,
    },
    {
      titulo: "Base de conocimiento de marcos",
      desc: "Incorporar nuevas versiones de los marcos y corregir versiones existentes, con historial de cambios.",
      disponible: esAdmin(),
      href: "#/ajustes/marcos",
      soloAdmin: true,
    },
    {
      titulo: "Umbrales de configuración",
      desc: "Parámetros de las reglas de ponderación identificados como convenciones ajustables, versionados.",
      disponible: esAdmin(),
      href: "#/ajustes/umbrales",
      soloAdmin: true,
    },
    {
      titulo: "Componente de redacción asistida",
      desc: "Proveedor del modelo empleado en las justificaciones.",
      disponible: esAdmin(),
      href: "#/ajustes/ia",
      soloAdmin: true,
    },
  ];
  const html = `
    <div style="max-width:820px;">
      <h1 style="font-size:40px; margin-bottom:8px;">Ajustes</h1>
      <p class="text-muted" style="font-size:15px; margin-bottom:32px;">Configuración de la herramienta y administración de la base de conocimiento.</p>
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${items
          .map(
            (s) => `
          <div class="card row-card elev-sm" style="flex-direction:row; align-items:center; gap:20px; padding:22px 26px;${s.disponible ? " cursor:pointer;" : ""}"${s.disponible ? ` data-nav="${s.href}"` : ""}>
            <div style="flex:1;">
              <div style="font-family:var(--font-heading); font-size:17px;">${esc(s.titulo)}</div>
              <div class="text-muted" style="font-size:13px;">${esc(s.desc)}${s.soloAdmin && !s.disponible ? " (requiere rol de administrador)" : ""}</div>
            </div>
            ${s.disponible ? `<span class="tag tag-accent-2">Abrir →</span>` : `<span class="tag tag-neutral">${s.soloAdmin ? "Solo administradores" : "Próximo incremento"}</span>`}
          </div>`
          )
          .join("")}
      </div>
      <div style="margin-top:30px; padding:22px 26px; border-radius:30px; background:var(--color-accent-100); font-size:13px; color:var(--color-accent-900);">
        Los cálculos de brechas, cobertura, factores de adecuación y nivel de adecuación se resuelven mediante reglas explícitas y reproducibles. El componente de inteligencia artificial se limita a redactar justificaciones en lenguaje natural y no determina ningún valor numérico.
      </div>
      <p class="text-muted" style="font-size:12px; margin-top:18px;">Sesión de: ${esc(usuario.nombre || "—")} (${esc(usuario.rol || "—")})</p>
    </div>`;
  await mountScreen("ajustes", html);
}

// ---------------------------------------------------------------------------
// Pantalla: usuarios y roles (solo administradores)
// ---------------------------------------------------------------------------

const nuevoUsuarioState = { mostrando: false, nombre: "", email: "", password: "", rol: "CONSULTANT", error: null, guardando: false };

const umbralesState = {
  editando: null, valor: "", nota: "", guardando: false, error: null,
  historialAbierto: null, historial: null, historialCargando: false,
};

async function renderUmbrales() {
  if (!esAdmin()) {
    await mountScreen(
      "ajustes",
      `<div style="max-width:640px;"><div class="banner banner-error">Esta sección requiere rol de administrador.</div>
      <button class="btn btn-ghost" style="margin-top:14px;" data-nav="#/ajustes">← Volver a Ajustes</button></div>`
    );
    return;
  }
  await mountScreen("ajustes", `<div style="max-width:820px;"><div class="skeleton-row"></div></div>`);
  const umbrales = await api("GET", "/sistema/umbrales");
  await pintarUmbrales(umbrales);
}

async function pintarUmbrales(umbrales) {
  const s = umbralesState;
  const html = `
    <div style="max-width:820px;">
      <button class="btn btn-ghost" style="margin-bottom:14px;" data-nav="#/ajustes">← Volver a Ajustes</button>
      <h1 style="font-size:40px; margin-bottom:8px;">Umbrales de configuración</h1>
      <p class="text-muted" style="font-size:15px; margin-bottom:28px;">Umbrales de las reglas de ponderación definidos como convenciones ajustables — a diferencia de los que se apoyan en una referencia externa fija (p. ej. la clasificación de PyME de la Comisión Europea) o en una escala estructural del modelo, que permanecen fijos. Cada cambio queda versionado: no se sobrescribe el valor anterior.</p>
      <div style="display:flex; flex-direction:column; gap:14px;">
        ${umbrales
          .map((u) => {
            const enEdicion = s.editando === u.clave;
            const historialAbierto = s.historialAbierto === u.clave;
            return `<div class="card elev-sm" style="padding:24px;">
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px;">
                <div>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-family:var(--font-heading); font-size:17px;">${esc(u.label)}</span>
                  </div>
                  <p class="text-muted" style="font-size:13px; margin:6px 0 0; max-width:560px;">${esc(u.descripcion)}</p>
                </div>
                <div style="text-align:right; flex:none;">
                  <div style="font-family:var(--font-heading); font-size:24px;">${u.valor_actual}</div>
                  <div class="text-muted" style="font-size:11px;">por defecto: ${u.valor_por_defecto}</div>
                </div>
              </div>
              <div style="display:flex; gap:16px; margin-top:14px;">
                <button class="btn btn-ghost" type="button" data-editar-umbral="${esc(u.clave)}" style="font-size:12px; padding-inline:0;">${enEdicion ? "Cancelar" : "Editar"}</button>
                <button class="btn btn-ghost" type="button" data-historial-umbral="${esc(u.clave)}" style="font-size:12px; padding-inline:0;">${historialAbierto ? "Ocultar historial" : "Ver historial"}</button>
              </div>
              ${
                enEdicion
                  ? `<div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--color-divider); display:flex; flex-direction:column; gap:10px;">
                      <div class="field"><label>Nuevo valor (entre ${u.minimo} y ${u.maximo})</label><input class="input" type="number" step="any" id="umbral-valor" value="${esc(s.valor)}"></div>
                      <div class="field"><label>Nota (opcional)</label><textarea class="input" id="umbral-nota" placeholder="Motivo del ajuste.">${esc(s.nota)}</textarea></div>
                      ${s.error ? `<div class="banner banner-error" style="font-size:12px;">${esc(s.error)}</div>` : ""}
                      <div><button class="btn btn-primary" type="button" id="btn-guardar-umbral" ${s.guardando ? "disabled" : ""}>${s.guardando ? '<span class="spinner"></span>' : "Guardar"}</button></div>
                    </div>`
                  : ""
              }
              ${
                historialAbierto
                  ? `<div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--color-divider);">
                      ${
                        s.historialCargando
                          ? `<div class="skeleton-row" style="height:40px;"></div>`
                          : s.historial && s.historial.length
                          ? `<div style="display:flex; flex-direction:column; gap:8px;">
                              ${s.historial
                                .map(
                                  (h) => `<div style="font-size:12px;"><strong>${h.valor}</strong> — ${fmtFecha(h.creado_en)}${h.nota ? ` · ${esc(h.nota)}` : ""}</div>`
                                )
                                .join("")}
                            </div>`
                          : `<p class="text-muted" style="font-size:12px; margin:0;">Todavía no se editó este umbral: el valor vigente es el por defecto.</p>`
                      }
                    </div>`
                  : ""
              }
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
  await mountScreen("ajustes", html);
  bindUmbralesEvents(umbrales);
}

function bindUmbralesEvents(umbrales) {
  const s = umbralesState;
  document.querySelectorAll("[data-editar-umbral]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const clave = btn.getAttribute("data-editar-umbral");
      if (s.editando === clave) {
        s.editando = null;
      } else {
        const item = umbrales.find((u) => u.clave === clave);
        s.editando = clave;
        s.valor = String(item.valor_actual);
        s.nota = "";
        s.error = null;
      }
      pintarUmbrales(umbrales);
    });
  });
  document.querySelectorAll("[data-historial-umbral]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const clave = btn.getAttribute("data-historial-umbral");
      if (s.historialAbierto === clave) {
        s.historialAbierto = null;
        await pintarUmbrales(umbrales);
        return;
      }
      s.historialAbierto = clave;
      s.historial = null;
      s.historialCargando = true;
      await pintarUmbrales(umbrales);
      s.historial = await api("GET", `/sistema/umbrales/${clave}/historial`);
      s.historialCargando = false;
      await pintarUmbrales(umbrales);
    });
  });
  const btnGuardar = document.getElementById("btn-guardar-umbral");
  if (btnGuardar) {
    btnGuardar.addEventListener("click", async () => {
      const valorInput = document.getElementById("umbral-valor");
      const notaInput = document.getElementById("umbral-nota");
      s.valor = valorInput.value;
      s.nota = notaInput.value;
      s.guardando = true;
      s.error = null;
      await pintarUmbrales(umbrales);
      try {
        await api("PATCH", `/sistema/umbrales/${s.editando}`, { valor: parseFloat(s.valor), nota: s.nota || null });
        umbralesState.editando = null;
        umbralesState.guardando = false;
        toast("Umbral actualizado.");
        await renderUmbrales();
      } catch (err) {
        s.guardando = false;
        s.error = err.message;
        await pintarUmbrales(umbrales);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Ajustes: base de conocimiento de marcos
// ---------------------------------------------------------------------------

async function renderAjustesMarcos() {
  if (!esAdmin()) {
    await mountScreen(
      "ajustes",
      `<div style="max-width:640px;"><div class="banner banner-error">Esta sección requiere rol de administrador.</div>
      <button class="btn btn-ghost" style="margin-top:14px;" data-nav="#/ajustes">← Volver a Ajustes</button></div>`
    );
    return;
  }
  await mountScreen("ajustes", `<div style="max-width:1000px;"><div class="skeleton-row"></div></div>`);
  const marcos = await api("GET", "/marcos");
  const html = `
    <div style="max-width:1000px;">
      <button class="btn btn-ghost" style="margin-bottom:14px;" data-nav="#/ajustes">← Volver a Ajustes</button>
      <h1 style="font-size:40px; margin-bottom:8px;">Base de conocimiento de marcos</h1>
      <p class="text-muted" style="font-size:15px; margin-bottom:28px;">Administración de versiones de los seis marcos analizados. Incorporar una edición nueva no altera las versiones anteriores ni las evaluaciones que ya las usaron; ampliar el catálogo con marcos nuevos queda fuera de este alcance por ahora.</p>
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:16px;">
        ${marcos
          .map(
            (m) => `<div class="card row-card elev-sm" style="padding:22px; gap:10px; cursor:pointer;" data-nav="#/ajustes/marcos/${esc(m.id)}">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px;">
              <div>
                <div class="card-kicker">${esc(m.tipo)}</div>
                <div class="card-title" style="font-size:18px;">${esc(m.nombre)}</div>
              </div>
              <span class="tag tag-accent">${esc(m.version_vigente)}</span>
            </div>
            <p class="card-body" style="font-size:13px;">${esc(m.descripcion_breve)}</p>
            <span class="tag tag-outline" style="align-self:flex-start;">Gestionar versiones →</span>
          </div>`
          )
          .join("")}
      </div>
    </div>`;
  await mountScreen("ajustes", html);
}

const marcoGestionState = {
  marcoId: null, incorporando: false, editando: null,
  guardando: false, error: null,
  historialAbierto: null, historial: null, historialCargando: false,
};

function resetMarcoGestionState(marcoId) {
  Object.assign(marcoGestionState, {
    marcoId, incorporando: false, editando: null, guardando: false, error: null,
    historialAbierto: null, historial: null, historialCargando: false,
  });
}

const NIVELES_ADOPCION = [{ value: "alta", label: "Alta" }, { value: "media", label: "Media" }, { value: "baja", label: "Baja" }];
const NIVELES_NORMATIVO = [{ value: "alto", label: "Alto" }, { value: "medio", label: "Medio" }, { value: "bajo", label: "Bajo" }];
const NIVELES_COBERTURA_OPTS = ["Alto", "Medio", "Bajo", "No Contemplado"];
const ESTADOS_VERSION_MARCO = [
  { value: "preparacion", label: "En preparación" },
  { value: "vigente", label: "Vigente" },
  { value: "discontinuada", label: "Discontinuada" },
];

function selectCampo(name, options, current) {
  return `<select class="input" name="${esc(name)}">
    ${options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(current) ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
  </select>`;
}

function renderFormVersion(formId, valores, capacidades, submitLabel) {
  return `
    <form id="${formId}" class="card elev-sm" style="padding:24px; gap:16px; margin-top:14px;">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
        <div class="field"><label>Versión *</label><input class="input" name="version" value="${esc(valores.version || "")}" required></div>
        <div class="field"><label>Estado</label>${selectCampo("estado", ESTADOS_VERSION_MARCO, valores.estado || "preparacion")}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
        <div class="field"><label>Complejidad de adopción</label>${selectCampo("complejidad_adopcion", NIVELES_ADOPCION, valores.complejidad_adopcion || "media")}</div>
        <div class="field"><label>Dependencia tecnológica</label>${selectCampo("dependencia_tecnologica", NIVELES_ADOPCION, valores.dependencia_tecnologica || "media")}</div>
        <div class="field"><label>Foco normativo</label>${selectCampo("foco_normativo", NIVELES_NORMATIVO, valores.foco_normativo || "medio")}</div>
        <div class="field"><label>Esfuerzo de recursos</label>${selectCampo("esfuerzo_recursos", NIVELES_NORMATIVO, valores.esfuerzo_recursos || "medio")}</div>
        <div class="field"><label>¿Permite certificación?</label>${selectCampo("permite_certificacion", [{ value: "si", label: "Sí" }, { value: "no", label: "No" }], valores.permite_certificacion ? "si" : "no")}</div>
        <div class="field"><label>¿Aplicable a PyME?</label>${selectCampo("aplicable_pyme", [{ value: "si", label: "Sí" }, { value: "no", label: "No" }], valores.aplicable_pyme ? "si" : "no")}</div>
      </div>
      <div class="field">
        <label>Fuentes * (una por línea — toda versión exige su referencia)</label>
        <textarea class="input" name="fuentes" style="min-height:70px;" required>${esc((valores.fuentes || []).join("\n"))}</textarea>
      </div>
      <div class="field">
        <label>Cobertura sobre el catálogo de capacidades</label>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${capacidades
            .map((c) => {
              const nivel = (valores.cobertura || {})[c.id] || "Medio";
              return `<div style="display:grid; grid-template-columns:1fr 160px; gap:10px; align-items:center;">
                <span style="font-size:13px;">${esc(c.nombre)}</span>
                ${selectCampo(`cobertura_${c.id}`, NIVELES_COBERTURA_OPTS.map((n) => ({ value: n, label: n })), nivel)}
              </div>`;
            })
            .join("")}
        </div>
      </div>
      ${marcoGestionState.error ? `<div class="banner banner-error">${esc(marcoGestionState.error)}</div>` : ""}
      <div style="display:flex; gap:10px; justify-content:flex-end;">
        <button class="btn btn-ghost" type="button" data-cancelar-form-version>Cancelar</button>
        <button class="btn btn-primary" type="submit" ${marcoGestionState.guardando ? "disabled" : ""}>${marcoGestionState.guardando ? '<span class="spinner"></span>' : submitLabel}</button>
      </div>
    </form>`;
}

function leerFormVersion(form, capacidades) {
  const fd = new FormData(form);
  const cobertura = {};
  capacidades.forEach((c) => { cobertura[c.id] = fd.get(`cobertura_${c.id}`); });
  return {
    version: fd.get("version"),
    estado: fd.get("estado"),
    perfil: {
      complejidad_adopcion: fd.get("complejidad_adopcion"),
      dependencia_tecnologica: fd.get("dependencia_tecnologica"),
      foco_normativo: fd.get("foco_normativo"),
      esfuerzo_recursos: fd.get("esfuerzo_recursos"),
      permite_certificacion: fd.get("permite_certificacion") === "si",
      aplicable_pyme: fd.get("aplicable_pyme") === "si",
    },
    fuentes: String(fd.get("fuentes") || "").split("\n").map((f) => f.trim()).filter(Boolean),
    cobertura,
  };
}

async function renderGestionMarco(marcoId) {
  if (!esAdmin()) {
    await mountScreen(
      "ajustes",
      `<div style="max-width:640px;"><div class="banner banner-error">Esta sección requiere rol de administrador.</div>
      <button class="btn btn-ghost" style="margin-top:14px;" data-nav="#/ajustes">← Volver a Ajustes</button></div>`
    );
    return;
  }
  if (marcoGestionState.marcoId !== marcoId) resetMarcoGestionState(marcoId);
  await mountScreen("ajustes", `<div style="max-width:1000px;"><div class="skeleton-row"></div></div>`);
  const [datos, capacidades] = await Promise.all([api("GET", `/marcos/${marcoId}/versiones`), getCapacidades()]);
  await pintarGestionMarco(datos, capacidades);
}

async function pintarGestionMarco(datos, capacidades) {
  const s = marcoGestionState;
  const { marco, versiones } = datos;
  const html = `
    <div style="max-width:1000px;">
      <button class="btn btn-ghost" style="margin-bottom:14px;" data-nav="#/ajustes/marcos">← Volver a Base de conocimiento</button>
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:8px;">
        <div>
          <h1 style="font-size:36px; margin-bottom:4px;">${esc(marco.nombre)}</h1>
          <p class="text-muted" style="font-size:14px; margin:0;">${esc(marco.tipo)} — ${esc(marco.descripcion_breve)}</p>
        </div>
        <button class="btn btn-primary" type="button" id="btn-incorporar-version" style="min-height:42px; flex:none;">${s.incorporando ? "Cancelar" : "+ Incorporar nueva versión"}</button>
      </div>
      ${s.incorporando ? renderFormVersion("form-nueva-version", { estado: "preparacion", complejidad_adopcion: "media", dependencia_tecnologica: "media", foco_normativo: "medio", esfuerzo_recursos: "medio", aplicable_pyme: true, fuentes: [], cobertura: {} }, capacidades, "Incorporar versión") : ""}
      <div style="display:flex; flex-direction:column; gap:14px; margin-top:22px;">
        ${versiones
          .map((v) => {
            const enEdicion = s.editando === v.id;
            const historialAbierto = s.historialAbierto === v.id;
            const claseEstado = v.estado === "vigente" ? "tag-accent-2" : v.estado === "preparacion" ? "tag-outline" : "tag-neutral";
            return `<div class="card elev-sm" style="padding:22px;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <span style="font-family:var(--font-heading); font-size:17px;">${esc(v.version)}</span>
                  <span class="tag ${claseEstado}">${esc(v.estado)}</span>
                </div>
                <div style="display:flex; gap:16px;">
                  <button class="btn btn-ghost" type="button" data-corregir-version="${esc(v.id)}" style="font-size:12px; padding-inline:0;">${enEdicion ? "Cancelar" : "Corregir"}</button>
                  <button class="btn btn-ghost" type="button" data-historial-version="${esc(v.id)}" style="font-size:12px; padding-inline:0;">${historialAbierto ? "Ocultar historial" : "Ver historial"}</button>
                </div>
              </div>
              <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:12px; font-size:12.5px;">
                <div>Complejidad: <strong>${esc(v.perfil_adopcion.complejidad_adopcion)}</strong></div>
                <div>Dependencia tecnológica: <strong>${esc(v.perfil_adopcion.dependencia_tecnologica)}</strong></div>
                <div>Foco normativo: <strong>${esc(v.perfil_adopcion.foco_normativo)}</strong></div>
                <div>Esfuerzo de recursos: <strong>${esc(v.perfil_adopcion.esfuerzo_recursos)}</strong></div>
                <div>Certificable: <strong>${v.perfil_adopcion.permite_certificacion ? "Sí" : "No"}</strong></div>
                <div>Aplicable a PyME: <strong>${v.perfil_adopcion.aplicable_pyme ? "Sí" : "No"}</strong></div>
              </div>
              <div style="margin-top:10px; font-size:12.5px;">
                <span class="text-muted">Fuentes:</span>
                <ul style="margin:4px 0 0 18px; padding:0;">${v.fuentes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
              </div>
              <details style="margin-top:10px;">
                <summary style="font-size:12.5px; color:var(--color-accent-700); cursor:pointer;">Ver cobertura sobre las capacidades</summary>
                <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:4px; margin-top:8px; font-size:12px;">
                  ${capacidades.map((c) => `<div>${esc(c.nombre)}: <strong>${esc((v.cobertura || {})[c.id] || "—")}</strong></div>`).join("")}
                </div>
              </details>
              ${enEdicion ? renderFormVersion(`form-corregir-${v.id}`, { version: v.version, estado: v.estado, ...v.perfil_adopcion, fuentes: v.fuentes, cobertura: v.cobertura }, capacidades, "Guardar corrección") : ""}
              ${
                historialAbierto
                  ? `<div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--color-divider);">
                      ${
                        s.historialCargando
                          ? `<div class="skeleton-row" style="height:40px;"></div>`
                          : s.historial && s.historial.length
                          ? `<div style="display:flex; flex-direction:column; gap:6px;">
                              ${s.historial.map((h) => `<div style="font-size:12px;"><strong>${esc(h.campo)}</strong>: "${esc(h.valor_anterior)}" → "${esc(h.valor_nuevo)}" — ${fmtFecha(h.creado_en)}</div>`).join("")}
                            </div>`
                          : `<p class="text-muted" style="font-size:12px; margin:0;">Sin correcciones registradas sobre esta versión.</p>`
                      }
                    </div>`
                  : ""
              }
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
  await mountScreen("ajustes", html);
  bindGestionMarcoEvents(datos, capacidades);
}

function bindGestionMarcoEvents(datos, capacidades) {
  const s = marcoGestionState;
  const { marco, versiones } = datos;

  document.getElementById("btn-incorporar-version").addEventListener("click", () => {
    s.incorporando = !s.incorporando;
    s.editando = null;
    s.error = null;
    pintarGestionMarco(datos, capacidades);
  });

  const formNueva = document.getElementById("form-nueva-version");
  if (formNueva) {
    formNueva.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = leerFormVersion(formNueva, capacidades);
      s.guardando = true;
      s.error = null;
      await pintarGestionMarco(datos, capacidades);
      try {
        await api("POST", `/marcos/${marco.id}/versiones`, payload);
        cache.marcos = null;
        toast("Versión incorporada.");
        s.incorporando = false;
        s.guardando = false;
        await renderGestionMarco(marco.id);
      } catch (err) {
        s.guardando = false;
        s.error = err.message;
        await pintarGestionMarco(datos, capacidades);
      }
    });
    const btnCancelar = formNueva.querySelector("[data-cancelar-form-version]");
    if (btnCancelar) btnCancelar.addEventListener("click", () => { s.incorporando = false; s.error = null; pintarGestionMarco(datos, capacidades); });
  }

  document.querySelectorAll("[data-corregir-version]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-corregir-version");
      s.editando = s.editando === id ? null : id;
      s.incorporando = false;
      s.error = null;
      pintarGestionMarco(datos, capacidades);
    });
  });

  versiones.forEach((v) => {
    const form = document.getElementById(`form-corregir-${v.id}`);
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = leerFormVersion(form, capacidades);
      const cambios = { ...payload, ...payload.perfil };
      delete cambios.perfil;
      s.guardando = true;
      s.error = null;
      await pintarGestionMarco(datos, capacidades);
      try {
        await api("PATCH", `/marcos/versiones/${v.id}`, cambios);
        cache.marcos = null;
        toast("Corrección guardada.");
        s.editando = null;
        s.guardando = false;
        await renderGestionMarco(marco.id);
      } catch (err) {
        s.guardando = false;
        s.error = err.message;
        await pintarGestionMarco(datos, capacidades);
      }
    });
    const btnCancelar = form.querySelector("[data-cancelar-form-version]");
    if (btnCancelar) btnCancelar.addEventListener("click", () => { s.editando = null; s.error = null; pintarGestionMarco(datos, capacidades); });
  });

  document.querySelectorAll("[data-historial-version]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-historial-version");
      if (s.historialAbierto === id) {
        s.historialAbierto = null;
        await pintarGestionMarco(datos, capacidades);
        return;
      }
      s.historialAbierto = id;
      s.historial = null;
      s.historialCargando = true;
      await pintarGestionMarco(datos, capacidades);
      s.historial = await api("GET", `/marcos/versiones/${id}/correcciones`);
      s.historialCargando = false;
      await pintarGestionMarco(datos, capacidades);
    });
  });
}

async function renderEstadoIA() {
  if (!esAdmin()) {
    await mountScreen(
      "ajustes",
      `<div style="max-width:640px;"><div class="banner banner-error">Esta sección requiere rol de administrador.</div>
      <button class="btn btn-ghost" style="margin-top:14px;" data-nav="#/ajustes">← Volver a Ajustes</button></div>`
    );
    return;
  }
  await mountScreen("ajustes", `<div style="max-width:720px;"><div class="skeleton-row"></div></div>`);
  const estado = await api("GET", "/sistema/ia");
  const html = `
    <div style="max-width:720px;">
      <button class="btn btn-ghost" style="margin-bottom:14px;" data-nav="#/ajustes">← Volver a Ajustes</button>
      <h1 style="font-size:40px; margin-bottom:8px;">Componente de redacción asistida</h1>
      <p class="text-muted" style="font-size:15px; margin-bottom:28px;">El componente de inteligencia artificial no decide ningún valor numérico (brechas, factores de adecuación, pesos, ranking): se limita a redactar en lenguaje natural las justificaciones y explicaciones sobre resultados ya calculados por reglas explícitas.</p>
      <div class="card elev-sm" style="padding:28px; gap:18px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:16px;">
          <div>
            <div class="text-muted" style="font-size:12px;">Proveedor activo</div>
            <div style="font-family:var(--font-heading); font-size:20px;">${esc(estado.proveedor_label)}</div>
          </div>
          <span class="tag ${estado.proveedor === "anthropic" ? "tag-accent-2" : "tag-neutral"}">${estado.proveedor === "anthropic" ? "Conectado" : "Sin conexión"}</span>
        </div>
        ${estado.modelo ? `<div><div class="text-muted" style="font-size:12px;">Modelo</div><div style="font-size:14px;">${esc(estado.modelo)}</div></div>` : ""}
        <hr class="hr" style="margin:4px 0;">
        <p class="text-muted" style="font-size:12.5px; margin:0;">Este modelo no admite configurar la temperatura como parámetro, por eso no se expone como editable acá, a diferencia de los umbrales de ponderación. De todas formas, el componente de IA nunca decide valores numéricos: solo redacta en lenguaje natural sobre resultados ya calculados por reglas explícitas.</p>
      </div>
      ${
        estado.proveedor !== "anthropic"
          ? `<div class="banner" style="margin-top:20px;">Mientras no haya una <code>ANTHROPIC_API_KEY</code> configurada en el servidor, el sistema redacta con una rúbrica determinística de ejemplo (sin llamadas de red). Para conectar el modelo real, configurá esa variable de entorno y reiniciá el servidor.</div>`
          : ""
      }
    </div>`;
  await mountScreen("ajustes", html);
}

async function renderUsuarios() {
  if (!esAdmin()) {
    await mountScreen(
      "ajustes",
      `<div style="max-width:640px;"><div class="banner banner-error">Esta sección requiere rol de administrador.</div>
      <button class="btn btn-ghost" style="margin-top:14px;" data-nav="#/ajustes">← Volver a Ajustes</button></div>`
    );
    return;
  }
  await mountScreen("ajustes", `<div style="max-width:900px;"><div class="skeleton-row"></div></div>`);
  const usuarios = await api("GET", "/usuarios");
  await pintarUsuarios(usuarios);
}

async function pintarUsuarios(usuarios) {
  const s = nuevoUsuarioState;
  const yo = getUsuario() || {};
  const html = `
    <div style="max-width:900px;">
      <button class="btn btn-ghost" style="margin-bottom:14px;" data-nav="#/ajustes">← Volver a Ajustes</button>
      <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:24px; margin-bottom:26px;">
        <div>
          <h1 style="font-size:40px; margin-bottom:6px;">Usuarios y roles</h1>
          <p class="text-muted" style="font-size:15px; margin:0;">${usuarios.length} usuario(s) registrado(s).</p>
        </div>
        <button class="btn btn-primary" style="min-height:42px;" id="btn-nuevo-usuario">${icon("plus", 17)}Nuevo usuario</button>
      </div>
      ${
        s.mostrando
          ? `
        <form id="form-nuevo-usuario" class="card elev-sm" style="padding:26px; gap:18px; margin-bottom:22px;">
          <h4 style="margin:0;">Nuevo usuario</h4>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:18px;">
            <div class="field"><label>Nombre completo *</label><input class="input" name="nombre" value="${esc(s.nombre)}" required></div>
            <div class="field"><label>Correo electrónico *</label><input class="input" type="email" name="email" value="${esc(s.email)}" required></div>
            <div class="field"><label>Contraseña inicial *</label><input class="input" type="password" name="password" value="${esc(s.password)}" required minlength="8"></div>
            <div class="field">
              <label>Rol</label>
              ${segControl("rol", [{ value: "CONSULTANT", label: "Consultor" }, { value: "ADMIN", label: "Administrador" }], s.rol)}
            </div>
          </div>
          ${s.error ? `<div class="banner banner-error">${esc(s.error)}</div>` : ""}
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn btn-ghost" type="button" id="btn-cancelar-nuevo-usuario">Cancelar</button>
            <button class="btn btn-primary" type="submit" ${s.guardando ? "disabled" : ""}>${s.guardando ? '<span class="spinner"></span>' : "Crear usuario"}</button>
          </div>
        </form>`
          : ""
      }
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${usuarios
          .map(
            (u) => `
          <div class="row-card card elev-sm" style="flex-direction:row; align-items:center; gap:18px; padding:18px 24px;">
            <div style="width:40px; height:40px; flex:none; border-radius:50%; background:var(--color-accent-200); display:grid; place-items:center; font-family:var(--font-heading); font-size:14px; color:var(--color-accent-800);">${esc(siglas(u.nombre))}</div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:14px; font-weight:600;">${esc(u.nombre)}${u.id === yo.id ? " (vos)" : ""}</div>
              <div class="text-muted" style="font-size:12px;">${esc(u.email)}</div>
            </div>
            <span class="tag ${u.rol === "ADMIN" ? "tag-accent" : "tag-neutral"}">${u.rol === "ADMIN" ? "Administrador" : "Consultor"}</span>
            <span class="tag ${u.activo ? "tag-accent-2" : "tag-outline"}">${u.activo ? "Activo" : "Inactivo"}</span>
            <button class="btn btn-ghost" data-cambiar-rol="${u.id}" data-rol-actual="${u.rol}" ${u.id === yo.id ? "disabled title='No podés cambiar tu propio rol'" : ""}>
              ${u.rol === "ADMIN" ? "Quitar admin" : "Hacer admin"}
            </button>
            <button class="btn btn-ghost" data-toggle-activo="${u.id}" data-activo-actual="${u.activo}" ${u.id === yo.id ? "disabled title='No podés desactivarte a vos mismo'" : ""}>
              ${u.activo ? "Desactivar" : "Activar"}
            </button>
          </div>`
          )
          .join("")}
      </div>
    </div>`;
  await mountScreen("ajustes", html);
  bindUsuariosEvents(usuarios);
}

function bindUsuariosEvents(usuarios) {
  const s = nuevoUsuarioState;

  const btnNuevo = document.getElementById("btn-nuevo-usuario");
  if (btnNuevo) btnNuevo.addEventListener("click", () => {
    s.mostrando = true;
    pintarUsuarios(usuarios);
  });

  const form = document.getElementById("form-nuevo-usuario");
  if (form) {
    form.querySelectorAll("input[name]").forEach((el) => el.addEventListener("input", () => {}));
    form.querySelectorAll("[data-seg]").forEach((seg) => {
      seg.querySelectorAll("[data-seg-opt]").forEach((opt) => {
        opt.addEventListener("click", () => {
          const fd = new FormData(form);
          s.nombre = fd.get("nombre") || "";
          s.email = fd.get("email") || "";
          s.password = fd.get("password") || "";
          s.rol = opt.getAttribute("data-seg-opt");
          pintarUsuarios(usuarios);
        });
      });
    });
    document.getElementById("btn-cancelar-nuevo-usuario").addEventListener("click", () => {
      Object.assign(s, { mostrando: false, nombre: "", email: "", password: "", rol: "CONSULTANT", error: null });
      pintarUsuarios(usuarios);
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      s.nombre = fd.get("nombre") || "";
      s.email = fd.get("email") || "";
      s.password = fd.get("password") || "";
      s.guardando = true;
      s.error = null;
      await pintarUsuarios(usuarios);
      try {
        await api("POST", "/usuarios", { nombre: s.nombre, email: s.email, password: s.password, rol: s.rol });
        toast("Usuario creado correctamente.");
        Object.assign(s, { mostrando: false, nombre: "", email: "", password: "", rol: "CONSULTANT", guardando: false, error: null });
        const actualizados = await api("GET", "/usuarios");
        await pintarUsuarios(actualizados);
      } catch (err) {
        s.guardando = false;
        s.error = err.message;
        await pintarUsuarios(usuarios);
      }
    });
  }

  document.querySelectorAll("[data-cambiar-rol]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const userId = btn.getAttribute("data-cambiar-rol");
      const nuevoRol = btn.getAttribute("data-rol-actual") === "ADMIN" ? "CONSULTANT" : "ADMIN";
      try {
        await api("PATCH", `/usuarios/${userId}`, { rol: nuevoRol });
        const actualizados = await api("GET", "/usuarios");
        await pintarUsuarios(actualizados);
      } catch (err) {
        toast(err.message, true);
      }
    });
  });

  document.querySelectorAll("[data-toggle-activo]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const userId = btn.getAttribute("data-toggle-activo");
      const activoActual = btn.getAttribute("data-activo-actual") === "true";
      try {
        await api("PATCH", `/usuarios/${userId}`, { activo: !activoActual });
        const actualizados = await api("GET", "/usuarios");
        await pintarUsuarios(actualizados);
      } catch (err) {
        toast(err.message, true);
      }
    });
  });
}
