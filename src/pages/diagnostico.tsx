import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, CircleDashed, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { IndicadorConexion } from '@/components/indicador-conexion'
import { EncabezadoPagina } from '@/components/lista-admin'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { diagnosticoEnv, env, esDireccionLocal, origenQr, supabaseConfigurado, type DiagnosticoVariable } from '@/lib/env'
import { comprobarConexion } from '@/lib/supabase'

type Estado = 'ok' | 'pendiente' | 'error'

const ICONOS = {
  ok: <CircleCheck className="size-5 text-emerald-700" aria-label="Correcto" />,
  pendiente: <CircleDashed className="size-5 text-amber-700" aria-label="Pendiente" />,
  error: <CircleAlert className="size-5 text-red-700" aria-label="Error" />,
}

function Renglon({ estado, titulo, children }: { estado: Estado; titulo: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 shrink-0">{ICONOS[estado]}</span>
      <div className="min-w-0">
        <p className="font-medium break-words">{titulo}</p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  )
}

function estadoDeVariable({ estado }: DiagnosticoVariable): Estado {
  if (estado === 'ok') return 'ok'
  return estado === 'faltante' ? 'pendiente' : 'error'
}

export default function PaginaDiagnostico() {
  const conexion = useQuery({
    queryKey: ['diagnostico', 'supabase'],
    queryFn: ({ signal }) => comprobarConexion(signal),
    enabled: supabaseConfigurado,
    retry: false,
  })

  let estadoConexion: Estado = 'pendiente'
  let mensajeConexion = 'Se comprobará cuando las dos variables estén configuradas'
  if (supabaseConfigurado) {
    if (conexion.isFetching) {
      mensajeConexion = 'Comprobando…'
    } else if (conexion.isSuccess) {
      estadoConexion = 'ok'
      mensajeConexion = 'El proyecto responde'
    } else if (conexion.isError) {
      estadoConexion = 'error'
      mensajeConexion =
        conexion.error instanceof TypeError
          ? 'No se pudo contactar al proyecto. Revisa la URL y tu conexión'
          : conexion.error.message
    } else {
      mensajeConexion = 'En espera de conexión a internet'
    }
  }

  const qr = origenQr()
  const qrLocal = esDireccionLocal(qr)

  return (
    <div className="max-w-xl space-y-4">
      <EncabezadoPagina titulo="Diagnóstico" accion={<IndicadorConexion completo />} />

      <Card>
        <CardHeader>
          <CardTitle>Estado del sistema</CardTitle>
          <CardDescription>Revisión de la instalación. Las claves nunca se muestran aquí.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            <Renglon estado="ok" titulo="Aplicación">
              Compilada y en ejecución (modo {import.meta.env.PROD ? 'producción' : 'desarrollo'})
            </Renglon>
            <Renglon estado={estadoDeVariable(diagnosticoEnv.url)} titulo="VITE_SUPABASE_URL">
              {diagnosticoEnv.url.mensaje}
            </Renglon>
            <Renglon estado={estadoDeVariable(diagnosticoEnv.anonKey)} titulo="VITE_SUPABASE_ANON_KEY">
              {diagnosticoEnv.anonKey.mensaje}
            </Renglon>
            <Renglon estado={estadoConexion} titulo="Conexión con Supabase">
              {mensajeConexion}
            </Renglon>
            <Renglon estado={qrLocal ? 'error' : env.appUrl ? 'ok' : 'pendiente'} titulo="Dirección para QR">
              <span className="block font-medium break-all text-foreground">{qr}</span>
              {qrLocal
                ? 'Solo abre en este equipo: el QR impreso no servirá en el celular. '
                : env.appUrl
                  ? 'Los QR de la Hoja de Producción abren aquí.'
                  : 'Es la dirección que tienes abierta ahora. '}
              {!env.appUrl && 'Falta VITE_APP_URL o no es válida: configúrala en Vercel y vuelve a publicar.'}
              {env.appUrl && qrLocal && 'Corrige VITE_APP_URL en Vercel y vuelve a publicar.'}
            </Renglon>
          </ul>
          {supabaseConfigurado && (
            <Button
              variant="outline"
              className="mt-3 h-11 w-full"
              disabled={conexion.isFetching}
              onClick={() => conexion.refetch()}
            >
              <RefreshCw aria-hidden />
              Volver a comprobar
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
