/**
 * Tipos de la base de datos (Sección 3 de REGLAS_DEL_SISTEMA.md).
 * Deben coincidir con supabase/migrations. Usa `type` y no `interface`:
 * supabase-js lo necesita para inferir correctamente.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

// --- Catálogos (CHECK de la base) --------------------------------------------
export type TipoSucursal = 'tienda' | 'taller' | 'mixta'
export type Rol = 'admin' | 'tienda' | 'encargado_taller' | 'operario'
export type EstacionPrincipal = 'bordado' | 'laser' | 'vinil' | 'ambas' | 'todas' | 'ninguna'
export type Servicio = 'bordado' | 'laser' | 'vinil'
export type UnidadMedida = 'mm' | 'cm' | 'in'
export type MetodoPagoSat = 'PUE' | 'PPD'
export type EstadoPonchador = 'no_aplica' | 'por_enviar' | 'enviado' | 'recibido_por_revisar' | 'esperando_cliente' | 'aprobado'
export type Prioridad = 'baja' | 'normal' | 'alta' | 'urgente'
export type EstadoGeneral =
  | 'cotizacion'
  | 'en_preparacion'
  | 'listo_para_producir'
  | 'en_produccion'
  | 'control_calidad'
  | 'listo_entrega'
  | 'entregado'
  | 'cancelado'
export type TipoEntrega = 'tienda' | 'envio'
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'cheque' | 'otro'
/** Una sola pieza que se revisa antes de hacer las demás. */
export type Revision = 'primera_pieza' | 'muestra'
export type EstadoArte = 'pendiente' | 'en_ponchador' | 'por_revisar' | 'listo'
export type OrigenMercancia = 'inventario_propio' | 'compra_proveedor' | 'trae_cliente'
export type EstadoPiezas =
  | 'por_pedir'
  | 'pedido_en_camino'
  | 'esperando_cliente'
  | 'recibido_parcial'
  | 'completo_en_taller'
export type EstadoProduccion = 'en_espera' | 'en_proceso' | 'pausado_con_problema' | 'terminado'
export type TipoEvento =
  | 'nota_turno'
  | 'cambio_estado'
  | 'archivo_subido'
  | 'aprobacion'
  | 'alerta_problema'
  | 'edicion_produccion'
export type EstadoSolicitud = 'pendiente_revisar' | 'aceptado_por_taller' | 'rechazado'

// --- Estructuras JSONB -------------------------------------------------------
export type HiloSecuencia = {
  orden: number
  marca: string
  codigo_hilo: string
  nombre_color: string
}
/** Un nombre o texto individual para personalizar una pieza. */
export type TipoUbicacion = 'diseno' | 'nombres' | 'etiqueta'

export type NombreLista = {
  texto: string
  talla: string | null
  color: string | null
  /** La prenda todavía no llega. Solo cuenta mientras las piezas estén en "Recibido parcial". */
  falta?: true
  /** Solo si va en un lugar distinto al de los demás nombres. */
  ubicacion?: string
}
/** Un renglón por color con cantidades por talla, o una cantidad única. */
export type MatrizTallasColores = { [colorOTalla: string]: string | number }[] | { cantidad_unica: number }

// --- Utilidad ----------------------------------------------------------------
type Relacion<Nombre extends string, Columna extends string, Tabla extends string, UnoAUno extends boolean = false> = {
  foreignKeyName: Nombre
  columns: [Columna]
  isOneToOne: UnoAUno
  referencedRelation: Tabla
  referencedColumns: ['id']
}

/** Insert: solo `Requeridas` son obligatorias. `Generadas` no se pueden escribir. */
type Tabla<
  Fila extends Record<string, unknown>,
  Requeridas extends keyof Fila,
  Relaciones extends Relacion<string, string, string, boolean>[] = [],
  Generadas extends keyof Fila = never,
> = {
  Row: Fila
  Insert: Pick<Fila, Requeridas> & Partial<Omit<Fila, Requeridas | Generadas>>
  Update: Partial<Omit<Fila, Generadas>>
  Relationships: Relaciones
}

// --- Filas -------------------------------------------------------------------
export type Sucursal = {
  id: string
  nombre: string
  tipo: TipoSucursal
  direccion: string | null
  telefono: string | null
  activa: boolean
  creado_en: string
}

