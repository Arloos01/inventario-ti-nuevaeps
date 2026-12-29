import {
  Building2,
  Database,
  MapPin,
  Phone,
  Printer,
  Wrench,
} from 'lucide-react';
import type { ActiveTab } from '../types/inventory';

interface KpiStripProps {
  activeTab: ActiveTab;
  counts: {
    edificio: number;
    municipios: number;
    averias: number;
    cmdb: number;
    impresoras: number;
    telefonos: number;
  };
  onSelectTab: (tab: ActiveTab) => void;
}

export function KpiStrip({ activeTab, counts, onSelectTab }: KpiStripProps) {
  const cards: Array<{
    id: ActiveTab;
    label: string;
    value: number;
    icon: typeof Building2;
    accent: string;
    ring: string;
  }> = [
    {
      id: 'edificio',
      label: 'Edificio Admin.',
      value: counts.edificio,
      icon: Building2,
      accent: 'text-sky-700 bg-sky-100',
      ring: 'ring-sky-500',
    },
    {
      id: 'municipios',
      label: 'Municipios Atl.',
      value: counts.municipios,
      icon: MapPin,
      accent: 'text-indigo-700 bg-indigo-100',
      ring: 'ring-indigo-500',
    },
    {
      id: 'averias',
      label: 'Averías / Dañados',
      value: counts.averias,
      icon: Wrench,
      accent: 'text-rose-700 bg-rose-100',
      ring: 'ring-rose-500',
    },
    {
      id: 'cmdb',
      label: 'CMDB Oficial',
      value: counts.cmdb,
      icon: Database,
      accent: 'text-emerald-700 bg-emerald-100',
      ring: 'ring-emerald-500',
    },
    {
      id: 'impresoras',
      label: 'Impresoras',
      value: counts.impresoras,
      icon: Printer,
      accent: 'text-violet-700 bg-violet-100',
      ring: 'ring-violet-500',
    },
    {
      id: 'telefonos',
      label: 'Teléfonos Fijos',
      value: counts.telefonos,
      icon: Phone,
      accent: 'text-teal-700 bg-teal-100',
      ring: 'ring-teal-500',
    },
  ];

  return (
    <section
      aria-label="Hojas del inventario"
      className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const selected = activeTab === card.id;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectTab(card.id)}
            className={`group flex items-center gap-3 rounded-xl bg-white border p-3 text-left transition-all cursor-pointer hover:shadow-sm ${
              selected
                ? `border-transparent ring-2 ${card.ring} shadow-sm`
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.accent}`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold leading-tight text-slate-900 tabular-nums">
                {card.value.toLocaleString('es-CO')}
              </div>
              <div className="text-xs font-medium text-slate-500 truncate">{card.label}</div>
            </div>
          </button>
        );
      })}
    </section>
  );
}
