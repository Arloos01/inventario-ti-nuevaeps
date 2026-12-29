# Inventario TI · NUEVA EPS Regional Atlántico

Aplicación web colaborativa en React + TypeScript + Tailwind CSS conectada a Supabase (autenticación por correo/contraseña y sincronización en tiempo real).

- **Sitio en vivo:** https://arloos01.github.io/inventario-ti-nuevaeps/

## Cómo trabajar en el código (Carlos / German)

```bash
git clone https://github.com/Arloos01/inventario-ti-nuevaeps.git
cd inventario-ti-nuevaeps
npm install
npm run dev
```

## Publicar cambios

Cada vez que hagas `git push origin main`, GitHub Actions ejecuta automáticamente las pruebas (`vitest`), compila (`npm run build`) y publica la nueva versión en GitHub Pages en ~1 minuto.

```bash
git add -A
git commit -m "descripcion del cambio"
git push origin main
```

## Scripts útiles

- `npm run dev` — servidor local de desarrollo
- `npx vitest run` — ejecutar pruebas unitarias
- `npm run build` — verificar TypeScript y compilar `dist/`
