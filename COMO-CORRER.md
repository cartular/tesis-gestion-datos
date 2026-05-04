# 🚀 Cómo correr el proyecto localmente (Windows)

## ⚠️ Importante: entrar a la carpeta correcta primero

Los comandos deben ejecutarse desde dentro de la carpeta `vinotek`, **NO** desde `proy grado`.

---

## Paso a paso (copiar y pegar en PowerShell)

```powershell
# 1. Entrar a la carpeta del proyecto
cd "C:\Users\varas\OneDrive\Escritorio\proy grado\vinotek"

# 2. Eliminar node_modules viejo (fue instalado en Linux, no sirve en Windows)
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue

# 3. Instalar dependencias (puede tardar 2-3 minutos)
npm install

# 4. Crear la base de datos SQLite con el schema
npm run db:push

# 5. Cargar los datos demo (TechSolutions SRL + 8 frameworks)
npm run db:seed

# 6. ¡Correr el servidor!
npm run dev
```

Luego abrí el navegador en: **http://localhost:3000**

---

## Si da error de permisos en npm install

Abrí PowerShell **como Administrador** (clic derecho → "Ejecutar como administrador") y repetí los pasos.

O si tenés OneDrive sincronizando, pausalo temporalmente.

---

## Si ya corriste todo y querés reiniciar la base de datos

```powershell
npm run db:push:reset
npm run db:seed
```

---

## Páginas disponibles

| URL | Descripción |
|-----|-------------|
| http://localhost:3000 | Dashboard principal |
| http://localhost:3000/companies | Gestión de empresas |
| http://localhost:3000/cases | Lista de casos |
| http://localhost:3000/frameworks | Catálogo de marcos |
| http://localhost:3000/frameworks/compare | Comparación de marcos |
| http://localhost:3000/recommendations | Recomendaciones |
| http://localhost:3000/roadmap | Hoja de ruta |
