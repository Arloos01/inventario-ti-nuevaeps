export type SedeEquipo =
  | 'edificio_administrativo'
  | 'municipios_atlantico'
  | 'solo_averia';

export type TipoEquipo = 'Escritorio' | 'Portatil' | 'Pantalla';

export type EstadoEquipo =
  | 'ok'
  | 'pendiente_cmdb'
  | 'cambio_responsable'
  | 'bodega'
  | 'prestamo'
  | 'averiado'
  | 'sin_equipo'
  | 'pendiente'
  | 'baja';

export type EstadoAveria =
  | 'reportado'
  | 'en_bodega'
  | 'en_garantia'
  | 'resuelto'
  | 'baja';

export interface Equipo {
  id: string;
  sede: SedeEquipo;
  agrupacion: string;
  piso: string | null;
  tipo: TipoEquipo;
  modelo: string | null;
  serial_cpu: string | null;
  serial_monitor: string | null;
  serial_cargador: string | null;
  estado: EstadoEquipo;
  responsable_actual: string | null;
  responsable_cmdb: string | null;
  otro_responsable: string | null;
  observacion: string | null;
  en_bodega: boolean;
  es_averia: boolean;
  inconsistencia_cargador: string | null;
  serial_mouse: string | null;
  inconsistencia_mouse: string | null;
  bolso: string | null;
  estado_averia: EstadoAveria | null;
  origen_excel: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type EquipoInput = Omit<
  Equipo,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type EstadoImpresora = 'activa' | 'mantenimiento' | 'averiada' | 'bodega';

export interface Impresora {
  id: string;
  serial: string;
  marca_modelo: string;
  codigo_referencia: string | null;
  ip: string | null;
  piso: string | null;
  ubicacion_nota: string | null;
  estado: EstadoImpresora;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type ImpresoraInput = Omit<
  Impresora,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export interface TelefonoFijo {
  id: string;
  modelo: string;
  cantidad: number;
  ubicacion: string | null;
  observacion: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type TelefonoFijoInput = Omit<
  TelefonoFijo,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type HistorialTabla =
  | 'equipos'
  | 'impresoras'
  | 'telefonos_fijos'
  | 'monitores'
  | 'pc_averia'
  | 'perifericos_averia'
  | 'cargadores_averia'
  | 'casos_externos'
  | 'admin_equipos'
  | 'admin_monitores'
  | 'admin_cargadores'
  | 'componente_grupos';

export interface HistorialCambio {
  id: number;
  tabla: HistorialTabla;
  registro_id: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  resumen: string | null;
  campos_modificados: string[] | null;
  datos_anteriores: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
  usuario_id: string | null;
  usuario_email: string | null;
  created_at: string;
}

export type AnomalyKind =
  | 'duplicate_cpu'
  | 'duplicate_monitor'
  | 'cpu_equals_monitor'
  | 'serial_in_model';

export interface AnomalyInfo {
  kind: AnomalyKind;
  message: string;
}

export interface KpiSummary {
  activos: number;
  ok: number;
  pendienteCmdb: number;
  averiasActivas: number;
  sinEquipo: number;
  alertas: number;
  bajas: number;
}

export interface AveriaDetails {
  estado_averia?: EstadoAveria;
  serial_cargador?: string | null;
  inconsistencia_cargador?: string | null;
  serial_mouse?: string | null;
  inconsistencia_mouse?: string | null;
  bolso?: string | null;
  observacion?: string | null;
}

export type ResolveDestination =
  | { action: 'move_edificio'; piso: string }
  | { action: 'move_municipio'; agrupacion: string }
  | { action: 'archive_resuelta' }
  | { action: 'keep_current' };

export interface CmdbActivo {
  id: string;
  serial: string;
  cmdb_id: string | null;
  categoria: string | null;
  marca: string | null;
  modelo: string | null;
  nombre_ci: string | null;
  monitor: string | null;
  nombre_pc: string | null;
  contrato: string | null;
  estado: string | null;
  cedula: string | null;
  responsable: string | null;
  cargo: string | null;
  ciudad: string | null;
  agrupacion: string | null;
  direccion: string | null;
  piso: string | null;
  perfil_ci: string | null;
  mac: string | null;
  version_so: string | null;
  arquitectura: string | null;
  procesador: string | null;
  ram: string | null;
  disco_duro: string | null;
  version_office: string | null;
  departamento: string | null;
  regional: string | null;
  sede: string | null;
  vicepresidencia: string | null;
  gerencia: string | null;
  correo: string | null;
  regimen: string | null;
  ultima_modificacion: string | null;
  estado_general: string | null;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type CmdbActivoInput = Omit<
  CmdbActivo,
  'id' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export interface CmdbStats {
  total: number;
  produccion: number;
  regional_norte: number;
  bodega_averia: number;
  bodega_disponible: number;
  hurto: number;
  ultima_actualizacion: string | null;
  regionales: string[];
  estados: string[];
}

export type CmdbValidationStatus = 'match' | 'mismatch' | 'alert' | 'not_found' | 'no_serial';

export interface CmdbDiffItem {
  field: 'responsable' | 'monitor' | 'estado_cmdb' | 'agrupacion';
  label: string;
  localValue: string | null;
  cmdbValue: string | null;
  severity: 'warning' | 'critical';
}

export interface CmdbValidationResult {
  status: CmdbValidationStatus;
  matchedBy: 'serial_cpu' | 'serial_monitor' | null;
  cmdb: CmdbActivo | null;
  diffs: CmdbDiffItem[];
}

export interface CasoSoporte {
  id: string;
  numero_caso: string;
  estado: string;
  caso_asignado: string | null;
  asignado_a: string | null;
  fecha_caso: string | null;
  fecha_asignacion: string | null;
  solucion: string | null;
  observaciones: string | null;
  orden: number;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type CasoSoporteInput = Omit<
  CasoSoporte,
  'id' | 'orden' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type CategoriaCasoExterno = 'soporte_externo' | 'tablet';

export interface CasoExterno {
  id: string;
  categoria: CategoriaCasoExterno;
  caso: string;
  cliente: string | null;
  ciudad: string | null;
  direccion: string | null;
  asignado_a: string | null;
  celular: string | null;
  cc: string | null;
  observaciones: string | null;
  estado: string;
  orden: number;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type CasoExternoInput = Omit<
  CasoExterno,
  'id' | 'orden' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type EstadoCondicion = 'FUNCIONAL' | 'FUNCIONAL_CON_DETALLE' | 'DANADO';

export interface MonitorItem {
  id: string;
  serial: string;
  responsable: string | null;
  identificacion: string | null;
  estado: EstadoCondicion;
  detalle_estado: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type MonitorInput = Omit<
  MonitorItem,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export interface PcAveriaItem {
  id: string;
  identificacion: string | null;
  serial_pc: string;
  marca_modelo: string | null;
  serial_cargador: string | null;
  responsable: string | null;
  estado: EstadoCondicion;
  detalle_estado: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type PcAveriaInput = Omit<
  PcAveriaItem,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type TipoPeriferico = 'Mouse' | 'Teclado';

export interface PerifericoAveriaItem {
  id: string;
  tipo: TipoPeriferico;
  serial: string;
  modelo: string | null;
  responsable: string | null;
  estado: EstadoCondicion;
  detalle_estado: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type PerifericoAveriaInput = Omit<
  PerifericoAveriaItem,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export interface CargadorItem {
  id: string;
  identificacion: string | null;
  serial: string;
  responsable: string | null;
  estado: EstadoCondicion;
  detalle_estado: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type CargadorInput = Omit<
  CargadorItem,
  'id' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type TipoComponenteRelacion = 'pc' | 'monitor' | 'periferico' | 'cargador';

export interface ComponenteGrupoRow {
  id: string;
  grupo_id: string;
  tipo: TipoComponenteRelacion;
  item_id: string;
  created_at: string;
}

export interface ComponenteRef {
  tipo: TipoComponenteRelacion;
  id: string;
  etiquetaTipo: 'PC' | 'Monitor' | 'Mouse' | 'Teclado' | 'Cargador';
  serial: string;
  detalle: string | null;
  estado: EstadoCondicion;
  detalleEstado: string | null;
}

export type AppArea = 'home' | 'administrativo' | 'bodega';

export type AdminSede = 'edificio_administrativo' | 'municipios_atlantico';

export type AdminTab = 'admin_edificio' | 'admin_monitores' | 'admin_cargadores' | 'admin_municipios';

export interface AdminMonitorItem {
  id: string;
  serial: string;
  responsable: string | null;
  piso: string | null;
  observacion: string | null;
  cmdb: string | null;
  pc_id: string | null;
  orden: number;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type AdminMonitorInput = Omit<
  AdminMonitorItem,
  'id' | 'orden' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type AdminCargadorItem = AdminMonitorItem;
export type AdminCargadorInput = AdminMonitorInput;

export interface AdminEquipoItem {
  id: string;
  sede: AdminSede;
  tipo: string | null;
  modelo: string | null;
  serial_cpu: string | null;
  serial_monitor: string | null;
  serial_cargador: string | null;
  responsable: string | null;
  agrupacion: string | null;
  piso: string | null;
  observacion: string | null;
  cmdb: string | null;
  otro_responsable: string | null;
  orden: number;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

export type AdminEquipoInput = Omit<
  AdminEquipoItem,
  'id' | 'orden' | 'created_at' | 'updated_at' | 'updated_by' | 'updated_by_email'
>;

export type ActiveTab =
  | 'todos'
  | 'edificio'
  | 'municipios'
  | 'averias'
  | 'cmdb'
  | 'casos'
  | 'soporte_externo'
  | 'tablet'
  | 'monitores'
  | 'pc_averia'
  | 'perifericos'
  | 'cargadores'
  | 'impresoras'
  | 'telefonos'
  | 'historial';
