import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  ChevronRight,
  Download,
  Headphones,
  History,
  LogOut,
  MapPin,
  Monitor,
  MonitorCheck,
  Moon,
  Mouse,
  PanelLeftClose,
  PanelLeftOpen,
  PcCase,
  Phone,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Sun,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import type { ActiveTab, AdminTab, AppArea } from '../types/inventory';

interface AppShellProps {
  area: AppArea;
  onSelectArea: (area: AppArea) => void;
  onGoHome: () => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  adminTab: AdminTab;
  onSelectAdminTab: (tab: AdminTab) => void;
  adminCounts: {
    edificio: number;
    monitores: number;
    cargadores: number;
    municipios: number;
  };
  counts: {
    soporte_externo: number;
    monitores: number;
    pc_averia: number;
    perifericos: number;
    cargadores: number;
    impresoras: number;
    telefonos: number;
  };
  userEmail: string;
  realtimeConnected: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenScanner: () => void;
  onOpenHistorial: () => void;
  historialCount: number;
  onCreateNew: () => void;
  onExportCurrent: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

interface NavEntry {
  id: ActiveTab;
  label: string;
  icon: typeof Headphones;
  badge: number;
}

const DOCK_STORAGE_KEY = 'inventario-ti-dock-collapsed';

function getInitialDockCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getUserInitials(email: string): string {
  const local = (email.split('@')[0] ?? 'TI').replace(/[^a-zA-Z0-9]/g, '');
  return (local.slice(0, 2) || 'TI').toUpperCase();
}

export function AppShell({
  area,
  onGoHome,
  activeTab,
  onSelectTab,
  adminTab,
  onSelectAdminTab,
  adminCounts,
  counts,
  userEmail,
  realtimeConnected,
  isDark,
  onToggleTheme,
  onOpenSearch,
  onOpenScanner,
  onOpenHistorial,
  historialCount,
  onCreateNew,
  onExportCurrent,
  onSignOut,
  children,
}: AppShellProps) {
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(getInitialDockCollapsed);

  useEffect(() => {
    try {
      window.localStorage.setItem(DOCK_STORAGE_KEY, dockCollapsed ? '1' : '0');
    } catch {
      // Ignore storage write errors
    }
  }, [dockCollapsed]);

  const equiposNavItems: NavEntry[] = [
    { id: 'monitores', label: 'Monitores', icon: Monitor, badge: counts.monitores },
    { id: 'pc_averia', label: 'PC', icon: Wrench, badge: counts.pc_averia },
    { id: 'perifericos', label: 'Mouse y Teclado', icon: Mouse, badge: counts.perifericos },
    { id: 'cargadores', label: 'Cargadores', icon: BatteryCharging, badge: counts.cargadores },
  ];

  const otrosNavItems: NavEntry[] = [
    { id: 'impresoras', label: 'Impresoras', icon: Printer, badge: counts.impresoras },
    { id: 'telefonos', label: 'Teléfonos Fijos', icon: Phone, badge: counts.telefonos },
    {
      id: 'soporte_externo',
      label: 'Soporte Externo',
      icon: Headphones,
      badge: counts.soporte_externo,
    },
  ];

  const allBodegaNav = [...equiposNavItems, ...otrosNavItems];

  const createLabelMap: Partial<Record<ActiveTab, string>> = {
    soporte_externo: 'Nuevo soporte ext.',
    monitores: 'Nuevo monitor',
    pc_averia: 'Nuevo PC',
    perifericos: 'Nuevo mouse/teclado',
    cargadores: 'Nuevo cargador',
    impresoras: 'Nueva impresora',
    telefonos: 'Nuevo teléfono',
  };
  const createLabel =
    area === 'administrativo'
      ? adminTab === 'admin_municipios'
        ? 'Nuevo registro'
        : adminTab === 'admin_monitores'
          ? 'Nuevo monitor'
          : adminTab === 'admin_cargadores'
            ? 'Nuevo cargador'
            : 'Nuevo PC'
      : createLabelMap[activeTab] ?? 'Nuevo registro';

  const activeNavLabel =
    area === 'administrativo'
      ? adminTab === 'admin_municipios'
        ? 'Municipios Atlántico'
        : adminTab === 'admin_monitores'
          ? 'Monitores'
          : adminTab === 'admin_cargadores'
            ? 'Cargadores'
            : 'PC'
      : allBodegaNav.find((item) => item.id === activeTab)?.label ?? 'Bodega';

  const adminEquiposNav: Array<{
    id: AdminTab;
    label: string;
    icon: typeof PcCase;
    badge: number;
  }> = [
    {
      id: 'admin_edificio',
      label: 'PC',
      icon: PcCase,
      badge: adminCounts.edificio,
    },
    {
      id: 'admin_monitores',
      label: 'Monitores',
      icon: Monitor,
      badge: adminCounts.monitores,
    },
    {
      id: 'admin_cargadores',
      label: 'Cargadores',
      icon: BatteryCharging,
      badge: adminCounts.cargadores,
    },
  ];

  const adminSedesNav: Array<{
    id: AdminTab;
    label: string;
    icon: typeof MapPin;
    badge: number;
  }> = [
    {
      id: 'admin_municipios',
      label: 'Municipios Atlántico',
      icon: MapPin,
      badge: adminCounts.municipios,
    },
  ];

  const showSidebar = area !== 'home';

  function renderDockNavItem(item: NavEntry) {
    const Icon = item.icon;
    const active = activeTab === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        title={`${item.label} (${item.badge})`}
        aria-label={`${item.label} (${item.badge})`}
        className={`group relative flex items-center rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap ${
          dockCollapsed
            ? 'lg:w-11 lg:h-11 lg:mx-auto lg:p-0 lg:justify-center px-3 py-2 gap-2'
            : 'justify-between gap-2.5 px-3 py-2.5'
        } text-[13px] font-medium ${
          active
            ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`${dockCollapsed ? 'lg:w-[19px] lg:h-[19px]' : ''} w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
              active ? 'text-white' : 'text-slate-500 group-hover:text-sky-600'
            }`}
            aria-hidden="true"
          />
          <span className={dockCollapsed ? 'lg:hidden truncate' : 'truncate'}>{item.label}</span>
        </span>

        <span
          className={`${
            dockCollapsed ? 'lg:hidden' : ''
          } rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shrink-0 ${
            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {item.badge.toLocaleString('es-CO')}
        </span>
      </button>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row app-canvas">
      {/* Option 3: Floating Collapsible Glass Dock Sidebar */}
      {showSidebar && (
        <aside
          className={`surface-card w-full ${
            dockCollapsed ? 'lg:w-[72px]' : 'lg:w-[264px]'
          } shrink-0 flex flex-col bg-white/95 backdrop-blur-xl border-b lg:border border-slate-200/90 lg:rounded-2xl lg:m-3.5 lg:mr-0 lg:sticky lg:top-3.5 lg:h-[calc(100vh-1.75rem)] transition-[width] duration-200 ease-out overflow-hidden z-30`}
        >
          {/* Dock Header: Logo (returns home) + Collapse Toggle */}
          <div
            className={`px-3.5 py-3.5 border-b border-slate-200/80 flex items-center ${
              dockCollapsed ? 'lg:flex-col lg:gap-2.5 justify-between' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={onGoHome}
              title="Ir al inicio"
              className={`group flex items-center gap-2.5 text-left rounded-xl p-1 -m-1 hover:bg-slate-100 transition-colors cursor-pointer min-w-0 ${
                dockCollapsed ? 'lg:justify-center' : ''
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-sky-500 to-blue-600 flex items-center justify-center shadow-md shadow-sky-500/25 group-hover:scale-105 transition-transform shrink-0">
                <MonitorCheck className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className={dockCollapsed ? 'lg:hidden min-w-0' : 'min-w-0'}>
                <div className="text-sm font-bold tracking-tight text-slate-900 truncate">
                  Inventario TI
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                  <span>NUEVA EPS</span>
                  {realtimeConnected ? (
                    <Wifi
                      className="w-3 h-3 text-emerald-500 shrink-0"
                      aria-label="Sincronizado en vivo"
                    />
                  ) : (
                    <WifiOff className="w-3 h-3 text-amber-500 shrink-0" aria-label="Conectando" />
                  )}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              title={dockCollapsed ? 'Expandir menú' : 'Contraer menú'}
              aria-label={dockCollapsed ? 'Expandir menú' : 'Contraer menú'}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            >
              {dockCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <div className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {realtimeConnected ? 'En vivo' : 'Conectando...'}
            </div>
          </div>

          {/* Dock Navigation */}
          <nav
            aria-label="Secciones de Bodega"
            className={`p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto lg:flex-1 ${
              dockCollapsed ? 'lg:items-stretch' : ''
            }`}
          >
            {area === 'bodega' ? (
              <>
                {/* Group 1: Equipos */}
                <div
                  className={`${
                    dockCollapsed ? 'lg:hidden' : 'hidden lg:block'
                  } px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500`}
                >
                  Equipos
                </div>
                <div className={`flex lg:flex-col shrink-0 ${dockCollapsed ? 'lg:gap-2 gap-1' : 'gap-1'}`}>
                  {equiposNavItems.map(renderDockNavItem)}
                </div>

                <div
                  className={`hidden lg:block my-2 border-t border-slate-200/80 ${
                    dockCollapsed ? 'mx-2' : ''
                  }`}
                />

                {/* Group 2: Otros */}
                <div
                  className={`${
                    dockCollapsed ? 'lg:hidden' : 'hidden lg:block'
                  } px-3 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500`}
                >
                  Otros
                </div>
                <div className={`flex lg:flex-col shrink-0 ${dockCollapsed ? 'lg:gap-2 gap-1' : 'gap-1'}`}>
                  {otrosNavItems.map(renderDockNavItem)}
                </div>
              </>
            ) : (
              <>
                <div
                  className={`${
                    dockCollapsed ? 'lg:hidden' : 'hidden lg:block'
                  } px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500`}
                >
                  Equipos
                </div>
                <div
                  className={`flex lg:flex-col shrink-0 ${
                    dockCollapsed ? 'lg:gap-2 gap-1' : 'gap-1'
                  }`}
                >
                  {adminEquiposNav.map((item) => {
                    const Icon = item.icon;
                    const active = adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectAdminTab(item.id)}
                        title={`${item.label} (${item.badge})`}
                        aria-label={`${item.label} (${item.badge})`}
                        className={`group relative flex items-center rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap ${
                          dockCollapsed
                            ? 'lg:w-11 lg:h-11 lg:mx-auto lg:p-0 lg:justify-center px-3 py-2 gap-2'
                            : 'justify-between gap-2.5 px-3 py-2.5'
                        } text-[13px] font-medium ${
                          active
                            ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`${
                              dockCollapsed ? 'lg:w-[19px] lg:h-[19px]' : ''
                            } w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                              active ? 'text-white' : 'text-slate-500 group-hover:text-sky-600'
                            }`}
                            aria-hidden="true"
                          />
                          <span className={dockCollapsed ? 'lg:hidden truncate' : 'truncate'}>
                            {item.label}
                          </span>
                        </span>
                        <span
                          className={`${
                            dockCollapsed ? 'lg:hidden' : ''
                          } rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shrink-0 ${
                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge.toLocaleString('es-CO')}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`hidden lg:block my-2 border-t border-slate-200/80 ${
                    dockCollapsed ? 'mx-2' : ''
                  }`}
                />

                <div
                  className={`${
                    dockCollapsed ? 'lg:hidden' : 'hidden lg:block'
                  } px-3 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500`}
                >
                  Sedes
                </div>
                <div
                  className={`flex lg:flex-col shrink-0 ${
                    dockCollapsed ? 'lg:gap-2 gap-1' : 'gap-1'
                  }`}
                >
                  {adminSedesNav.map((item) => {
                    const Icon = item.icon;
                    const active = adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectAdminTab(item.id)}
                        title={`${item.label} (${item.badge})`}
                        aria-label={`${item.label} (${item.badge})`}
                        className={`group relative flex items-center rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap ${
                          dockCollapsed
                            ? 'lg:w-11 lg:h-11 lg:mx-auto lg:p-0 lg:justify-center px-3 py-2 gap-2'
                            : 'justify-between gap-2.5 px-3 py-2.5'
                        } text-[13px] font-medium ${
                          active
                            ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`${
                              dockCollapsed ? 'lg:w-[19px] lg:h-[19px]' : ''
                            } w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                              active ? 'text-white' : 'text-slate-500 group-hover:text-sky-600'
                            }`}
                            aria-hidden="true"
                          />
                          <span className={dockCollapsed ? 'lg:hidden truncate' : 'truncate'}>
                            {item.label}
                          </span>
                        </span>
                        <span
                          className={`${
                            dockCollapsed ? 'lg:hidden' : ''
                          } rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shrink-0 ${
                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge.toLocaleString('es-CO')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </nav>

          {/* Dock Footer: Back to Inicio + User */}
          <div className="hidden lg:flex flex-col gap-2 border-t border-slate-200/80 p-2.5 bg-slate-50/50">
            <button
              type="button"
              onClick={onGoHome}
              title="Volver al inicio"
              className={`flex items-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer ${
                dockCollapsed ? 'w-11 h-11 mx-auto justify-center p-0' : 'gap-2 px-3 py-2'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span className={dockCollapsed ? 'hidden' : ''}>Volver al inicio</span>
            </button>

            <div
              className={`flex items-center ${
                dockCollapsed ? 'justify-center' : 'justify-between gap-2 px-1'
              }`}
            >
              {!dockCollapsed && (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center text-[10px] font-bold text-sky-700 shrink-0">
                    {getUserInitials(userEmail)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-800 truncate" title={userEmail}>
                      {userEmail}
                    </div>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onSignOut}
                title={`Cerrar sesión (${userEmail})`}
                className="p-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 px-4 sm:px-6 pt-3 pb-0">
          <div className="surface-card bg-white/90 backdrop-blur-xl border border-slate-200/90 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 max-w-[1600px] mx-auto">
            <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
              {area === 'home' ? (
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-md shadow-sky-500/25">
                    <MonitorCheck className="w-5 h-5 text-white" aria-hidden="true" />
                  </div>
                  <div className="hidden sm:block leading-tight">
                    <div className="text-sm font-bold tracking-tight text-slate-900">
                      Inventario TI
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>NUEVA EPS · Atlántico</span>
                      {realtimeConnected && (
                        <span
                          title="Sincronizado en vivo"
                          className="inline-block w-2 h-2 rounded-full bg-emerald-500"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onGoHome}
                    title="Volver al inicio"
                    aria-label="Volver al inicio"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <div className="hidden xl:flex items-center gap-1 text-xs font-medium text-slate-500 pr-1">
                    <span>{area === 'bodega' ? 'Bodega' : 'Administrativo'}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-semibold text-slate-800">{activeNavLabel}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenSearch}
                className="flex items-center justify-between gap-3 w-full sm:max-w-sm rounded-xl border border-slate-300/90 bg-slate-50/80 hover:bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">Buscar serial, equipo, caso, IP...</span>
                </span>
                <kbd className="hidden sm:inline-block rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                  Ctrl+K
                </kbd>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-all active:scale-95 cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenHistorial}
                title="Ver historial completo de cambios"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-all active:scale-95 cursor-pointer"
              >
                <History className="w-4 h-4 text-sky-600" aria-hidden="true" />
                <span className="hidden sm:inline">Historial</span>
                {historialCount > 0 && (
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-slate-600">
                    {historialCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenScanner}
                title="Escanear código QR o de barras con la cámara"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700 transition-all active:scale-95 cursor-pointer"
              >
                <ScanBarcode className="w-4 h-4" aria-hidden="true" />
                Escanear
              </button>

              {area !== 'home' && (
                <>
                  <button
                    type="button"
                    onClick={onExportCurrent}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-all active:scale-95 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Exportar
                  </button>
                  <button
                    type="button"
                    onClick={onCreateNew}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    {createLabel}
                  </button>
                </>
              )}

              {area === 'home' && (
                <span
                  title={userEmail}
                  className="hidden md:inline-block text-xs font-medium text-slate-500 px-2 truncate max-w-[190px]"
                >
                  {userEmail}
                </span>
              )}

              <button
                type="button"
                onClick={onSignOut}
                title="Cerrar sesión"
                className={`${
                  showSidebar ? 'lg:hidden' : ''
                } p-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 cursor-pointer`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:px-6 lg:py-5 space-y-5 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
