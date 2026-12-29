import type { ReactNode } from 'react';
import {
  BatteryCharging,
  Download,
  Headphones,
  LogOut,
  Monitor,
  MonitorCheck,
  Mouse,
  Phone,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import type { ActiveTab } from '../types/inventory';

interface AppShellProps {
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
  onOpenSearch: () => void;
  onOpenScanner: () => void;
  onCreateNew: () => void;
  onExportCurrent: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  counts,
  userEmail,
  realtimeConnected,
  onOpenSearch,
  onOpenScanner,
  onCreateNew,
  onExportCurrent,
  onSignOut,
  children,
}: AppShellProps) {
  const navItems: Array<{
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

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-900 text-slate-100 shrink-0 flex flex-col">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between lg:block">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500 flex items-center justify-center shadow-md shadow-sky-500/20">
              <MonitorCheck className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">Inventario TI</div>
              <div className="text-[11px] text-slate-400">NUEVA EPS · Atlántico</div>
            </div>
          </div>
          <div className="lg:mt-3 inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            {realtimeConnected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300">Sincronizado en vivo</span>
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
          className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:flex-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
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
        </nav>

        <div className="hidden lg:flex items-center justify-between gap-2 border-t border-slate-800 px-4 py-3.5">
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

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex items-center justify-between gap-3 w-full sm:w-96 rounded-xl border border-slate-300 bg-slate-50 hover:bg-white px-3.5 py-2 text-sm text-slate-500 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">Buscar caso, cliente, impresora, IP, teléfono...</span>
              </span>
              <kbd className="hidden sm:inline-block rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
                Ctrl+K
              </kbd>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenScanner}
                title="Escanear código QR o de barras con la cámara"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700 transition-colors cursor-pointer"
              >
                <ScanBarcode className="w-4 h-4" aria-hidden="true" />
                Escanear
              </button>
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
              <button
                type="button"
                onClick={onSignOut}
                title="Cerrar sesión"
                className="lg:hidden p-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 cursor-pointer"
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
