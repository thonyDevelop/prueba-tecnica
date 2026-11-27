# Prompt 03: Etapa 0 (preparación del repositorio)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Plan de referencia:** [../planes/03-plan-implementacion.md](../planes/03-plan-implementacion.md) (Etapa 0) y [../planes/04-secuencia-commits.md](../planes/04-secuencia-commits.md) (commits 1–3)

> El prompt llegó **truncado** al pegarlo: faltan los puntos 1 a 6 y el final de la última línea. La IA ejecutó la Etapa 0 tal como estaba documentada en el plan aprobado.

```text
 Crea el `.env` local a partir de `.env.example`, si corresponde, sin incluir credenciales reales en Git.
  8. Realiza los primeros commits siguiendo la secuencia documentada, sin inventar cambios funcionales.
  9. No instales dependencias.
  10. No crees todavía el backend ni el frontend.
  11. No modifiques el PDF, el CSV, el README original ni el docker-compose.yml.
  12. No ejecutes `git push`.

  Al terminar, informa:

  - Comandos ejecutados.
  - Archivos creados y modificados.
  - Resultado de `git status`.
  - Resultado de `git log --oneline`.
  - Archivos incluidos en el primer commit.
  - Cualquier problema o decisión pendiente.

  Detente al finalizar la Etapa 0 y espera mi a
```
