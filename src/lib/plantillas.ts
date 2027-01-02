/** Los datos que se pueden poner en un mensaje de WhatsApp. En la plantilla van entre llaves: {cliente}. */
export const VARIABLES_CLIENTE = ['cliente', 'folio', 'productos', 'total', 'anticipo', 'saldo', 'fecha', 'entrega', 'negocio'] as const
export const VARIABLES_LISTO = ['cliente', 'folio', 'saldo', 'entrega', 'negocio'] as const

export type Variable = (typeof VARIABLES_CLIENTE)[number]
/** `null`: no aplica en este pedido. */
export type Valores<V extends Variable = Variable> = Record<V, string | null>

export const MAX_PLANTILLA = 2000

/** Los mismos textos con que empieza la base (migración 039). */
export const PLANTILLA_CLIENTE = `Hola, {cliente}:

Te compartimos el detalle de tu pedido {folio}:
{productos}

Total: {total}
Anticipo para empezar: {anticipo}
Saldo pendiente: {saldo}

Fecha de entrega: {fecha}
Entrega: {entrega}

En el PDF van todos los detalles. Cualquier duda, con gusto te ayudamos.
{negocio}`

export const PLANTILLA_LISTO = `¡Hola, {cliente}! Tu pedido {folio} ya está listo.

Saldo pendiente: {saldo}
Entrega: {entrega}

¡Gracias!
{negocio}`

const VARIABLE = /\{([^{}\n]*)\}/g

/** Lo que está entre llaves y no es un dato de ese mensaje: llegaría tal cual al cliente. */
export function variablesDesconocidas(plantilla: string, validas: readonly string[]): string[] {
  return [...new Set([...plantilla.matchAll(VARIABLE)].filter((m) => !validas.includes(m[1])).map((m) => m[0]))]
}

/**
 * Pone los datos en la plantilla. Si uno no aplica se quita su frase completa, para no dejar
 * "Anticipo:" sin nada; las demás del mismo renglón se quedan.
 */
export function armarMensaje(plantilla: string, valores: Partial<Valores>): string {
  const falta = (texto: string) =>
    [...texto.matchAll(VARIABLE)].some((m) => m[1] in valores && !valores[m[1] as Variable])

  return plantilla
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .flatMap((renglon) => {
      if (!falta(renglon)) return [renglon]
      const frases = renglon.split(/(?<=[.!?])\s+/).filter((frase) => !falta(frase))
      return frases.length > 0 ? [frases.join(' ')] : []
    })
    .map((renglon) =>
      renglon.replace(VARIABLE, (original, nombre: string) => {
        const valor = valores[nombre as Variable]
        if (!valor) return original
        // La lista de productos solo va en renglones si está sola en el suyo.
        return renglon.trim() === original ? valor : valor.replace(/^- /, '').replaceAll('\n- ', ', ')
      }),
    )
    .join('\n')
    .replace(/\n\s*\n(\s*\n)+/g, '\n\n')
    .trim()
}
