import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Building2,
  Headphones,
  MapPin,
  Monitor,
  Mouse,
  Phone,
  Printer,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AdminCargadorItem,
  AdminEquipoItem,
  AdminMonitorItem,
  CargadorItem,
  CasoExterno,
  Impresora,
  MonitorItem,
  PcAveriaItem,
  PerifericoAveriaItem,
  TelefonoFijo,
} from '../types/inventory';
import { ESTADO_CONDICION_LABELS, normalizeEstadoCondicion } from '../lib/condicionLogic';
import { EstadoCondicionBadge } from './EstadoCondicionControls';

interface CommandSearchDialogProps {
  open: boolean;
  onClose: () => void;
  adminEquipos: AdminEquipoItem[];
  adminMonitores: AdminMonitorItem[];
  adminCargadores: AdminCargadorItem[];
  soporteExterno: CasoExterno[];
  monitores: MonitorItem[];
  pcsAveria: PcAveriaItem[];
  perifericos: PerifericoAveriaItem[];
  cargadores: CargadorItem[];
  impresoras: Impresora[];
  telefonos: TelefonoFijo[];
  onSelectAdminEquipo: (item: AdminEquipoItem) => void;
  onSelectAdminMonitor: (item: AdminMonitorItem) => void;
  onSelectAdminCargador: (item: AdminCargadorItem) => void;
  onSelectSoporteExterno: () => void;
  onSelectMonitor: () => void;
  onSelectPcAveria: () => void;
  onSelectPeriferico: () => void;
  onSelectCargador: () => void;
  onSelectImpresora: (imp: Impresora) => void;
  onSelectTelefono: (tel: TelefonoFijo) => void;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function CommandSearchDialog({
  open,
  onClose,
  adminEquipos,
  adminMonitores,
  adminCargadores,
  soporteExterno,
  monitores,
  pcsAveria,
  perifericos,
  cargadores,
  impresoras,
  telefonos,
  onSelectAdminEquipo,
  onSelectAdminMonitor,
  onSelectAdminCargador,
  onSelectSoporteExterno,
  onSelectMonitor,
  onSelectPcAveria,
  onSelectPeriferico,
  onSelectCargador,
  onSelectImpresora,
  onSelectTelefono,
}: CommandSearchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const matches = useMemo(() => {
    const tokens = normalizeStr(query).split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      return {
        adminEquipos: adminEquipos.slice(0, 5),
        adminMonitores: adminMonitores.slice(0, 4),
        adminCargadores: adminCargadores.slice(0, 4),
        soporteExterno: soporteExterno.slice(0, 5),
        monitores: monitores.slice(0, 4),
        pcsAveria: pcsAveria.slice(0, 4),
        perifericos: perifericos.slice(0, 4),
        cargadores: cargadores.slice(0, 4),
        impresoras: impresoras.slice(0, 4),
        telefonos: telefonos.slice(0, 3),
      };
    }

    const adminMatches = adminEquipos
      .filter((a) => {
        const hay = normalizeStr(
          [
            a.tipo,
            a.modelo,
            a.serial_cpu,
            a.serial_monitor,
            a.serial_cargador,
            a.responsable,
            a.agrupacion,
            a.piso,
            a.observacion,
            a.cmdb,
            a.otro_responsable,
          ]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 10);

    const adminMonMatches = adminMonitores
      .filter((m) => {
        const hay = normalizeStr(
          [m.serial, m.responsable, m.piso, m.observacion, m.cmdb].filter(Boolean).join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const adminCarMatches = adminCargadores
      .filter((c) => {
        const hay = normalizeStr(
          [c.serial, c.responsable, c.piso, c.observacion, c.cmdb].filter(Boolean).join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const carMatches = cargadores
      .filter((c) => {
        const hay = normalizeStr(
          [
            c.identificacion,
            c.serial,
            c.responsable,
            ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(c.estado)],
            c.detalle_estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const perMatches = perifericos
      .filter((p) => {
        const hay = normalizeStr(
          [
            p.tipo,
            p.serial,
            p.modelo,
            p.responsable,
            ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(p.estado)],
            p.detalle_estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const monMatches = monitores
      .filter((m) => {
        const hay = normalizeStr(
          [
            m.serial,
            m.responsable,
            m.identificacion,
            ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(m.estado)],
            m.detalle_estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const pcMatches = pcsAveria
      .filter((p) => {
        const hay = normalizeStr(
          [
            p.identificacion,
            p.serial_pc,
            p.marca_modelo,
            p.serial_cargador,
            p.responsable,
            ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(p.estado)],
            p.detalle_estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const extMatches = soporteExterno
      .filter((c) => {
        const hay = normalizeStr(
          [c.caso, c.cliente, c.ciudad, c.direccion, c.asignado_a, c.celular, c.cc, c.observaciones]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 10);

    const impMatches = impresoras
      .filter((i) => {
        const hay = normalizeStr(
          [i.serial, i.marca_modelo, i.codigo_referencia, i.ip, i.piso, i.ubicacion_nota]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 8);

    const telMatches = telefonos
      .filter((t) => {
        const hay = normalizeStr([t.modelo, t.ubicacion, t.observacion].filter(Boolean).join(' '));
        return tokens.every((tk) => hay.includes(tk));
      })
      .slice(0, 5);

    return {
      adminEquipos: adminMatches,
      adminMonitores: adminMonMatches,
      adminCargadores: adminCarMatches,
      soporteExterno: extMatches,
      monitores: monMatches,
      pcsAveria: pcMatches,
      perifericos: perMatches,
      cargadores: carMatches,
      impresoras: impMatches,
      telefonos: telMatches,
    };
  }, [
    query,
    adminEquipos,
    adminMonitores,
    adminCargadores,
    soporteExterno,
    monitores,
    pcsAveria,
    perifericos,
    cargadores,
    impresoras,
    telefonos,
  ]);

  const totalMatches =
    matches.adminEquipos.length +
    matches.adminMonitores.length +
    matches.adminCargadores.length +
    matches.soporteExterno.length +
    matches.monitores.length +
    matches.pcsAveria.length +
    matches.perifericos.length +
    matches.cargadores.length +
    matches.impresoras.length +
    matches.telefonos.length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cmd-search-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto mt-16 w-[min(660px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
        <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
        <h1 id="cmd-search-title" className="sr-only">
          Búsqueda rápida
        </h1>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar caso, cliente, ciudad, celular, impresora, IP o teléfono..."
          className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <kbd className="hidden sm:inline-block rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
          ESC
        </kbd>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar búsqueda"
          className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
        {totalMatches === 0 && (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No se encontraron resultados para{' '}
            <span className="font-semibold text-slate-700">“{query}”</span>.
          </div>
        )}

        {matches.adminEquipos.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Edificio Administrativo y Municipios ({matches.adminEquipos.length})
            </div>
            {matches.adminEquipos.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectAdminEquipo(a);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {a.sede === 'municipios_atlantico' ? (
                    <MapPin className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Building2 className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                      {[a.serial_cpu, a.serial_monitor, a.modelo].filter(Boolean).join(' · ') ||
                        a.responsable ||
                        'Sin serial'}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[
                        a.responsable,
                        a.sede === 'municipios_atlantico'
                          ? a.agrupacion
                          : a.piso
                            ? `Piso ${a.piso}`
                            : 'Edificio Admin.',
                        a.observacion,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                  {a.sede === 'municipios_atlantico' ? 'Municipio' : 'Edificio'}
                </span>
              </button>
            ))}
          </div>
        )}

        {matches.adminMonitores.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Monitores · Administrativo ({matches.adminMonitores.length})
            </div>
            {matches.adminMonitores.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectAdminMonitor(m);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Monitor className="w-4 h-4 text-violet-600 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                      {m.serial}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[m.responsable, m.piso ? `Piso ${m.piso}` : null, m.observacion]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 shrink-0">
                  Monitor
                </span>
              </button>
            ))}
          </div>
        )}

        {matches.adminCargadores.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cargadores · Administrativo ({matches.adminCargadores.length})
            </div>
            {matches.adminCargadores.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectAdminCargador(c);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <BatteryCharging className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                      {c.serial}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[c.responsable, c.piso ? `Piso ${c.piso}` : null, c.observacion]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 shrink-0">
                  Cargador
                </span>
              </button>
            ))}
          </div>
        )}

        {matches.soporteExterno.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Soporte Externo ({matches.soporteExterno.length})
            </div>
            {matches.soporteExterno.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectSoporteExterno();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Headphones className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {c.caso} {c.cliente ? `· ${c.cliente}` : ''}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[c.ciudad, c.celular, c.observaciones].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                  {c.estado}
                </span>
              </button>
            ))}
          </div>
        )}

        {matches.monitores.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Monitores en Avería ({matches.monitores.length})
            </div>
            {matches.monitores.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectMonitor();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Monitor className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {m.serial}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[m.responsable, m.identificacion ? `ID: ${m.identificacion}` : null, m.detalle_estado]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <EstadoCondicionBadge estado={m.estado} detalle={m.detalle_estado} compact />
              </button>
            ))}
          </div>
        )}

        {matches.pcsAveria.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              PC en Avería ({matches.pcsAveria.length})
            </div>
            {matches.pcsAveria.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectPcAveria();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Wrench className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {p.serial_pc} {p.marca_modelo ? `· ${p.marca_modelo}` : ''}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[p.responsable, p.serial_cargador ? `Carg: ${p.serial_cargador}` : null, p.detalle_estado]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <EstadoCondicionBadge estado={p.estado} detalle={p.detalle_estado} compact />
              </button>
            ))}
          </div>
        )}

        {matches.perifericos.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Mouse y Teclado ({matches.perifericos.length})
            </div>
            {matches.perifericos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectPeriferico();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mouse className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {p.tipo} · {p.serial}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[p.modelo, p.responsable, p.detalle_estado].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <EstadoCondicionBadge estado={p.estado} detalle={p.detalle_estado} compact />
              </button>
            ))}
          </div>
        )}

        {matches.cargadores.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cargadores ({matches.cargadores.length})
            </div>
            {matches.cargadores.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectCargador();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BatteryCharging className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {c.identificacion ? `#${c.identificacion} · ` : ''}
                      {c.serial}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {[c.responsable, c.detalle_estado].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <EstadoCondicionBadge estado={c.estado} detalle={c.detalle_estado} compact />
              </button>
            ))}
          </div>
        )}

        {matches.impresoras.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Impresoras ({matches.impresoras.length})
            </div>
            {matches.impresoras.map((imp) => (
              <button
                key={imp.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectImpresora(imp);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Printer className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {imp.serial} · {imp.ip ?? 'Sin IP'}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {imp.marca_modelo} · Piso {imp.piso ?? '-'}
                      {imp.ubicacion_nota ? ` (${imp.ubicacion_nota})` : ''}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {matches.telefonos.length > 0 && (
          <div className="p-2">
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Teléfonos Fijos ({matches.telefonos.length})
            </div>
            {matches.telefonos.map((tel) => (
              <button
                key={tel.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectTelefono(tel);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-slate-900">Modelo {tel.modelo}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-700">
                  {tel.cantidad} uds
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
