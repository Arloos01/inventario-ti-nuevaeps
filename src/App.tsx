import { useEffect, useState } from 'react';
import ExcelJS from 'exceljs';
import type {
  ActiveTab,
  AdminCargadorItem,
  AdminEquipoItem,
  AdminMonitorItem,
  AdminTab,
  AppArea,
  CargadorItem,
  CasoExterno,
  Impresora,
  MonitorItem,
  PcAveriaItem,
  PerifericoAveriaItem,
  TelefonoFijo,
} from './types/inventory';
import { triggerExcelDownload } from './lib/excelService';
import { ESTADO_CONDICION_LABELS, normalizeEstadoCondicion } from './lib/condicionLogic';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { useInventoryStore } from './hooks/useInventoryStore';
import { useCasosStore } from './hooks/useCasosStore';
import { useMonitoresAveriaStore } from './hooks/useMonitoresAveriaStore';
import { useAdminEquiposStore } from './hooks/useAdminEquiposStore';
import { LoginView } from './components/LoginView';
import { AppShell } from './components/AppShell';
import { CommandSearchDialog } from './components/CommandSearchDialog';
import { ConfirmDeleteDialog } from './components/QuickActionModals';
import { CasosExternosView } from './components/CasosExternosView';
import { MonitoresView } from './components/MonitoresView';
import { PcAveriaView } from './components/PcAveriaView';
import { PerifericosView } from './components/PerifericosView';
import { CargadoresView } from './components/CargadoresView';
import { ImpresorasView } from './components/ImpresorasView';
import { TelefonosView } from './components/TelefonosView';
import { ToastContainer } from './components/ToastContainer';
import { AreaSelectorView } from './components/AreaSelectorView';
import { AdminEquiposView } from './components/AdminEquiposView';
import { AdminMonitoresView } from './components/AdminMonitoresView';
import { AdminCargadoresView } from './components/AdminCargadoresView';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import {
  isScanTargetTab,
  ScannedActionModal,
  type ExistingScanMatch,
  type MoveScannedParams,
  type ScannedItemDetail,
  type ScanTargetTab,
} from './components/ScannedActionModal';
import type { TipoComponenteRelacion } from './types/inventory';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const { session, user, loading: authLoading, error: authError, signIn, signOut } = useAuth();
  const store = useInventoryStore(Boolean(session));
  const casosStore = useCasosStore(Boolean(session), store.pushToast);
  const extraStore = useMonitoresAveriaStore(Boolean(session), store.pushToast);
  const adminStore = useAdminEquiposStore(Boolean(session), store.pushToast);

  const [area, setArea] = useState<AppArea>('home');
  const [activeTab, setActiveTab] = useState<ActiveTab>('monitores');
  const [adminTab, setAdminTab] = useState<AdminTab>('admin_edificio');
  const [searchOpen, setSearchOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedPrompt, setScannedPrompt] = useState<{
    serial: string;
    existingMatch: ExistingScanMatch | null;
  } | null>(null);
  const [pendingPrefill, setPendingPrefill] = useState<{
    tab: ScanTargetTab;
    serial: string;
  } | null>(null);
  const [pendingEdit, setPendingEdit] = useState<{
    tab: ScanTargetTab;
    id: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'impresora'; item: Impresora }
    | { kind: 'telefono'; item: TelefonoFijo }
    | { kind: 'caso_externo'; item: CasoExterno }
    | { kind: 'monitor'; item: MonitorItem }
    | { kind: 'pc_averia'; item: PcAveriaItem }
    | { kind: 'periferico'; item: PerifericoAveriaItem }
    | { kind: 'cargador'; item: CargadorItem }
    | { kind: 'admin_equipo'; item: AdminEquipoItem }
    | { kind: 'admin_monitor'; item: AdminMonitorItem }
    | { kind: 'admin_cargador'; item: AdminCargadorItem }
    | null
  >(null);

  const [impCreateTrigger, setImpCreateTrigger] = useState(0);
  const [telCreateTrigger, setTelCreateTrigger] = useState(0);
  const [extCreateTrigger, setExtCreateTrigger] = useState(0);
  const [monCreateTrigger, setMonCreateTrigger] = useState(0);
  const [pcCreateTrigger, setPcCreateTrigger] = useState(0);
  const [perCreateTrigger, setPerCreateTrigger] = useState(0);
  const [carCreateTrigger, setCarCreateTrigger] = useState(0);
  const [adminCreateTrigger, setAdminCreateTrigger] = useState(0);
  const [adminMonCreateTrigger, setAdminMonCreateTrigger] = useState(0);
  const [adminCarCreateTrigger, setAdminCarCreateTrigger] = useState(0);

  // Global Ctrl+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Verificando sesión...
      </div>
    );
  }

  if (!session || !user) {
    return <LoginView error={authError} onSignIn={signIn} />;
  }

  const soporteExternoList = casosStore.casosExternos.filter(
    (c) => c.categoria === 'soporte_externo'
  );

  function handleCreateNew() {
    if (area === 'administrativo') {
      if (adminTab === 'admin_monitores') {
        setAdminMonCreateTrigger((n) => n + 1);
      } else if (adminTab === 'admin_cargadores') {
        setAdminCarCreateTrigger((n) => n + 1);
      } else {
        setAdminCreateTrigger((n) => n + 1);
      }
      return;
    }
    if (activeTab === 'impresoras') {
      setImpCreateTrigger((n) => n + 1);
      return;
    }
    if (activeTab === 'telefonos') {
      setTelCreateTrigger((n) => n + 1);
      return;
    }
    if (activeTab === 'monitores') {
      setMonCreateTrigger((n) => n + 1);
      return;
    }
    if (activeTab === 'pc_averia') {
      setPcCreateTrigger((n) => n + 1);
      return;
    }
    if (activeTab === 'perifericos') {
      setPerCreateTrigger((n) => n + 1);
      return;
    }
    if (activeTab === 'cargadores') {
      setCarCreateTrigger((n) => n + 1);
      return;
    }
    setExtCreateTrigger((n) => n + 1);
  }

  async function handleExportCurrent() {
    const stamp = new Date().toISOString().slice(0, 10);
    const wb = new ExcelJS.Workbook();

    if (area === 'administrativo') {
      if (adminTab === 'admin_municipios') {
        const ws = wb.addWorksheet('Municipios Atlantico');
        ws.addRow([
          'Tipo',
          'Modelo',
          'Serial CPU',
          'Serial Monitor',
          'Responsable',
          'Municipio',
          'Observación',
          'CMDB',
          'Otro Responsable',
        ]);
        for (const r of adminStore.municipiosEquipos) {
          ws.addRow([
            r.tipo ?? '',
            r.modelo ?? '',
            r.serial_cpu ?? '',
            r.serial_monitor ?? '',
            r.responsable ?? '',
            r.agrupacion ?? '',
            r.observacion ?? '',
            r.cmdb ?? '',
            r.otro_responsable ?? '',
          ]);
        }
        const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
        await triggerExcelDownload(buf, `Municipios_Atlantico_${stamp}.xlsx`);
        store.pushToast(
          'success',
          `Excel de Municipios Atlántico (${adminStore.municipiosEquipos.length}) exportado.`
        );
        return;
      }

      if (adminTab === 'admin_monitores') {
        const ws = wb.addWorksheet('Monitores Administrativo');
        ws.addRow(['Serial', 'Responsable', 'Piso', 'Observación', 'CMDB', 'PC Relacionado']);
        for (const m of adminStore.monitores) {
          const pc = m.pc_id ? adminStore.edificioEquipos.find((p) => p.id === m.pc_id) : null;
          ws.addRow([
            m.serial,
            m.responsable ?? '',
            m.piso ?? '',
            m.observacion ?? '',
            m.cmdb ?? '',
            pc?.serial_cpu ?? '',
          ]);
        }
        const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
        await triggerExcelDownload(buf, `Monitores_Administrativo_${stamp}.xlsx`);
        store.pushToast(
          'success',
          `Excel de Monitores Administrativo (${adminStore.monitores.length}) exportado.`
        );
        return;
      }

      if (adminTab === 'admin_cargadores') {
        const ws = wb.addWorksheet('Cargadores Administrativo');
        ws.addRow(['Serial', 'Responsable', 'Piso', 'Observación', 'CMDB', 'PC Relacionado']);
        for (const c of adminStore.cargadores) {
          const pc = c.pc_id ? adminStore.edificioEquipos.find((p) => p.id === c.pc_id) : null;
          ws.addRow([
            c.serial,
            c.responsable ?? '',
            c.piso ?? '',
            c.observacion ?? '',
            c.cmdb ?? '',
            pc?.serial_cpu ?? '',
          ]);
        }
        const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
        await triggerExcelDownload(buf, `Cargadores_Administrativo_${stamp}.xlsx`);
        store.pushToast(
          'success',
          `Excel de Cargadores Administrativo (${adminStore.cargadores.length}) exportado.`
        );
        return;
      }

      const ws = wb.addWorksheet('PC Edificio Administrativo');
      ws.addRow([
        'Tipo',
        'Modelo',
        'Serial CPU',
        'Cargador',
        'Responsable',
        'Piso',
        'Observación',
        'CMDB',
      ]);
      for (const r of adminStore.edificioEquipos) {
        const hasCar =
          adminStore.cargadores.some((c) => c.pc_id === r.id) ||
          ((r.serial_cargador ?? '').trim().toUpperCase() !== '' &&
            (r.serial_cargador ?? '').trim().toUpperCase() !== 'NO TIENE');
        ws.addRow([
          r.tipo ?? '',
          r.modelo ?? '',
          r.serial_cpu ?? '',
          hasCar ? 'SÍ TIENE' : 'NO TIENE',
          r.responsable ?? '',
          r.piso ?? '',
          r.observacion ?? '',
          r.cmdb ?? '',
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `PC_Edificio_Administrativo_${stamp}.xlsx`);
      store.pushToast(
        'success',
        `Excel de PC Administrativo (${adminStore.edificioEquipos.length}) exportado.`
      );
      return;
    }

    if (activeTab === 'monitores') {
      const ws = wb.addWorksheet('Monitores en Averia');
      ws.addRow(['#', 'Serial', 'Estado', 'Detalle', 'Responsable']);
      for (const m of extraStore.monitores) {
        ws.addRow([
          m.identificacion ?? '',
          m.serial,
          ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(m.estado)],
          m.detalle_estado ?? '',
          m.responsable ?? '',
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `Monitores_en_Averia_${stamp}.xlsx`);
      store.pushToast('success', `Excel de Monitores en Avería (${extraStore.monitores.length}) exportado.`);
      return;
    }

    if (activeTab === 'pc_averia') {
      const ws = wb.addWorksheet('PC en Averia');
      ws.addRow(['#', 'Serial', 'Modelo', 'Cargador', 'Estado', 'Detalle', 'Responsable']);
      for (const p of extraStore.pcsAveria) {
        const hasLinkedCargador = extraStore
          .getRelatedComponents('pc', p.id)
          .some((r) => r.tipo === 'cargador');
        const val = (p.serial_cargador ?? '').trim().toUpperCase();
        const tieneCargador = hasLinkedCargador || (val !== '' && val !== 'NO TIENE');
        ws.addRow([
          p.identificacion ?? '',
          p.serial_pc,
          p.marca_modelo ?? '',
          tieneCargador ? 'SÍ TIENE' : 'NO TIENE',
          ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(p.estado)],
          p.detalle_estado ?? '',
          p.responsable ?? '',
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `PC_en_Averia_${stamp}.xlsx`);
      store.pushToast('success', `Excel de PC en Avería (${extraStore.pcsAveria.length}) exportado.`);
      return;
    }

    if (activeTab === 'perifericos') {
      const ws = wb.addWorksheet('Mouse y Teclado');
      ws.addRow(['Tipo', 'Serial', 'Modelo', 'Estado', 'Detalle', 'Responsable']);
      for (const p of extraStore.perifericos) {
        ws.addRow([
          p.tipo,
          p.serial,
          p.modelo ?? '',
          ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(p.estado)],
          p.detalle_estado ?? '',
          p.responsable ?? '',
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `Mouse_y_Teclado_${stamp}.xlsx`);
      store.pushToast('success', `Excel de Mouse y Teclado (${extraStore.perifericos.length}) exportado.`);
      return;
    }

    if (activeTab === 'cargadores') {
      const ws = wb.addWorksheet('Cargadores');
      ws.addRow(['#', 'Serial', 'Estado', 'Detalle', 'Responsable']);
      for (const c of extraStore.cargadores) {
        ws.addRow([
          c.identificacion ?? '',
          c.serial,
          ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(c.estado)],
          c.detalle_estado ?? '',
          c.responsable ?? '',
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `Cargadores_${stamp}.xlsx`);
      store.pushToast('success', `Excel de Cargadores (${extraStore.cargadores.length}) exportado.`);
      return;
    }

    if (activeTab === 'impresoras') {
      const ws = wb.addWorksheet('Impresoras');
      ws.addRow(['Serial', 'Marca / Modelo', 'Referencia', 'IP', 'Piso', 'Nota', 'Estado']);
      for (const imp of store.impresoras) {
        ws.addRow([
          imp.serial,
          imp.marca_modelo,
          imp.codigo_referencia ?? '',
          imp.ip ?? '',
          imp.piso ?? '',
          imp.ubicacion_nota ?? '',
          imp.estado,
        ]);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `Impresoras_${stamp}.xlsx`);
      store.pushToast('success', `Excel de Impresoras (${store.impresoras.length}) exportado.`);
      return;
    }

    if (activeTab === 'telefonos') {
      const ws = wb.addWorksheet('Telefonos Fijos');
      ws.addRow(['Modelo', 'Cantidad', 'Ubicación', 'Observación']);
      for (const tel of store.telefonos) {
        ws.addRow([tel.modelo, tel.cantidad, tel.ubicacion ?? '', tel.observacion ?? '']);
      }
      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      await triggerExcelDownload(buf, `Telefonos_Fijos_${stamp}.xlsx`);
      store.pushToast('success', 'Excel de Teléfonos Fijos exportado.');
      return;
    }

    const ws = wb.addWorksheet('Soporte Externo');
    ws.addRow([
      'CASO',
      'CLIENTE',
      'CIUDAD',
      'DIRECCION',
      'ASIGNADO A',
      'CELULAR',
      'CC',
      'OBSERVACIONES',
      'ESTADO',
    ]);
    for (const r of soporteExternoList) {
      ws.addRow([
        r.caso,
        r.cliente ?? '',
        r.ciudad ?? '',
        r.direccion ?? '',
        r.asignado_a ?? '',
        r.celular ?? '',
        r.cc ?? '',
        r.observaciones ?? '',
        r.estado,
      ]);
    }
    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    await triggerExcelDownload(buf, `Soporte_Externo_${stamp}.xlsx`);
    store.pushToast('success', `Excel de Soporte Externo (${soporteExternoList.length}) exportado.`);
  }

  async function handleCopyIp(ip: string) {
    try {
      await navigator.clipboard.writeText(ip);
      store.pushToast('info', `IP ${ip} copiada al portapapeles.`);
    } catch {
      store.pushToast('info', `IP: ${ip}`);
    }
  }

  function buildScannedDetail(
    tipo: TipoComponenteRelacion,
    id: string
  ): ScannedItemDetail | null {
    if (tipo === 'pc') {
      const pc = extraStore.pcsAveria.find((p) => p.id === id);
      if (!pc) return null;
      const hasLinkedCargador = extraStore
        .getRelatedComponents('pc', pc.id)
        .some((r) => r.tipo === 'cargador');
      const val = (pc.serial_cargador ?? '').trim().toUpperCase();
      const tieneCargador = hasLinkedCargador || (val !== '' && val !== 'NO TIENE');
      return {
        tab: 'pc_averia',
        tabLabel: 'PC en Avería',
        etiquetaTipo: 'PC',
        id: pc.id,
        numero: pc.identificacion,
        serial: pc.serial_pc,
        modelo: pc.marca_modelo,
        tieneCargador,
        responsable: pc.responsable,
        estadoCondicion: normalizeEstadoCondicion(pc.estado),
        detalleEstado: pc.detalle_estado,
      };
    }
    if (tipo === 'monitor') {
      const mon = extraStore.monitores.find((m) => m.id === id);
      if (!mon) return null;
      return {
        tab: 'monitores',
        tabLabel: 'Monitores en Avería',
        etiquetaTipo: 'Monitor',
        id: mon.id,
        numero: mon.identificacion,
        serial: mon.serial,
        responsable: mon.responsable,
        estadoCondicion: normalizeEstadoCondicion(mon.estado),
        detalleEstado: mon.detalle_estado,
      };
    }
    if (tipo === 'periferico') {
      const per = extraStore.perifericos.find((p) => p.id === id);
      if (!per) return null;
      return {
        tab: 'perifericos',
        tabLabel: 'Mouse y Teclado',
        etiquetaTipo: per.tipo === 'Teclado' ? 'Teclado' : 'Mouse',
        id: per.id,
        serial: per.serial,
        modelo: per.modelo,
        responsable: per.responsable,
        estadoCondicion: normalizeEstadoCondicion(per.estado),
        detalleEstado: per.detalle_estado,
      };
    }
    const car = extraStore.cargadores.find((c) => c.id === id);
    if (!car) return null;
    return {
      tab: 'cargadores',
      tabLabel: 'Cargadores',
      etiquetaTipo: 'Cargador',
      id: car.id,
      numero: car.identificacion,
      serial: car.serial,
      responsable: car.responsable,
      estadoCondicion: normalizeEstadoCondicion(car.estado),
      detalleEstado: car.detalle_estado,
    };
  }

  function buildRelatedDetails(tipo: TipoComponenteRelacion, id: string): ScannedItemDetail[] {
    return extraStore
      .getRelatedComponents(tipo, id)
      .map((ref) => buildScannedDetail(ref.tipo, ref.id))
      .filter((d): d is ScannedItemDetail => d !== null);
  }

  function findExistingBySerial(serial: string): ExistingScanMatch | null {
    const normalized = serial.trim().toUpperCase();
    if (!normalized) return null;

    const pc = extraStore.pcsAveria.find((p) => p.serial_pc.trim().toUpperCase() === normalized);
    if (pc) {
      const item = buildScannedDetail('pc', pc.id);
      if (item) return { item, related: buildRelatedDetails('pc', pc.id) };
    }
    const mon = extraStore.monitores.find((m) => m.serial.trim().toUpperCase() === normalized);
    if (mon) {
      const item = buildScannedDetail('monitor', mon.id);
      if (item) return { item, related: buildRelatedDetails('monitor', mon.id) };
    }
    const per = extraStore.perifericos.find((p) => p.serial.trim().toUpperCase() === normalized);
    if (per) {
      const item = buildScannedDetail('periferico', per.id);
      if (item) return { item, related: buildRelatedDetails('periferico', per.id) };
    }
    const car = extraStore.cargadores.find((c) => c.serial.trim().toUpperCase() === normalized);
    if (car) {
      const item = buildScannedDetail('cargador', car.id);
      if (item) return { item, related: buildRelatedDetails('cargador', car.id) };
    }
    const imp = store.impresoras.find((i) => i.serial.trim().toUpperCase() === normalized);
    if (imp) {
      return {
        item: {
          tab: 'impresoras',
          tabLabel: 'Impresoras',
          etiquetaTipo: 'Impresora',
          id: imp.id,
          serial: imp.serial,
          modelo: imp.marca_modelo,
          ip: imp.ip,
          piso: imp.piso,
          ubicacionNota: imp.ubicacion_nota,
          referencia: imp.codigo_referencia,
          estadoImpresora: imp.estado,
        },
        related: [],
      };
    }
    const admMon = adminStore.monitores.find((m) => m.serial.trim().toUpperCase() === normalized);
    if (admMon) {
      const linkedPc = admMon.pc_id
        ? adminStore.edificioEquipos.find((p) => p.id === admMon.pc_id)
        : null;
      return {
        item: {
          tab: 'admin_monitores',
          tabLabel: 'Monitores (Administrativo)',
          etiquetaTipo: 'Monitor',
          id: admMon.id,
          serial: admMon.serial,
          responsable: admMon.responsable,
          piso: admMon.piso,
          agrupacion: 'BARRANQUILLA REGIONAL',
          detalleEstado: admMon.observacion,
          cmdb: admMon.cmdb,
        },
        related: linkedPc
          ? [
              {
                tab: 'admin_edificio',
                tabLabel: 'PC (Administrativo)',
                etiquetaTipo: 'Edificio',
                id: linkedPc.id,
                serial: linkedPc.serial_cpu ?? 'SIN SERIAL',
                modelo: linkedPc.modelo,
                responsable: linkedPc.responsable,
                piso: linkedPc.piso,
                agrupacion: linkedPc.agrupacion,
                serialCargador: linkedPc.serial_cargador,
                detalleEstado: linkedPc.observacion,
                cmdb: linkedPc.cmdb,
              },
            ]
          : [],
      };
    }
    const admCar = adminStore.cargadores.find((c) => c.serial.trim().toUpperCase() === normalized);
    if (admCar) {
      const linkedPc = admCar.pc_id
        ? adminStore.edificioEquipos.find((p) => p.id === admCar.pc_id)
        : null;
      return {
        item: {
          tab: 'admin_cargadores',
          tabLabel: 'Cargadores (Administrativo)',
          etiquetaTipo: 'Cargador',
          id: admCar.id,
          serial: admCar.serial,
          responsable: admCar.responsable,
          piso: admCar.piso,
          agrupacion: 'BARRANQUILLA REGIONAL',
          detalleEstado: admCar.observacion,
          cmdb: admCar.cmdb,
        },
        related: linkedPc
          ? [
              {
                tab: 'admin_edificio',
                tabLabel: 'PC (Administrativo)',
                etiquetaTipo: 'Edificio',
                id: linkedPc.id,
                serial: linkedPc.serial_cpu ?? 'SIN SERIAL',
                modelo: linkedPc.modelo,
                responsable: linkedPc.responsable,
                piso: linkedPc.piso,
                agrupacion: linkedPc.agrupacion,
                detalleEstado: linkedPc.observacion,
                cmdb: linkedPc.cmdb,
              },
            ]
          : [],
      };
    }
    const adm = adminStore.items.find(
      (a) =>
        (a.serial_cpu ?? '').trim().toUpperCase() === normalized ||
        (a.serial_monitor ?? '').trim().toUpperCase() === normalized ||
        (a.serial_cargador ?? '').trim().toUpperCase() === normalized
    );
    if (adm) {
      const isMun = adm.sede === 'municipios_atlantico';
      const linkedMons = isMun
        ? []
        : adminStore.monitores.filter((m) => m.pc_id === adm.id);
      const linkedCars = isMun
        ? []
        : adminStore.cargadores.filter((c) => c.pc_id === adm.id);
      return {
        item: {
          tab: isMun ? 'admin_municipios' : 'admin_edificio',
          tabLabel: isMun ? 'Municipios Atlántico' : 'PC (Administrativo)',
          etiquetaTipo: isMun ? 'Municipio' : 'Edificio',
          id: adm.id,
          serial: adm.serial_cpu ?? adm.serial_monitor ?? adm.serial_cargador ?? normalized,
          modelo: adm.modelo,
          responsable: adm.responsable,
          piso: adm.piso,
          agrupacion: adm.agrupacion,
          serialMonitor: isMun ? adm.serial_monitor : null,
          detalleEstado: adm.observacion,
          cmdb: adm.cmdb,
        },
        related: [
          ...linkedMons.map((m) => ({
            tab: 'admin_monitores' as const,
            tabLabel: 'Monitores (Administrativo)',
            etiquetaTipo: 'Monitor' as const,
            id: m.id,
            serial: m.serial,
            responsable: m.responsable,
            piso: m.piso,
            detalleEstado: m.observacion,
            cmdb: m.cmdb,
          })),
          ...linkedCars.map((c) => ({
            tab: 'admin_cargadores' as const,
            tabLabel: 'Cargadores (Administrativo)',
            etiquetaTipo: 'Cargador' as const,
            id: c.id,
            serial: c.serial,
            responsable: c.responsable,
            piso: c.piso,
            detalleEstado: c.observacion,
            cmdb: c.cmdb,
          })),
        ],
      };
    }
    return null;
  }

  function handleGlobalScanDetected(serial: string) {
    const existing = findExistingBySerial(serial);
    if (existing) {
      setScannedPrompt({ serial, existingMatch: existing });
      return;
    }
    if (area === 'administrativo') {
      setPendingPrefill({ tab: adminTab, serial });
      store.pushToast('success', `Serial ${serial} escaneado. Completa los datos y guarda.`);
      return;
    }
    if (area === 'bodega' && isScanTargetTab(activeTab)) {
      setPendingPrefill({ tab: activeTab, serial });
      store.pushToast('success', `Serial ${serial} escaneado. Completa los datos y guarda.`);
      return;
    }
    setScannedPrompt({ serial, existingMatch: null });
  }

  function nextNumericId(list: Array<{ identificacion: string | null }>): string {
    let maxNum = 0;
    for (const row of list) {
      const n = Number(row.identificacion);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
    return String(Math.max(maxNum, list.length) + 1);
  }

  async function handleMoveScannedItem(params: MoveScannedParams) {
    const { item, destination, estadoBodega, pisoAdmin, includeRelated, related } = params;
    const toMove: ScannedItemDetail[] = includeRelated ? [item, ...related] : [item];

    if (destination === 'bodega') {
      // Track newly created Bodega items so we can re-link them if multiple were moved together
      const createdBodega: Array<{ tipo: TipoComponenteRelacion; id: string }> = [];
      let nextPcNum = Number(nextNumericId(extraStore.pcsAveria));
      let nextMonNum = Number(nextNumericId(extraStore.monitores));
      let nextCarNum = Number(nextNumericId(extraStore.cargadores));
      let firstDestTab: ActiveTab | null = null;
      let firstDestId: string | null = null;

      for (const entry of toMove) {
        if (entry.tab === 'admin_edificio') {
          const src = adminStore.edificioEquipos.find((p) => p.id === entry.id);
          if (!src || !src.serial_cpu) continue;
          const hasCar =
            adminStore.cargadores.some((c) => c.pc_id === src.id) ||
            ((src.serial_cargador ?? '').trim().toUpperCase() !== '' &&
              (src.serial_cargador ?? '').trim().toUpperCase() !== 'NO TIENE');
          const detalle =
            estadoBodega === 'FUNCIONAL_CON_DETALLE'
              ? src.observacion || 'TRASLADADO DESDE ADMINISTRATIVO'
              : src.observacion || null;
          const created = await extraStore.createPcAveria({
            identificacion: String(nextPcNum++),
            serial_pc: src.serial_cpu,
            marca_modelo: src.modelo,
            serial_cargador: hasCar ? 'SI TIENE' : 'NO TIENE',
            responsable: src.responsable,
            estado: estadoBodega,
            detalle_estado: detalle,
          });
          if (!created) continue;
          await adminStore.deleteAdminEquipo(src.id);
          createdBodega.push({ tipo: 'pc', id: created.id });
          if (!firstDestTab) {
            firstDestTab = 'pc_averia';
            firstDestId = created.id;
          }
        } else if (entry.tab === 'admin_monitores') {
          const src = adminStore.monitores.find((m) => m.id === entry.id);
          if (!src) continue;
          const detalle =
            estadoBodega === 'FUNCIONAL_CON_DETALLE'
              ? src.observacion || 'TRASLADADO DESDE ADMINISTRATIVO'
              : src.observacion || null;
          const created = await extraStore.createMonitor({
            identificacion: String(nextMonNum++),
            serial: src.serial,
            responsable: src.responsable,
            estado: estadoBodega,
            detalle_estado: detalle,
          });
          if (!created) continue;
          await adminStore.deleteAdminMonitor(src.id);
          createdBodega.push({ tipo: 'monitor', id: created.id });
          if (!firstDestTab) {
            firstDestTab = 'monitores';
            firstDestId = created.id;
          }
        } else if (entry.tab === 'admin_cargadores') {
          const src = adminStore.cargadores.find((c) => c.id === entry.id);
          if (!src) continue;
          const detalle =
            estadoBodega === 'FUNCIONAL_CON_DETALLE'
              ? src.observacion || 'TRASLADADO DESDE ADMINISTRATIVO'
              : src.observacion || null;
          const created = await extraStore.createCargador({
            identificacion: String(nextCarNum++),
            serial: src.serial,
            responsable: src.responsable,
            estado: estadoBodega,
            detalle_estado: detalle,
          });
          if (!created) continue;
          await adminStore.deleteAdminCargador(src.id);
          createdBodega.push({ tipo: 'cargador', id: created.id });
          if (!firstDestTab) {
            firstDestTab = 'cargadores';
            firstDestId = created.id;
          }
        }
      }

      if (createdBodega.length > 1) {
        const anchor = createdBodega[0];
        for (let i = 1; i < createdBodega.length; i++) {
          await extraStore.linkComponents(
            anchor.tipo,
            anchor.id,
            createdBodega[i].tipo,
            createdBodega[i].id
          );
        }
      }

      if (firstDestTab && firstDestId) {
        setScannedPrompt(null);
        setArea('bodega');
        setActiveTab(firstDestTab);
        store.pushToast(
          'success',
          createdBodega.length > 1
            ? `${createdBodega.length} componentes trasladados a Bodega.`
            : `${item.serial} trasladado a Bodega.`
        );
      }
      return;
    }

    // destination === 'administrativo'
    let createdAdminPcId: string | null = null;
    const createdAdminMonIds: string[] = [];
    const createdAdminCarIds: string[] = [];
    let firstAdminTab: AdminTab | null = null;
    let movedCount = 0;

    // Move PC first so monitors/chargers moved with it can link directly to createdAdminPcId
    const sortedToMove = [...toMove].sort((a, b) =>
      a.tab === 'pc_averia' ? -1 : b.tab === 'pc_averia' ? 1 : 0
    );

    for (const entry of sortedToMove) {
      if (entry.tab === 'pc_averia') {
        const src = extraStore.pcsAveria.find((p) => p.id === entry.id);
        if (!src) continue;
        const isPortatil = /PROBOOK|LENOVO|V14|PORTATIL/i.test(src.marca_modelo ?? '');
        const hasCar =
          extraStore.getRelatedComponents('pc', src.id).some((r) => r.tipo === 'cargador') ||
          ((src.serial_cargador ?? '').trim().toUpperCase() !== '' &&
            (src.serial_cargador ?? '').trim().toUpperCase() !== 'NO TIENE');
        const created = await adminStore.createAdminEquipo({
          sede: 'edificio_administrativo',
          tipo: isPortatil ? 'PORTATIL' : 'ESCRITORIO',
          modelo: src.marca_modelo,
          serial_cpu: src.serial_pc,
          serial_monitor: null,
          serial_cargador: hasCar ? 'SI TIENE' : 'NO TIENE',
          responsable: src.responsable,
          agrupacion: 'BARRANQUILLA REGIONAL',
          piso: pisoAdmin || null,
          observacion: src.detalle_estado || 'OK',
          cmdb: null,
          otro_responsable: null,
        });
        if (!created) continue;
        await extraStore.deletePcAveria(src.id);
        createdAdminPcId = created.id;
        movedCount += 1;
        if (!firstAdminTab) firstAdminTab = 'admin_edificio';
      } else if (entry.tab === 'monitores') {
        const src = extraStore.monitores.find((m) => m.id === entry.id);
        if (!src) continue;
        const created = await adminStore.createAdminMonitor({
          serial: src.serial,
          responsable: src.responsable,
          piso: pisoAdmin || null,
          observacion: src.detalle_estado || 'OK',
          cmdb: null,
          pc_id: createdAdminPcId,
        });
        if (!created) continue;
        await extraStore.deleteMonitor(src.id);
        createdAdminMonIds.push(created.id);
        movedCount += 1;
        if (!firstAdminTab) firstAdminTab = 'admin_monitores';
      } else if (entry.tab === 'cargadores') {
        const src = extraStore.cargadores.find((c) => c.id === entry.id);
        if (!src) continue;
        const created = await adminStore.createAdminCargador({
          serial: src.serial,
          responsable: src.responsable,
          piso: pisoAdmin || null,
          observacion: src.detalle_estado || 'OK',
          cmdb: null,
          pc_id: createdAdminPcId,
        });
        if (!created) continue;
        await extraStore.deleteCargador(src.id);
        createdAdminCarIds.push(created.id);
        movedCount += 1;
        if (!firstAdminTab) firstAdminTab = 'admin_cargadores';
      }
    }

    if (createdAdminPcId && createdAdminMonIds.length > 0) {
      for (const mid of createdAdminMonIds) {
        await adminStore.linkAdminMonitorToPc(mid, createdAdminPcId);
      }
    }
    if (createdAdminPcId && createdAdminCarIds.length > 0) {
      for (const cid of createdAdminCarIds) {
        await adminStore.linkAdminCargadorToPc(cid, createdAdminPcId);
      }
    }

    if (movedCount > 0 && firstAdminTab) {
      setScannedPrompt(null);
      setArea('administrativo');
      setAdminTab(firstAdminTab);
      store.pushToast(
        'success',
        movedCount > 1
          ? `${movedCount} componentes trasladados a Edificio Administrativo.`
          : `${item.serial} trasladado a Edificio Administrativo.`
      );
    }
  }

  const counts = {
    soporte_externo: soporteExternoList.length,
    monitores: extraStore.monitores.length,
    pc_averia: extraStore.pcsAveria.length,
    perifericos: extraStore.perifericos.length,
    cargadores: extraStore.cargadores.length,
    impresoras: store.impresoras.length,
    telefonos: store.telefonos.reduce((sum, t) => sum + t.cantidad, 0),
  };

  const bodegaTotal =
    counts.monitores +
    counts.pc_averia +
    counts.perifericos +
    counts.cargadores +
    counts.impresoras +
    counts.telefonos +
    counts.soporte_externo;

  const adminCounts = {
    edificio: adminStore.edificioEquipos.length,
    monitores: adminStore.monitores.length,
    cargadores: adminStore.cargadores.length,
    municipios: adminStore.municipiosEquipos.length,
  };
  const adminTotal =
    adminCounts.edificio +
    adminCounts.monitores +
    adminCounts.cargadores +
    adminCounts.municipios;

  return (
    <>
      <AppShell
        area={area}
        onSelectArea={(nextArea) => setArea(nextArea)}
        onGoHome={() => setArea('home')}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setArea('bodega');
          setActiveTab(tab);
        }}
        adminTab={adminTab}
        onSelectAdminTab={(tab) => {
          setArea('administrativo');
          setAdminTab(tab);
        }}
        adminCounts={adminCounts}
        counts={counts}
        userEmail={user.email ?? 'usuario'}
        realtimeConnected={store.realtimeConnected}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenScanner={() => setScannerOpen(true)}
        onCreateNew={handleCreateNew}
        onExportCurrent={handleExportCurrent}
        onSignOut={signOut}
      >
        {area === 'home' ? (
          <AreaSelectorView
            adminTotal={adminTotal}
            bodegaTotal={bodegaTotal}
            onSelectAdministrativo={() => setArea('administrativo')}
            onSelectBodega={() => setArea('bodega')}
          />
        ) : area === 'administrativo' ? (
          adminTab === 'admin_monitores' ? (
            <AdminMonitoresView
              items={adminStore.monitores}
              pcs={adminStore.edificioEquipos}
              onCreate={adminStore.createAdminMonitor}
              onUpdate={adminStore.updateAdminMonitor}
              onDelete={(item) => setDeleteTarget({ kind: 'admin_monitor', item })}
              onLinkToPc={adminStore.linkAdminMonitorToPc}
              externalCreateTrigger={adminMonCreateTrigger}
              prefillSerial={pendingPrefill?.tab === 'admin_monitores' ? pendingPrefill.serial : null}
              onConsumedPrefill={() => setPendingPrefill(null)}
              editItemId={pendingEdit?.tab === 'admin_monitores' ? pendingEdit.id : null}
              onConsumedEdit={() => setPendingEdit(null)}
            />
          ) : adminTab === 'admin_cargadores' ? (
            <AdminCargadoresView
              items={adminStore.cargadores}
              pcs={adminStore.edificioEquipos}
              onCreate={adminStore.createAdminCargador}
              onUpdate={adminStore.updateAdminCargador}
              onDelete={(item) => setDeleteTarget({ kind: 'admin_cargador', item })}
              onLinkToPc={adminStore.linkAdminCargadorToPc}
              externalCreateTrigger={adminCarCreateTrigger}
              prefillSerial={pendingPrefill?.tab === 'admin_cargadores' ? pendingPrefill.serial : null}
              onConsumedPrefill={() => setPendingPrefill(null)}
              editItemId={pendingEdit?.tab === 'admin_cargadores' ? pendingEdit.id : null}
              onConsumedEdit={() => setPendingEdit(null)}
            />
          ) : (
            <AdminEquiposView
              sede={adminTab === 'admin_municipios' ? 'municipios_atlantico' : 'edificio_administrativo'}
              items={
                adminTab === 'admin_municipios'
                  ? adminStore.municipiosEquipos
                  : adminStore.edificioEquipos
              }
              monitores={adminStore.monitores}
              cargadores={adminStore.cargadores}
              onLinkMonitor={adminStore.linkAdminMonitorToPc}
              onLinkCargador={adminStore.linkAdminCargadorToPc}
              onCreate={adminStore.createAdminEquipo}
              onUpdate={adminStore.updateAdminEquipo}
              onDelete={(item) => setDeleteTarget({ kind: 'admin_equipo', item })}
              externalCreateTrigger={adminCreateTrigger}
              prefillSerial={pendingPrefill?.tab === adminTab ? pendingPrefill.serial : null}
              onConsumedPrefill={() => setPendingPrefill(null)}
              editItemId={pendingEdit?.tab === adminTab ? pendingEdit.id : null}
              onConsumedEdit={() => setPendingEdit(null)}
            />
          )
        ) : store.loading && casosStore.loading && store.impresoras.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            Cargando datos desde Supabase...
          </div>
        ) : (
          <>
            {activeTab === 'soporte_externo' && (
              <CasosExternosView
                items={soporteExternoList}
                onCreate={casosStore.createCasoExterno}
                onUpdate={casosStore.updateCasoExterno}
                onDelete={(item) => setDeleteTarget({ kind: 'caso_externo', item })}
                externalCreateTrigger={extCreateTrigger}
              />
            )}

            {activeTab === 'monitores' && (
              <MonitoresView
                items={extraStore.monitores}
                allComponents={extraStore.allComponents}
                getRelatedComponents={extraStore.getRelatedComponents}
                onLink={extraStore.linkComponents}
                onUnlink={extraStore.unlinkComponent}
                onCreate={extraStore.createMonitor}
                onUpdate={extraStore.updateMonitor}
                onDelete={(item) => setDeleteTarget({ kind: 'monitor', item })}
                externalCreateTrigger={monCreateTrigger}
                prefillSerial={pendingPrefill?.tab === 'monitores' ? pendingPrefill.serial : null}
                onConsumedPrefill={() => setPendingPrefill(null)}
                editItemId={pendingEdit?.tab === 'monitores' ? pendingEdit.id : null}
                onConsumedEdit={() => setPendingEdit(null)}
              />
            )}

            {activeTab === 'pc_averia' && (
              <PcAveriaView
                items={extraStore.pcsAveria}
                allComponents={extraStore.allComponents}
                getRelatedComponents={extraStore.getRelatedComponents}
                onLink={extraStore.linkComponents}
                onUnlink={extraStore.unlinkComponent}
                onCreate={extraStore.createPcAveria}
                onUpdate={extraStore.updatePcAveria}
                onDelete={(item) => setDeleteTarget({ kind: 'pc_averia', item })}
                externalCreateTrigger={pcCreateTrigger}
                prefillSerial={pendingPrefill?.tab === 'pc_averia' ? pendingPrefill.serial : null}
                onConsumedPrefill={() => setPendingPrefill(null)}
                editItemId={pendingEdit?.tab === 'pc_averia' ? pendingEdit.id : null}
                onConsumedEdit={() => setPendingEdit(null)}
              />
            )}

            {activeTab === 'perifericos' && (
              <PerifericosView
                items={extraStore.perifericos}
                allComponents={extraStore.allComponents}
                getRelatedComponents={extraStore.getRelatedComponents}
                onLink={extraStore.linkComponents}
                onUnlink={extraStore.unlinkComponent}
                onCreate={extraStore.createPeriferico}
                onUpdate={extraStore.updatePeriferico}
                onDelete={(item) => setDeleteTarget({ kind: 'periferico', item })}
                externalCreateTrigger={perCreateTrigger}
                prefillSerial={pendingPrefill?.tab === 'perifericos' ? pendingPrefill.serial : null}
                onConsumedPrefill={() => setPendingPrefill(null)}
                editItemId={pendingEdit?.tab === 'perifericos' ? pendingEdit.id : null}
                onConsumedEdit={() => setPendingEdit(null)}
              />
            )}

            {activeTab === 'cargadores' && (
              <CargadoresView
                items={extraStore.cargadores}
                allComponents={extraStore.allComponents}
                getRelatedComponents={extraStore.getRelatedComponents}
                onLink={extraStore.linkComponents}
                onUnlink={extraStore.unlinkComponent}
                onCreate={extraStore.createCargador}
                onUpdate={extraStore.updateCargador}
                onDelete={(item) => setDeleteTarget({ kind: 'cargador', item })}
                externalCreateTrigger={carCreateTrigger}
                prefillSerial={pendingPrefill?.tab === 'cargadores' ? pendingPrefill.serial : null}
                onConsumedPrefill={() => setPendingPrefill(null)}
                editItemId={pendingEdit?.tab === 'cargadores' ? pendingEdit.id : null}
                onConsumedEdit={() => setPendingEdit(null)}
              />
            )}

            {activeTab === 'impresoras' && (
              <ImpresorasView
                impresoras={store.impresoras}
                onCreate={store.createImpresora}
                onUpdate={store.updateImpresora}
                onDelete={(imp) => setDeleteTarget({ kind: 'impresora', item: imp })}
                onCopyIp={handleCopyIp}
                externalCreateTrigger={impCreateTrigger}
                prefillSerial={pendingPrefill?.tab === 'impresoras' ? pendingPrefill.serial : null}
                onConsumedPrefill={() => setPendingPrefill(null)}
                editItemId={pendingEdit?.tab === 'impresoras' ? pendingEdit.id : null}
                onConsumedEdit={() => setPendingEdit(null)}
              />
            )}

            {activeTab === 'telefonos' && (
              <TelefonosView
                telefonos={store.telefonos}
                onCreate={store.createTelefono}
                onAdjust={store.adjustTelefonoStock}
                onDelete={(tel) => setDeleteTarget({ kind: 'telefono', item: tel })}
                externalCreateTrigger={telCreateTrigger}
              />
            )}
          </>
        )}
      </AppShell>

      <CommandSearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        adminEquipos={adminStore.items}
        adminMonitores={adminStore.monitores}
        adminCargadores={adminStore.cargadores}
        soporteExterno={soporteExternoList}
        monitores={extraStore.monitores}
        pcsAveria={extraStore.pcsAveria}
        perifericos={extraStore.perifericos}
        cargadores={extraStore.cargadores}
        impresoras={store.impresoras}
        telefonos={store.telefonos}
        onSelectAdminEquipo={(item) => {
          const targetTab: AdminTab =
            item.sede === 'municipios_atlantico' ? 'admin_municipios' : 'admin_edificio';
          setArea('administrativo');
          setAdminTab(targetTab);
          setPendingEdit({ tab: targetTab, id: item.id });
        }}
        onSelectAdminMonitor={(item) => {
          setArea('administrativo');
          setAdminTab('admin_monitores');
          setPendingEdit({ tab: 'admin_monitores', id: item.id });
        }}
        onSelectAdminCargador={(item) => {
          setArea('administrativo');
          setAdminTab('admin_cargadores');
          setPendingEdit({ tab: 'admin_cargadores', id: item.id });
        }}
        onSelectSoporteExterno={() => {
          setArea('bodega');
          setActiveTab('soporte_externo');
        }}
        onSelectMonitor={() => {
          setArea('bodega');
          setActiveTab('monitores');
        }}
        onSelectPcAveria={() => {
          setArea('bodega');
          setActiveTab('pc_averia');
        }}
        onSelectPeriferico={() => {
          setArea('bodega');
          setActiveTab('perifericos');
        }}
        onSelectCargador={() => {
          setArea('bodega');
          setActiveTab('cargadores');
        }}
        onSelectImpresora={() => {
          setArea('bodega');
          setActiveTab('impresoras');
        }}
        onSelectTelefono={() => {
          setArea('bodega');
          setActiveTab('telefonos');
        }}
      />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        title={
          deleteTarget?.kind === 'impresora'
            ? '¿Eliminar impresora?'
            : deleteTarget?.kind === 'caso_externo'
              ? '¿Eliminar registro de Soporte Externo?'
              : deleteTarget?.kind === 'monitor'
                ? '¿Eliminar monitor?'
                : deleteTarget?.kind === 'pc_averia'
                  ? '¿Eliminar PC en avería?'
                  : deleteTarget?.kind === 'periferico'
                    ? `¿Eliminar ${deleteTarget.item.tipo.toLowerCase()}?`
                    : deleteTarget?.kind === 'cargador'
                      ? '¿Eliminar cargador?'
                      : deleteTarget?.kind === 'admin_equipo'
                        ? '¿Eliminar equipo administrativo?'
                        : deleteTarget?.kind === 'admin_monitor'
                          ? '¿Eliminar monitor administrativo?'
                          : deleteTarget?.kind === 'admin_cargador'
                            ? '¿Eliminar cargador administrativo?'
                            : '¿Eliminar modelo de teléfono?'
        }
        description={
          deleteTarget?.kind === 'impresora'
            ? `Se eliminará la impresora ${deleteTarget.item.serial} (${deleteTarget.item.marca_modelo}).`
            : deleteTarget?.kind === 'caso_externo'
              ? `Se eliminará el registro ${deleteTarget.item.caso}${deleteTarget.item.cliente ? ` (${deleteTarget.item.cliente})` : ''}.`
              : deleteTarget?.kind === 'monitor'
                ? `Se eliminará el monitor ${deleteTarget.item.serial}.`
                : deleteTarget?.kind === 'pc_averia'
                  ? `Se eliminará el PC ${deleteTarget.item.serial_pc}.`
                  : deleteTarget?.kind === 'periferico'
                    ? `Se eliminará ${deleteTarget.item.tipo} ${deleteTarget.item.serial}.`
                    : deleteTarget?.kind === 'cargador'
                      ? `Se eliminará el cargador ${deleteTarget.item.serial}.`
                      : deleteTarget?.kind === 'admin_equipo'
                        ? `Se eliminará el registro ${deleteTarget.item.serial_cpu ?? deleteTarget.item.serial_monitor ?? deleteTarget.item.responsable ?? ''}.`
                        : deleteTarget?.kind === 'admin_monitor'
                          ? `Se eliminará el monitor ${deleteTarget.item.serial}.`
                          : deleteTarget?.kind === 'admin_cargador'
                            ? `Se eliminará el cargador ${deleteTarget.item.serial}.`
                            : deleteTarget?.kind === 'telefono'
                              ? `Se eliminará el modelo ${deleteTarget.item.modelo} (${deleteTarget.item.cantidad} uds).`
                              : ''
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'impresora') await store.deleteImpresora(deleteTarget.item.id);
          if (deleteTarget.kind === 'telefono') await store.deleteTelefono(deleteTarget.item.id);
          if (deleteTarget.kind === 'caso_externo') {
            await casosStore.deleteCasoExterno(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'monitor') await extraStore.deleteMonitor(deleteTarget.item.id);
          if (deleteTarget.kind === 'pc_averia') {
            await extraStore.deletePcAveria(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'periferico') {
            await extraStore.deletePeriferico(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'cargador') {
            await extraStore.deleteCargador(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'admin_equipo') {
            await adminStore.deleteAdminEquipo(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'admin_monitor') {
            await adminStore.deleteAdminMonitor(deleteTarget.item.id);
          }
          if (deleteTarget.kind === 'admin_cargador') {
            await adminStore.deleteAdminCargador(deleteTarget.item.id);
          }
        }}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        title="Escanear equipo (QR / barras)"
        subtitle="Muestra toda la info y relacionados si ya existe, o abre el formulario para agregarlo"
        onDetected={handleGlobalScanDetected}
        onClose={() => setScannerOpen(false)}
      />

      <ScannedActionModal
        serial={scannedPrompt?.serial ?? null}
        existingMatch={scannedPrompt?.existingMatch ?? null}
        currentTab={area === 'administrativo' ? adminTab : activeTab}
        onOpenExisting={(target) => {
          setScannedPrompt(null);
          if (
            target.tab === 'admin_edificio' ||
            target.tab === 'admin_monitores' ||
            target.tab === 'admin_cargadores' ||
            target.tab === 'admin_municipios'
          ) {
            setArea('administrativo');
            setAdminTab(target.tab);
            setPendingEdit({ tab: target.tab, id: target.id });
            return;
          }
          setArea('bodega');
          setActiveTab(target.tab);
          setPendingEdit({ tab: target.tab, id: target.id });
        }}
        onCreateInTab={(tab, serial) => {
          setScannedPrompt(null);
          if (
            tab === 'admin_edificio' ||
            tab === 'admin_monitores' ||
            tab === 'admin_cargadores' ||
            tab === 'admin_municipios'
          ) {
            setArea('administrativo');
            setAdminTab(tab);
            setPendingPrefill({ tab, serial });
            store.pushToast('success', `Serial ${serial} escaneado. Completa los datos y guarda.`);
            return;
          }
          setArea('bodega');
          setActiveTab(tab);
          setPendingPrefill({ tab, serial });
          store.pushToast('success', `Serial ${serial} escaneado. Completa los datos y guarda.`);
        }}
        onMoveItem={handleMoveScannedItem}
        onScanAgain={() => {
          setScannedPrompt(null);
          setScannerOpen(true);
        }}
        onClose={() => setScannedPrompt(null)}
      />

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </>
  );
}
