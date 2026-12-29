import type { ReactNode } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Building2,
  Download,
  Headphones,
  LogOut,
  Monitor,
  MonitorCheck,
  Moon,
  Mouse,
  Phone,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Sun,
  Warehouse,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import type { ActiveTab, AppArea } from '../types/inventory';

interface AppShellProps {
  area: AppArea;
  onSelectArea: (area: AppArea) => void;
  onGoHome: () => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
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
  onCreateNew: () => void;
  onExportCurrent: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AppShell({
  area,
  onGoHome,
  activeTab,
  onSelectTab,
  counts,
  userEmail,
  realtimeConnected,
  isDark,
  onToggleTheme,
  onOpenSearch,
  onOpenScanner,
  onCreateNew,
  onExportCurrent,
  onSignOut,
  children,
}: AppShellProps) {
  const bodegaNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Headphones;
    badge: number;
  }> = [
    { id: 'monitores', label: 'Monitores en Avería', icon: Monitor, badge: counts.monitores },
    { id: 'pc_averia', label: 'PC en Avería', icon: Wrench, badge: counts.pc_averia },
    { id: 'perifericos', label: 'Mouse y Teclado', icon: Mouse, badge: counts.perifericos },
    { id: 'cargadores', label: 'Cargadores', icon: BatteryCharging, badge: counts.cargadores },
    { id: 'impresoras', label: 'Impresoras', icon: Printer, badge: counts.impresoras },
    { id: 'telefonos', label: 'Teléfonos Fijos', icon: Phone, badge: counts.telefonos },
    {
      id: 'soporte_externo',
      label: 'Soporte Externo',
      icon: Headphones,
      badge: counts.soporte_externo,
    },
  ];

  const createLabelMap: Partial<Record<ActiveTab, string>> = {
    soporte_externo: 'Nuevo soporte ext.',
    monitores: 'Nuevo monitor',
    pc_averia: 'Nuevo PC en avería',
    perifericos: 'Nuevo mouse/teclado',
    cargadores: 'Nuevo cargador',
    impresoras: 'Nueva impresora',
    telefonos: 'Nuevo teléfono',
  };
  const createLabel = createLabelMap[activeTab] ?? 'Nuevo registro';

  const showSidebar = area !== 'home';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-gradient-to-br from-slate-50 via-slate-50 to-sky-50/40">
      {/* Sidebar — only shown once inside a section (Bodega / Edificio Administrativo) */}
      {showSidebar && (
        <aside className="w-full lg:w-64 bg-slate-950 text-slate-100 shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800/80 shadow-xl shadow-slate-950/10">
          <div className="px-4 py-4 border-b border-slate-800/80 flex items-center justify-between lg:block">
            <button
              type="button"
              onClick={onGoHome}
              title="Ir al inicio"
              className="group flex items-center gap-3 w-full text-left rounded-2xl p-1.5 -m-1.5 hover:bg-slate-900/90 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-sky-600 flex items-center justify-center shadow-lg shadow-sky-500/25 group-hover:scale-105 transition-transform shrink-0">
                <MonitorCheck className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-white group-hover:text-sky-200 transition-colors truncate">
                  Inventario TI
                </div>
                <div className="text-[11px] text-slate-400 truncate">NUEVA EPS · Atlántico</div>
              </div>
            </button>

            <div className="lg:mt-3.5 inline-flex items-center gap-1.5 text-[11px] text-slate-400 pl-1">
              {realtimeConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300 font-medium">Sincronizado en vivo</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Conectando...</span>
                </>
              )}
            </div>
          </div>

          <nav
            aria-label="Secciones"
            className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:flex-1"
          >
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap text-sky-300 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 transition-colors cursor-pointer lg:mb-2 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Volver al inicio
            </button>

            {area === 'bodega' ? (
              <>
                <div className="hidden lg:flex items-center gap-1.5 px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  <Warehouse className="w-3 h-3 text-amber-400" aria-hidden="true" />
                  Bodega
                </div>
                {bodegaNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-sky-600 to-sky-500 text-white shadow-md shadow-sky-900/30'
                          : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge.toLocaleString('es-CO')}
                      </span>
                    </button>
                  );
                })}
              </>
            ) : (
              <div className="hidden lg:block px-3 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  <Building2 className="w-3 h-3 text-sky-400" aria-hidden="true" />
                  Edificio Administrativo
                </div>
                <p className="text-xs text-slate-500 pt-1">Sección vacía por ahora</p>
              </div>
            )}
          </nav>

          <div className="hidden lg:flex items-center justify-between gap-2 border-t border-slate-800/80 px-4 py-3.5">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-200 truncate" title={userEmail}>
                {userEmail}
              </div>
              <div className="text-[11px] text-slate-400">Soporte TI</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-[1600px] mx-auto">
            <div className="flex items-center gap-3 flex-1 min-w-[220px]">
              {area === 'home' ? (
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-sky-600 flex items-center justify-center shadow-md shadow-sky-500/20">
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
                <button
                  type="button"
                  onClick={onGoHome}
                  title="Volver al inicio"
                  aria-label="Volver al inicio"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenSearch}
                className="flex items-center justify-between gap-3 w-full sm:max-w-md rounded-xl border border-slate-300/90 bg-slate-50/80 hover:bg-white px-3.5 py-2 text-sm text-slate-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">Buscar serial, equipo, caso, IP...</span>
                </span>
                <kbd className="hidden sm:inline-block rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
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
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenScanner}
                title="Escanear código QR o de barras con la cámara"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700 transition-colors cursor-pointer"
              >
                <ScanBarcode className="w-4 h-4" aria-hidden="true" />
                Escanear
              </button>

              {area === 'bodega' && (
                <>
                  <button
                    type="button"
                    onClick={onExportCurrent}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Exportar Excel
                  </button>
                  <button
                    type="button"
                    onClick={onCreateNew}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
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

        <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