export type PerfilUsuario = {
  id: string
  nombre_completo: string
  rol: Rol
  estacion_principal: EstacionPrincipal
  sucursal_id: string | null
  activo: boolean
  creado_en: string
}

export type Cliente = {
  id: string
  /** Uno de los dos nombres siempre tiene texto. Para mostrarlos: `lib/clientes`. */
  nombre_contacto: string | null
  nombre_empresa: string | null
  telefono: string | null
  correo: string | null
  direccion_entrega: string | null
  notas_generales: string | null
  requiere_factura: boolean
  /** Solo admin puede modificarlo. */
  credito_autorizado: boolean
  /** El propio taller, uno solo: sus diseños sirven para el pedido de cualquier cliente. */
  es_taller: boolean
  creado_en: string
  eliminado_en: string | null
}

/** SENSIBLE: solo admin y tienda. */
export type ClienteFiscal = {
  cliente_id: string
  rfc: string | null
  razon_social: string | null
  cp_fiscal: string | null
  regimen_fiscal: string | null
  uso_cfdi: string | null
  metodo_pago_preferido: MetodoPagoSat | null
  forma_pago_preferida: string | null
  actualizado_en: string
}

export type DisenoBoveda = {
  id: string
  cliente_id: string
  nombre_diseno: string
  tipo_servicio: Servicio
  imagen_referencia_path: string | null
  /** Para agrupar por tema; la base los guarda en MAYÚSCULAS. Admin los cambia en todos con la RPC `cambiar_tag`. */
  tags: string[]
  creado_en: string
  eliminado_en: string | null
}

export type VersionDiseno = {
  id: string
  diseno_id: string
  numero_version: number
  /** Cambiar con la RPC `marcar_version_vigente`, no con UPDATE directo. */
  es_vigente: boolean
  archivo_produccion_path: string | null
  archivo_produccion_nombre: string | null
  vista_previa_path: string | null
  conteo_puntadas: number | null
  ancho_valor: number | null
  alto_valor: number | null
  unidad_medida: UnidadMedida | null
  secuencia_hilos: HiloSecuencia[] | null
  /** De `recibido_por_revisar` en adelante cambia con las RPC de prueba, no con UPDATE directo. */
  estado_ponchador: EstadoPonchador
  fecha_envio_ponchador: string | null
  vector_validado: boolean
  perfil_material_parametros: Json | null
  notas_tecnicas: string | null
  subido_por: string | null
  creado_en: string
  /** Solo versiones no vigentes. Se marca con la RPC `eliminar_version_diseno`. */
  eliminado_en: string | null
}

export type Pedido = {
  id: string
  /** Lo asigna la base (PED-0001). */
  folio: string
  cliente_id: string
  sucursal_origen_id: string | null
  sucursal_produccion_id: string | null
  creado_por: string | null
  /** `null`: por definir. Con el pedido en curso se cambia con la RPC `poner_fecha_entrega`. */
  fecha_compromiso: string | null
  prioridad: Prioridad
  orden_cola: number
  estado_general: EstadoGeneral
  aprobacion_cliente: boolean
  aprobado_por_nombre: string | null
  fecha_aprobacion: string | null
  version_orden: number
  tiene_cambios_pendientes: boolean
  ultima_modificacion_en: string
  creado_en: string
  eliminado_en: string | null
}

/** Operario bloqueado: lleva domicilio y teléfono. Sin fila: pedido anterior a la entrega por pedido. */
export type PedidoEntrega = {
  pedido_id: string
  tipo: TipoEntrega
  /** Obligatoria al entregar en tienda. */
  sucursal_id: string | null
  recibe: string | null
  telefono: string | null
  /** Obligatoria en un envío. */
  direccion: string | null
  indicaciones: string | null
  actualizado_en: string
}

/** Quién trabaja o trabajó en el pedido. Se escribe solo con la RPC `participar_en_pedido`. */
export type ParticipantePedido = {
  pedido_id: string
  usuario_id: string
  creado_en: string
}

/** SENSIBLE: operario bloqueado; encargado_taller solo lectura. */
export type PedidoFinanciero = {
  pedido_id: string
  subtotal: number
  iva: number
  total: number
  anticipo_requerido: number
  /** Calculado por la base desde `pagos_pedido`. */
  anticipo_pagado: number
  /** Columna generada. */
  saldo_pendiente: number
  actualizado_en: string
}

