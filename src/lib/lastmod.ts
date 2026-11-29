/**
 * Fecha de última modificación de los archivos fuente de `src/pages`
 * (solo en compilación, con Node).
 *
 * Usa la fecha del último commit git que tocó el archivo, que es determinista
 * entre compilaciones (la fecha de modificación del sistema de archivos cambia
 * en cada checkout de CI). Si git no está disponible, el repositorio es una
 * copia superficial sin ese archivo o no hay commits, devuelve la fecha de
 * compilación. Nota: no refleja cambios en componentes o contenido compartido.
 */
export async function createLastmodResolver(
  buildDate: Date,
): Promise<(source: string) => Date> {
  let exec: ((file: string, args: string[]) => string) | undefined;
  try {
    const { execFileSync } = await import('node:child_process');
    exec = (file, args) =>
      execFileSync(file, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    exec = undefined;
  }

  const cache = new Map<string, Date>();
  return (source) => {
    const cached = cache.get(source);
    if (cached) return cached;
    let fecha = buildDate;
    if (exec) {
      try {
        const out = exec('git', ['log', '-1', '--format=%cI', '--', `src/pages/${source}`]).trim();
        const parsed = new Date(out);
        if (out !== '' && !Number.isNaN(parsed.getTime())) fecha = parsed;
      } catch {
        // sin git: se usa la fecha de compilación
      }
    }
    cache.set(source, fecha);
    return fecha;
  };
}
