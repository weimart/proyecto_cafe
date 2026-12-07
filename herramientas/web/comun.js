// Utilidades compartidas por las herramientas de la web (sin dependencias).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const RAIZ = path.resolve(__dirname, '..', '..');           // raíz del repo
const WEB = path.join(RAIZ, 'portal-mercado');              // lo que publica Netlify
const BACKEND = path.join(RAIZ, 'backend', 'pedidos.gs');

// Carga portal-mercado/assets/js/config.js en un contexto aislado y devuelve window.ET
function cargarConfig() {
  const codigo = fs.readFileSync(path.join(WEB, 'assets', 'js', 'config.js'), 'utf8');
  const ctx = { window: {}, Date, Math, encodeURIComponent };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx, { filename: 'config.js' });
  if (!ctx.window.ET) throw new Error('config.js no definió window.ET');
  return ctx.window.ET;
}

// Lee PRECIOS, TIPOS y ENVIO de backend/pedidos.gs (el servidor que cobra)
function leerBackend() {
  if (!fs.existsSync(BACKEND)) return null;
  const s = fs.readFileSync(BACKEND, 'utf8');
  const sacar = (nombre) => {
    const m = s.match(new RegExp('const\\s+' + nombre + '\\s*=\\s*([\\[{][^;]*?[\\]}])\\s*;'));
    if (!m) return null;
    try { return vm.runInNewContext('(' + m[1] + ')'); } catch (_) { return null; }
  };
  return { PRECIOS: sacar('PRECIOS'), TIPOS: sacar('TIPOS'), ENVIO: sacar('ENVIO'), ESPECIALES: sacar('ESPECIALES'), CLIENT_TOKEN: (s.match(/const\s+CLIENT_TOKEN\s*=\s*'([^']+)'/) || [])[1], WOMPI_PUBLIC_KEY: (s.match(/const\s+WOMPI_PUBLIC_KEY\s*=\s*'([^']+)'/) || [])[1] };
}

const hash = (archivo) => crypto.createHash('sha1').update(fs.readFileSync(archivo)).digest('hex').slice(0, 8);
const htmls = () => {
  const out = [];
  const recorrer = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'assets') recorrer(p); }
    else if (e.name.endsWith('.html')) out.push(p);
  });
  recorrer(WEB);
  return out;
};

module.exports = { fs, path, RAIZ, WEB, BACKEND, cargarConfig, leerBackend, hash, htmls };