/** SENSIBLE: solo admin y tienda. */
export type PagoPedido = {
  id: string
  pedido_id: string
  monto: number
  metodo_pago: MetodoPago
  referencia: string | null
  notas: string | null
  recibido_por: string | null
  creado_en: string
}

/** Lo que marca el operario. `u:` es un bordado y `n:` un nombre (ver `lib/avance-taller.ts`). */
export type ClaveAvance = `u:${string}` | `n:${string}`
export type AvanceTaller = {
  piezas?: { total: number; faltan: Record<string, number> }
  [clave: ClaveAvance]: true | undefined
}

export type PartidaPedido = {
  id: string
  pedido_id: string
  tipo_producto: string
  servicio: Servicio
  estacion_asignada: Servicio
  descripcion_producto: string | null
  /** Nombre de la marca, de la lista o escrito a mano. `null`: sin marca. */
  marca: string | null
  /** En lo que no es gorra puede traer también la marca. */
  modelo: string | null
  foto_producto_path: string | null
  matriz_tallas_colores: MatrizTallasColores | null
  cantidad_total_piezas: number
  /** Cambiar con la RPC `editar_producto`: sube la versión y lo anota en la bitácora. */
  lista_personalizacion: NombreLista[] | null
  /** Total de nombres mientras la lista está incompleta. `null`: no falta ninguno. */
  nombres_esperados: number | null
  estado_arte: EstadoArte
  origen_mercancia: OrigenMercancia
  estado_piezas: EstadoPiezas
  /** Solo se llena al recibir todo: lo que falta va en `notas_recepcion` y en la lista de nombres. */
  cantidad_piezas_recibidas: number
  notas_recepcion: string | null
  /** Historial: ya no se asigna por producto. Quién trabaja está en `participantes_pedido`. */
  operario_asignado_id: string | null
  estado_produccion: EstadoProduccion
  /** Solo la pide un admin. `null`: no hace falta revisar una pieza antes de seguir. */
  revision: Revision | null
  /** La revisión que se pidió ya quedó bien. */
  primera_pieza_verificada: boolean
  merma_piezas: number
  notas_merma: string | null
  /** Solo se cambia con `contar_piezas_taller` y `guardar_avance_taller`. */
  avance_taller: AvanceTaller
  creado_en: string
  eliminado_en: string | null
}

/** SENSIBLE: operario bloqueado; encargado_taller solo lectura. */
export type PartidaPrecio = {
  partida_id: string
  /** Por pieza: prenda más bordados. */
  precio_unitario: number
  subtotal_partida: number
  /** `null`: precio anterior a la suma por partes. */
  precio_prenda: number | null
  /** Por cada nombre. `null`: no se cobra aparte. */
  precio_nombre: number | null
  /** Una sola vez por producto. 0: cortesía. `null`: no aplica. */
  precio_ponchado: number | null
}

/** SENSIBLE: mismas reglas que `PartidaPrecio`. */
export type UbicacionPrecio = {
  ubicacion_id: string
  precio: number
}

export type UbicacionPartida = {
  id: string
  partida_id: string
  /**
   * 'nombres': ahí va la lista de nombres. No lleva diseño, y hay una por producto.
   * 'etiqueta': etiqueta cosida. No necesita diseño ni archivo; si trae uno, es de referencia.
   */
  tipo: TipoUbicacion
  ubicacion: string
  /** Diseño elegido, aunque aún no tenga versión de producción. */
  diseno_id: string | null
  /** Vigente al levantar el pedido; la base la mantiene acorde con `diseno_id`. */
  version_diseno_id: string | null
  /** El cliente todavía no lo manda. La base lo quita al asignar un diseño. */
  diseno_por_enviar: boolean
  ancho_solicitado: number | null
  alto_solicitado: number | null
  unidad_medida: UnidadMedida | null
  instrucciones_especificas: string | null
  /** Solo en las piezas de estos colores. `null`: en todas. Los nombres no lo usan. */
  colores: string[] | null
}

export type BitacoraActividad = {
  id: string
  pedido_id: string | null
  usuario_id: string | null
  tipo_evento: TipoEvento
  mensaje: string | null
  datos_anteriores: Json | null
  datos_nuevos: Json | null
  creado_en: string
}

