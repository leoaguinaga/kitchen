/** Une clases condicionales. Sin tailwind-merge: los componentes no aceptan clases que choquen con las suyas. */
export function cn(...clases: Array<string | false | null | undefined>): string {
  return clases.filter(Boolean).join(" ");
}
