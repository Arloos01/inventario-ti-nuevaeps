import { describe, expect, it } from 'vitest';
import {
  analyzeTransfer,
  computeDefaultSelectedKeys,
  transferNodeKey,
  type DestinationEntry,
  type DestinationLookup,
  type TransferNode,
} from './transferLogic';

function makeLookup(entries: DestinationEntry[]): DestinationLookup {
  return {
    findByKindAndSerial(kind, serial) {
      const norm = serial.trim().toUpperCase();
      return (
        entries.find(
          (e) => e.kind === kind && e.serial.trim().toUpperCase() === norm
        ) ?? null
      );
    },
  };
}

const pcSrc: TransferNode = {
  kind: 'pc',
  id: 'src-pc-1',
  serial: 'MXL100',
  label: 'PC',
  tab: 'admin_edificio',
};

const monSrc: TransferNode = {
  kind: 'monitor',
  id: 'src-mon-1',
  serial: '3CQ100',
  label: 'Monitor',
  tab: 'admin_monitores',
};

const carSrc: TransferNode = {
  kind: 'cargador',
  id: 'src-car-1',
  serial: 'WHG100',
  label: 'Cargador',
  tab: 'admin_cargadores',
};

describe('transferLogic', () => {
  it('plans normal move for only the specifically selected components and leaves unselected ones behind', () => {
    const lookup = makeLookup([]);
    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(carSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasDuplicates).toBe(false);
    expect(result.hasConflicts).toBe(false);
    expect(result.extraInDest).toHaveLength(0);
    expect(result.actions).toHaveLength(2);
    expect(result.actions.map((a) => `${a.node.serial}:${a.action}`)).toEqual([
      'MXL100:create_and_delete_source',
      'WHG100:create_and_delete_source',
    ]);
    expect(result.skippedSourceItems.map((n) => n.serial)).toEqual(['3CQ100']);
  });

  it('allows selecting only a related component while leaving the scanned primary component behind', () => {
    const lookup = makeLookup([]);
    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      selectedKeys: [transferNodeKey(monSrc)],
      destinationLookup: lookup,
    });

    expect(result.actions).toHaveLength(1);
    expect(result.actions[0].node.serial).toBe('3CQ100');
    expect(result.actions[0].action).toBe('create_and_delete_source');
    expect(result.skippedSourceItems.map((n) => n.serial)).toEqual(['MXL100', 'WHG100']);
  });

  it('detects duplicate in destination with identical complements and plans duplicate removal', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [
          { kind: 'monitor', id: 'dst-mon-1', serial: '3CQ100', label: 'Monitor' },
          { kind: 'cargador', id: 'dst-car-1', serial: 'WHG100', label: 'Cargador' },
        ],
      },
      {
        kind: 'monitor',
        id: 'dst-mon-1',
        serial: '3CQ100',
        complements: [{ kind: 'pc', id: 'dst-pc-1', serial: 'MXL100', label: 'PC' }],
      },
      {
        kind: 'cargador',
        id: 'dst-car-1',
        serial: 'WHG100',
        complements: [{ kind: 'pc', id: 'dst-pc-1', serial: 'MXL100', label: 'PC' }],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(monSrc), transferNodeKey(carSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasDuplicates).toBe(true);
    expect(result.hasConflicts).toBe(false);
    expect(result.missingInDest).toHaveLength(0);
    expect(result.extraInDest).toHaveLength(0);
    expect(result.matchingComplements.map((m) => m.serial)).toEqual(
      expect.arrayContaining(['3CQ100', 'WHG100'])
    );
    expect(result.actions.every((a) => a.action === 'merge_and_delete_source')).toBe(true);
  });

  it('detects missing complements on existing destination item and plans passing them', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: ' mxl100 ',
        complements: [
          { kind: 'monitor', id: 'dst-mon-1', serial: '3CQ100', label: 'Monitor' },
        ],
      },
      {
        kind: 'monitor',
        id: 'dst-mon-1',
        serial: '3CQ100',
        complements: [{ kind: 'pc', id: 'dst-pc-1', serial: 'MXL100', label: 'PC' }],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(carSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasDuplicates).toBe(true);
    expect(result.hasConflicts).toBe(false);
    expect(result.matchingComplements.map((m) => m.serial)).toEqual(['3CQ100']);
    expect(result.missingInDest.map((m) => m.serial)).toEqual(['WHG100']);
    expect(result.actions.map((a) => `${a.node.serial}:${a.action}`)).toEqual([
      'MXL100:merge_and_delete_source',
      'WHG100:create_and_delete_source',
    ]);
  });

  it('reuses and links a missing complement that already exists unlinked in destination', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [],
      },
      {
        kind: 'cargador',
        id: 'dst-car-1',
        serial: 'WHG100',
        complements: [],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, carSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(carSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasConflicts).toBe(false);
    expect(result.missingInDest.map((m) => m.serial)).toEqual(['WHG100']);
    expect(result.actions.map((a) => `${a.node.serial}:${a.action}:${a.destId}`)).toEqual([
      'MXL100:merge_and_delete_source:dst-pc-1',
      'WHG100:merge_and_delete_source:dst-car-1',
    ]);
  });

  it('reports a conflict message when destination already has a DIFFERENT component of the same type', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [
          { kind: 'monitor', id: 'dst-mon-other', serial: '3CQ999', label: 'Monitor' },
        ],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(monSrc), transferNodeKey(carSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasDuplicates).toBe(true);
    expect(result.hasConflicts).toBe(true);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({
      itemSerial: 'MXL100',
      complementKind: 'monitor',
      sourceSerial: '3CQ100',
      destSerial: '3CQ999',
    });
    expect(result.conflicts[0].message).toContain('3CQ999');
    expect(result.conflicts[0].message).toContain('3CQ100');
    // Conflicting monitor should be marked blocked so it does not silently overwrite 3CQ999
    const monAction = result.actions.find((a) => a.node.serial === '3CQ100');
    expect(monAction?.action).toBe('conflict_blocked');
    // Non-conflicting missing charger still detected and allowed
    expect(result.missingInDest.map((m) => m.serial)).toEqual(['WHG100']);
  });

  it('reports a conflict when a selected complement already exists in destination linked to a DIFFERENT PC', () => {
    const lookup = makeLookup([
      {
        kind: 'monitor',
        id: 'dst-mon-1',
        serial: '3CQ100',
        complements: [
          { kind: 'pc', id: 'dst-pc-other', serial: 'MXL999', label: 'PC' },
        ],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc],
      selectedKeys: [transferNodeKey(pcSrc), transferNodeKey(monSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasConflicts).toBe(true);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({
      itemSerial: '3CQ100',
      complementKind: 'pc',
      sourceSerial: 'MXL100',
      destSerial: 'MXL999',
    });
  });

  it('notifies when destination item already has another component that source does not have', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [
          { kind: 'monitor', id: 'dst-mon-extra', serial: '3CQ777', label: 'Monitor' },
        ],
      },
    ]);

    const result = analyzeTransfer({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc], // source PC has NO monitor
      selectedKeys: [transferNodeKey(pcSrc)],
      destinationLookup: lookup,
    });

    expect(result.hasDuplicates).toBe(true);
    expect(result.hasConflicts).toBe(false);
    expect(result.extraInDest).toHaveLength(1);
    expect(result.extraInDest[0]).toMatchObject({
      itemSerial: 'MXL100',
      destSerial: '3CQ777',
      complementLabel: 'Monitor',
    });
    expect(result.extraInDest[0].message).toContain('3CQ777');
  });

  it('defaults to ONLY the primary item when primary does not exist in destination', () => {
    const lookup = makeLookup([]);
    const keys = computeDefaultSelectedKeys({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      destinationLookup: lookup,
    });

    expect(keys).toEqual([transferNodeKey(pcSrc)]);
  });

  it('defaults to primary + matching + non-conflicting missing complements when primary already exists in destination', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [
          { kind: 'monitor', id: 'dst-mon-other', serial: '3CQ999', label: 'Monitor' },
        ],
      },
    ]);

    const keys = computeDefaultSelectedKeys({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      destinationLookup: lookup,
    });

    // PC (duplicate to clean) + WHG100 (missing in dest, no conflict), NOT 3CQ100 (conflicts with 3CQ999)
    expect(keys).toEqual([transferNodeKey(pcSrc), transferNodeKey(carSrc)]);
  });

  it('includes matching duplicate complements by default when primary already exists in destination', () => {
    const lookup = makeLookup([
      {
        kind: 'pc',
        id: 'dst-pc-1',
        serial: 'MXL100',
        complements: [
          { kind: 'monitor', id: 'dst-mon-1', serial: '3CQ100', label: 'Monitor' },
        ],
      },
      {
        kind: 'monitor',
        id: 'dst-mon-1',
        serial: '3CQ100',
        complements: [{ kind: 'pc', id: 'dst-pc-1', serial: 'MXL100', label: 'PC' }],
      },
    ]);

    const keys = computeDefaultSelectedKeys({
      destination: 'bodega',
      primaryKey: transferNodeKey(pcSrc),
      sourceItems: [pcSrc, monSrc, carSrc],
      destinationLookup: lookup,
    });

    expect(keys).toEqual([
      transferNodeKey(pcSrc),
      transferNodeKey(monSrc),
      transferNodeKey(carSrc),
    ]);
  });
});