export type SolicitudCambio = {
  id: string
  pedido_id: string
  solicitado_por: string | null
  descripcion_cambio: string
  estado: EstadoSolicitud
  revisado_por: string | null
  creado_en: string
  revisado_en: string | null
  /** Aceptada y ya capturada en el producto. `null`: la Hoja de Producción la imprime como texto. */
  aplicado_en: string | null
}

/** Campana. Cada quien lee solo las suyas y lo único que cambia es `leida_en`. */
export type Notificacion = {
  id: string
  usuario_id: string
  tipo:
    | 'pendiente_por'
    | 'pedido_listo'
    | 'pedido_nuevo'
    | 'revision'
    | 'tag_nuevo'
    | 'esperando_fecha'
    | 'ponchado_pendiente'
    | 'fecha_fijada'
    | 'prueba_ponchado'
  titulo: string
  mensaje: string
  enlace: string | null
  leida_en: string | null
  /** Con valor: la cerró la app porque ya no hacía falta. */
  resuelta_en: string | null
  creado_en: string
}

/** Marcas de gorra que se ofrecen al capturar. Solo admin las cambia. */
export type Marca = { id: string; nombre: string; activa: boolean; creado_en: string }

/** Una sola fila: nombre comercial y textos para el cliente. Solo admin la cambia. */
export type ConfiguracionNegocio = {
  id: true
  nombre_negocio: string
  plantilla_whatsapp_cliente: string
  plantilla_whatsapp_listo: string
  nota_pdf_cliente: string | null
  actualizado_en: string
}

export type FotoCatalogo = {
  id: string
  nombre: string
  tipo_producto: string
  /** Con las dos, la foto se pone sola al elegirlas en un pedido. */
  marca: string | null
  modelo: string | null
  /** Opcional: un modelo puede tener una foto por color. */
  color: string | null
  foto_path: string
  subido_por: string | null
  creado_en: string
  /** Solo admin puede eliminar. */
  eliminado_en: string | null
}

/** Lo que cambia el editor de un producto. Mismo formato que `especificacion_partida` en la base. */
export type Especificacion = {
  matriz: MatrizTallasColores | null
  ubicaciones: {
    id: string
    tipo: TipoUbicacion
    ubicacion: string
    ancho: number | null
    alto: number | null
    unidad: UnidadMedida | null
    instrucciones: string | null
    /** Falta cuando va en todas las piezas. */
    colores?: string[]
  }[]
}

