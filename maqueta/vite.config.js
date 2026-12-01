import { resolve } from "node:path";
import { defineConfig } from "vite";

const pages = [
  "index.html",
  "bootstrap/index.html",
  "bootstrap/login.html",
  "bootstrap/registro.html",
  "bootstrap/home-paciente.html",
  "bootstrap/mis-turnos.html",
  "bootstrap/mis-planes.html",
  "bootstrap/mi-perfil.html",
  "bootstrap/panel-admin.html",
  "bootstrap/gestion-pacientes.html",
  "bootstrap/gestion-profesionales.html",
  "bootstrap/nuevo-profesional.html",
  "bootstrap/asignar-turno.html",
  "bootstrap/validacion-paciente.html",
  "bootstrap/fichas-tratamiento.html",
  "bootstrap/ver-ficha.html",
  "bootstrap/resumenes.html",
  "bootstrap/listado-tratamientos.html",
  "bootstrap/colores.html",
];

const input = Object.fromEntries(
  pages.map((page) => [page.replace(/\.html$/, ""), resolve(process.cwd(), page)]),
);

export default defineConfig({
  build: {
    rollupOptions: { input },
  },
});
