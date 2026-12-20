---
description: Crea un git worktree aislado en ./.trees/[nombre] y ejecuta allí el requerimiento indicado
argument-hint: <requerimiento a implementar>
allowed-tools: Bash(git worktree:*), Bash(git branch:*), Bash(git status:*), Bash(git log:*), Bash(git diff:*), Bash(git add:*), Bash(git commit:*), Bash(ls:*), Bash(mkdir:*), Read, Edit, Write, Glob, Grep
---

# Requerimiento

$ARGUMENTS

# Instrucciones

Vas a implementar el requerimiento anterior en un **git worktree aislado**, sin tocar el código del directorio principal.

## 1. Determinar el nombre

Lee el requerimiento y deriva un nombre corto y descriptivo:

- kebab-case, solo `a-z`, `0-9` y `-`, sin acentos ni espacios (p. ej. "añadir modo fantasma" → `modo-fantasma`).
- Máximo ~30 caracteres, 2–4 palabras que resuman la funcionalidad.
- Si `$ARGUMENTS` está vacío, detente y pide al usuario el requerimiento.

## 2. Crear el worktree

Desde la raíz del repositorio principal:

```bash
git worktree list
git worktree add ./.trees/<nombre>
```

- `git worktree add ./.trees/<nombre>` crea automáticamente una rama nueva llamada `<nombre>` a partir del `HEAD` actual.
- Si `./.trees/<nombre>` o la rama `<nombre>` ya existen, añade un sufijo (`-2`, `-3`, …) en lugar de reutilizarlos o sobrescribirlos.
- Si `.trees/` no está en `.gitignore`, avísalo al usuario (no lo modifiques sin preguntar).

## 3. Trabajar de forma aislada

A partir de aquí, **todo** el trabajo ocurre dentro de `./.trees/<nombre>`:

- Usa siempre rutas absolutas bajo `<raíz-del-repo>/.trees/<nombre>/` para leer, editar y crear archivos.
- Para comandos git usa `git -C ./.trees/<nombre> ...`.
- **Nunca** modifiques archivos del directorio principal ni hagas checkout de otras ramas en él.
- Sigue las convenciones de `CLAUDE.md` (idioma español en UI/docs, estado nuevo reseteado en `init()`, etc.).

## 4. Implementar y verificar

1. Lee los archivos relevantes del worktree antes de editarlos.
2. Implementa el requerimiento.
3. Verifica lo que puedas (sintaxis, coherencia). La verificación en navegador es manual: indica al usuario cómo abrirlo, p. ej. `open ./.trees/<nombre>/index.html`.

## 5. Commit en la rama del worktree

Haz commit de los cambios en la rama `<nombre>` (mensaje en español, estilo de los commits existentes, p. ej. `feat: ...`). No hagas push ni merge salvo que el usuario lo pida.

## 6. Resumen final

Informa al usuario:

- Nombre del worktree, ruta (`./.trees/<nombre>`) y rama.
- Resumen de los cambios y hash del commit.
- Cómo probarlo, integrarlo (`git merge <nombre>`) y eliminarlo (`git worktree remove ./.trees/<nombre>` y `git branch -d <nombre>`).