// --- Esquema para createClient<Database> -------------------------------------
export type Database = {
  public: {
    Tables: {
      sucursales: Tabla<Sucursal, 'nombre' | 'tipo'>
      marcas: Tabla<Marca, 'nombre'>
      configuracion_negocio: Tabla<ConfiguracionNegocio, 'plantilla_whatsapp_cliente' | 'plantilla_whatsapp_listo'>
      perfiles_usuarios: Tabla<
        PerfilUsuario,
        'id' | 'nombre_completo' | 'rol',
        [Relacion<'perfiles_usuarios_sucursal_id_fkey', 'sucursal_id', 'sucursales'>]
      >
      clientes: Tabla<Cliente, never>
      clientes_fiscales: Tabla<
        ClienteFiscal,
        'cliente_id',
        [Relacion<'clientes_fiscales_cliente_id_fkey', 'cliente_id', 'clientes', true>]
      >
      disenos_boveda: Tabla<
        DisenoBoveda,
        'cliente_id' | 'nombre_diseno' | 'tipo_servicio',
        [Relacion<'disenos_boveda_cliente_id_fkey', 'cliente_id', 'clientes'>]
      >
      versiones_diseno: Tabla<
        VersionDiseno,
        'diseno_id' | 'numero_version',
        [
          Relacion<'versiones_diseno_diseno_id_fkey', 'diseno_id', 'disenos_boveda'>,
          Relacion<'versiones_diseno_subido_por_fkey', 'subido_por', 'perfiles_usuarios'>,
        ]
      >
      pedidos: Tabla<
        Pedido,
        'cliente_id',
        [
          Relacion<'pedidos_cliente_id_fkey', 'cliente_id', 'clientes'>,
          Relacion<'pedidos_creado_por_fkey', 'creado_por', 'perfiles_usuarios'>,
          Relacion<'pedidos_sucursal_origen_id_fkey', 'sucursal_origen_id', 'sucursales'>,
          Relacion<'pedidos_sucursal_produccion_id_fkey', 'sucursal_produccion_id', 'sucursales'>,
        ],
        'folio'
      >
      participantes_pedido: Tabla<
        ParticipantePedido,
        'pedido_id' | 'usuario_id',
        [
          Relacion<'participantes_pedido_pedido_id_fkey', 'pedido_id', 'pedidos'>,
          Relacion<'participantes_pedido_usuario_id_fkey', 'usuario_id', 'perfiles_usuarios'>,
        ]
      >
      pedidos_entrega: Tabla<
        PedidoEntrega,
        'pedido_id' | 'tipo',
        [
          Relacion<'pedidos_entrega_pedido_id_fkey', 'pedido_id', 'pedidos', true>,
          Relacion<'pedidos_entrega_sucursal_id_fkey', 'sucursal_id', 'sucursales'>,
        ]
      >
      pedidos_financiero: Tabla<
        PedidoFinanciero,
        'pedido_id',
        [Relacion<'pedidos_financiero_pedido_id_fkey', 'pedido_id', 'pedidos', true>],
        'saldo_pendiente' | 'anticipo_pagado'
      >
      pagos_pedido: Tabla<
        PagoPedido,
        'pedido_id' | 'monto' | 'metodo_pago',
        [
          Relacion<'pagos_pedido_pedido_id_fkey', 'pedido_id', 'pedidos'>,
          Relacion<'pagos_pedido_recibido_por_fkey', 'recibido_por', 'perfiles_usuarios'>,
        ]
      >
      partidas_pedido: Tabla<
        PartidaPedido,
        'pedido_id' | 'tipo_producto' | 'servicio' | 'estacion_asignada' | 'origen_mercancia',
        [
          Relacion<'partidas_pedido_pedido_id_fkey', 'pedido_id', 'pedidos'>,
          Relacion<'partidas_pedido_operario_asignado_id_fkey', 'operario_asignado_id', 'perfiles_usuarios'>,
        ]
      >
      partidas_precios: Tabla<
        PartidaPrecio,
        'partida_id',
        [Relacion<'partidas_precios_partida_id_fkey', 'partida_id', 'partidas_pedido', true>]
      >
      ubicaciones_partida: Tabla<
        UbicacionPartida,
        'partida_id' | 'ubicacion',
        [
          Relacion<'ubicaciones_partida_partida_id_fkey', 'partida_id', 'partidas_pedido'>,
          Relacion<'ubicaciones_partida_diseno_id_fkey', 'diseno_id', 'disenos_boveda'>,
          Relacion<'ubicaciones_partida_version_diseno_id_fkey', 'version_diseno_id', 'versiones_diseno'>,
        ]
      >
      ubicaciones_precios: Tabla<
        UbicacionPrecio,
        'ubicacion_id' | 'precio',
        [Relacion<'ubicaciones_precios_ubicacion_id_fkey', 'ubicacion_id', 'ubicaciones_partida', true>]
      >
      catalogo_fotos: Tabla<
        FotoCatalogo,
        'nombre' | 'tipo_producto' | 'foto_path' | 'subido_por',
        [Relacion<'catalogo_fotos_subido_por_fkey', 'subido_por', 'perfiles_usuarios'>]
      >
      bitacora_actividad: Tabla<
        BitacoraActividad,
        'tipo_evento',
        [
          Relacion<'bitacora_actividad_pedido_id_fkey', 'pedido_id', 'pedidos'>,
          Relacion<'bitacora_actividad_usuario_id_fkey', 'usuario_id', 'perfiles_usuarios'>,
        ]
      >
      solicitudes_cambio: Tabla<
        SolicitudCambio,
        'pedido_id' | 'descripcion_cambio',
        [
          Relacion<'solicitudes_cambio_pedido_id_fkey', 'pedido_id', 'pedidos'>,
          Relacion<'solicitudes_cambio_solicitado_por_fkey', 'solicitado_por', 'perfiles_usuarios'>,
          Relacion<'solicitudes_cambio_revisado_por_fkey', 'revisado_por', 'perfiles_usuarios'>,
        ]
      >
      notificaciones: Tabla<
        Notificacion,
        'usuario_id' | 'tipo' | 'titulo' | 'mensaje',
        [Relacion<'notificaciones_usuario_id_fkey', 'usuario_id', 'perfiles_usuarios'>]
      >
    }
    Views: { [_ in never]: never }
    Functions: {
      marcar_version_vigente: { Args: { p_version_id: string }; Returns: undefined }
      /** admin y encargado. Borrado lógico de una versión no vigente. */
      eliminar_version_diseno: { Args: { p_version_id: string }; Returns: undefined }
      /** Todos menos tienda. Cuenta también las eliminadas, que conservan su número. */
      siguiente_version_diseno: { Args: { p_diseno_id: string }; Returns: number }
      /** Cuenta las piezas: mueve el semáforo, lo anota en la bitácora y empieza el trabajo. */
      contar_piezas_taller: { Args: { p_partida_id: string; p_faltan: Record<string, number> }; Returns: undefined }
      /** `true` marca y `null` desmarca un bordado o un nombre. */
      guardar_avance_taller: { Args: { p_partida_id: string; p_cambios: Record<string, true | null> }; Returns: undefined }
      /** Entrar o salir de un pedido. El operario solo por sí mismo. */
      participar_en_pedido: { Args: { p_pedido_id: string; p_participa: boolean; p_usuario_id?: string }; Returns: undefined }
      /** admin, encargado y tienda. `p_antes` es la que se veía en pantalla. */
      poner_fecha_entrega: { Args: { p_pedido_id: string; p_antes: string | null; p_fecha: string }; Returns: undefined }
      /** admin, encargado y tienda, si nadie ha empezado el pedido. El encargado no manda precios. */
      agregar_producto: {
        Args: {
          p_pedido_id: string
          p_partida: Omit<Database['public']['Tables']['partidas_pedido']['Insert'], 'pedido_id'>
          p_ubicaciones: Omit<Database['public']['Tables']['ubicaciones_partida']['Insert'], 'partida_id'>[]
          p_precios?: {
            prenda: number | null
            nombre: number | null
            ponchado: number | null
            ubicaciones: { id: string; precio: number | null }[]
          }
        }
        Returns: undefined
      }
      /** Mismos permisos. Borrado lógico; no deja el pedido sin productos. */
      quitar_producto: { Args: { p_partida_id: string }; Returns: undefined }
      /** admin; tienda solo cancelados y sin abonos. Borrado lógico. */
      eliminar_pedido: { Args: { p_pedido_id: string }; Returns: undefined }
      /** admin, encargado y tienda. Solo desde `listo_entrega`. */
      entregar_pedido: { Args: { p_pedido_id: string }; Returns: undefined }
      /** admin, encargado y operario. Por qué está en pausa; `null` si no lo está. */
      motivo_pausa: { Args: { p_partida_id: string }; Returns: string | null }
      /** Todos menos tienda. Avisa a tienda y admin; solo pausa si se pide. */
      pendiente_por: { Args: { p_partida_id: string; p_motivo: string; p_pausar: boolean }; Returns: undefined }
      /** Todos menos tienda. `p_version_id`, `p_orden` y `p_color` son lo que se veía en pantalla. */
      completar_codigo_madeira: {
        Args: { p_partida_id: string; p_version_id: string; p_orden: number; p_color: string; p_codigo: string }
        Returns: undefined
      }
      /** Solo admin. `null`: ya no hace falta. */
      pedir_revision: { Args: { p_partida_id: string; p_revision: Revision | null }; Returns: undefined }
      /** admin y tienda, con el pedido ya en producción. Devuelve el id de la solicitud. */
      solicitar_cambio: { Args: { p_pedido_id: string; p_descripcion: string }; Returns: string }
      /** admin y encargado. Devuelve la versión en que queda la orden. */
      resolver_solicitud_cambio: {
        Args: { p_solicitud_id: string; p_aceptar: boolean; p_motivo?: string }
        Returns: number
      }
      /**
       * Guarda cantidades, ubicaciones, nombres y marca juntos, recalcula importes y deja
       * el antes y después en la bitácora.
       */
      editar_producto: {
        Args: {
          p_partida_id: string
          p_antes: Especificacion
          p_matriz: MatrizTallasColores
          p_ubicaciones: Especificacion['ubicaciones']
          p_nombres_antes: NombreLista[] | null
          p_nombres: NombreLista[]
          p_solicitudes?: string[]
          p_marca_antes?: string | null
          /** `null`: no se toca. Vacía: se quita. */
          p_marca?: string | null
          p_esperados_antes?: number | null
          /** `null`: no se toca. 0: ya no hay lista pendiente. */
          p_esperados?: number | null
          p_modelo_antes?: string | null
          /** `null`: no se toca. Vacío: se quita. */
          p_modelo?: string | null
        }
        Returns: { version: number }
      }
      /** admin y tienda. La base calcula los importes; una parte sin precio va en `null`. */
      guardar_precios: {
        Args: {
          p_pedido_id: string
          p_partidas: {
            id: string
            prenda: number | null
            nombre: number | null
            ponchado: number | null
            ubicaciones: { id: string; precio: number | null }[]
          }[]
          p_tasa: number
          p_anticipo: number
        }
        Returns: undefined
      }
      /** admin y encargado. Marca el diseño como enviado; `reenvio` si ya se estaba esperando. */
      enviar_a_ponchador: { Args: { p_ubicacion_id: string; p_tela: string }; Returns: { fecha: string; reenvio: boolean } }
      /** Solo admin. */
      correos_usuarios: { Args: never; Returns: { id: string; correo: string }[] }
      rol_actual: { Args: never; Returns: Rol | null }
      usuario_activo: { Args: never; Returns: boolean }
      /** Renombra un tag en todos sus diseños; sin `p_nuevo` lo quita. Devuelve cuántos cambiaron. */
      cambiar_tag: { Args: { p_tag: string; p_nuevo?: string }; Returns: number }
      /** Diseños que detienen un pedido aprobado, en el orden en que urgen, y qué les falta. Sin datos del pedido. */
      disenos_por_ponchar: {
        Args: Record<string, never>
        Returns: { diseno_id: string; urgente: boolean; falta: 'archivo' | 'prueba' | 'cliente' }[]
      }
      /** Por probar: admin y operario. Esperando al cliente: admin y tienda. */
      aprobar_prueba_ponchado: { Args: { p_version_id: string }; Returns: undefined }
      /** admin y operario. Avisa a tienda y admin. */
      pedir_aprobacion_prueba: { Args: { p_version_id: string; p_nota?: string }; Returns: undefined }
      /** Todos menos tienda. Lo que Taller puede adelantar antes de empezar: nada del cliente ni de dinero. */
      pedidos_por_preparar: {
        Args: Record<string, never>
        Returns: {
          id: string
          folio: string
          prioridad: Prioridad
          fecha_compromiso: string | null
          productos: Pick<PartidaPedido, 'tipo_producto' | 'marca' | 'modelo' | 'servicio' | 'cantidad_total_piezas'>[]
          disenos: {
            id: string
            nombre: string
            imagen: string | null
            fase: 'sin_archivo' | 'por_probar' | 'esperando_cliente' | 'listo'
            version_vigente_id: string | null
          }[]
          faltas_tienda: ('anticipo' | 'productos' | 'diseno' | 'piezas' | 'nombres')[]
        }[]
      }
      /** Todos menos tienda. Lo agendado que todavía no llega al taller, sin decir qué pedidos son. */
      carga_por_preparar: { Args: Record<string, never>; Returns: { fecha_compromiso: string; piezas: number }[] }
      /** Todos menos tienda. Solo la primera fecha, si no falta nada de tienda; avisa a tienda y admin. */
      fijar_fecha_taller: { Args: { p_pedido_id: string; p_fecha: string }; Returns: undefined }
      /** Clientes activos para la bóveda: solo nombre y empresa. Es lo que usa el operario. */
      clientes_de_boveda: {
        Args: never
        Returns: { id: string; nombre_contacto: string | null; nombre_empresa: string | null; es_taller: boolean }[]
      }
      /** Nombre y empresa de los pedidos asignados al operario. */
      clientes_de_mis_partidas: {
        Args: never
        Returns: {
          pedido_id: string
          cliente_id: string
          nombre_contacto: string | null
          nombre_empresa: string | null
        }[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
