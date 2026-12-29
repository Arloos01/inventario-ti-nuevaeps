import type { ScanTargetTab } from '../components/ScannedActionModal';

export type TransferKind = 'pc' | 'monitor' | 'cargador';
export type TransferArea = 'bodega' | 'administrativo';

export interface TransferNode {
  kind: TransferKind;
  id: string;
  serial: string;
  label: string;
  tab: ScanTargetTab;
}

export interface DestinationComplement {
  kind: TransferKind | 'mouse' | 'teclado';
  id: string;
  serial: string;
  label: string;
}

export interface DestinationEntry {
  kind: TransferKind;
  id: string;
  serial: string;
  complements: DestinationComplement[];
}

export interface DestinationLookup {
  findByKindAndSerial: (kind: TransferKind, serial: string) => DestinationEntry | null;
}

export interface TransferConflict {
  itemSerial: string;
  itemLabel: string;
  complementKind: TransferKind;
  complementLabel: string;
  sourceSerial: string;
  destSerial: string;
  message: string;
}

export interface TransferExtraInDest {
  itemSerial: string;
  itemLabel: string;
  complementKind: TransferKind | 'mouse' | 'teclado';
  complementLabel: string;
  destSerial: string;
  message: string;
}

export type PlannedActionKind =
  | 'create_and_delete_source'
  | 'merge_and_delete_source'
  | 'conflict_blocked';

export interface PlannedTransferAction {
  node: TransferNode;
  action: PlannedActionKind;
  destId: string | null;
}

export interface TransferAnalysis {
  destination: TransferArea;
  hasDuplicates: boolean;
  hasConflicts: boolean;
  matchingComplements: TransferNode[];
  missingInDest: TransferNode[];
  conflicts: TransferConflict[];
  extraInDest: TransferExtraInDest[];
  actions: PlannedTransferAction[];
  skippedSourceItems: TransferNode[];
}

export interface AnalyzeTransferInput {
  destination: TransferArea;
  primaryKey: string;
  sourceItems: TransferNode[];
  selectedKeys: string[];
  destinationLookup: DestinationLookup;
}

function normSerial(serial: string): string {
  return serial.trim().toUpperCase();
}

export function transferNodeKey(node: Pick<TransferNode, 'kind' | 'id'>): string {
  return `${node.kind}:${node.id}`;
}

export function analyzeTransfer(input: AnalyzeTransferInput): TransferAnalysis {
  const { destination, primaryKey, sourceItems, selectedKeys, destinationLookup } = input;
  const destName = destination === 'bodega' ? 'Bodega' : 'Edificio Administrativo';
  const selectedSet = new Set(selectedKeys);
  const selectedItems = sourceItems.filter((n) => selectedSet.has(transferNodeKey(n)));
  const skippedSourceItems = sourceItems.filter((n) => !selectedSet.has(transferNodeKey(n)));

  let hasDuplicates = false;
  const matchingMap = new Map<string, TransferNode>();
  const missingMap = new Map<string, TransferNode>();
  const conflictMap = new Map<string, TransferConflict>();
  const extraMap = new Map<string, TransferExtraInDest>();
  const blockedKeys = new Set<string>();

  for (const node of selectedItems) {
    const nodeKey = transferNodeKey(node);
    const destEntry = destinationLookup.findByKindAndSerial(node.kind, node.serial);
    if (!destEntry) continue;

    hasDuplicates = true;
    const sourceComplements = sourceItems.filter((other) => transferNodeKey(other) !== nodeKey);

    for (const srcComp of sourceComplements) {
      const srcCompKey = transferNodeKey(srcComp);
      const isPrimarySelf = srcCompKey === primaryKey && selectedSet.has(primaryKey);
      const sameKindInDest = destEntry.complements.filter((c) => c.kind === srcComp.kind);
      const exactMatch = sameKindInDest.find(
        (c) => normSerial(c.serial) === normSerial(srcComp.serial)
      );

      if (exactMatch) {
        if (!isPrimarySelf) matchingMap.set(srcCompKey, srcComp);
        continue;
      }

      if (sameKindInDest.length > 0) {
        const diffDest = sameKindInDest[0];
        const conflictKey = `${normSerial(node.serial)}|${srcComp.kind}|${normSerial(srcComp.serial)}|${normSerial(diffDest.serial)}`;
        if (!conflictMap.has(conflictKey)) {
          conflictMap.set(conflictKey, {
            itemSerial: node.serial,
            itemLabel: node.label,
            complementKind: srcComp.kind,
            complementLabel: srcComp.label,
            sourceSerial: srcComp.serial,
            destSerial: diffDest.serial,
            message: `En ${destName}, ${node.label} ${node.serial} ya tiene otro ${srcComp.label} vinculado (${diffDest.serial}) diferente al de origen (${srcComp.serial}).`,
          });
        }
        // Block the conflicting leaf/complement from overwriting the destination's existing link
        if (node.kind === 'pc') {
          blockedKeys.add(srcCompKey);
        } else {
          blockedKeys.add(nodeKey);
        }
        continue;
      }

      // Destination item has NO complement of this kind -> missing in destination
      if (!isPrimarySelf) missingMap.set(srcCompKey, srcComp);
    }

    // Check if destination already has an extra component of a kind not present in source
    for (const destComp of destEntry.complements) {
      const sourceHasSameKind = sourceComplements.some((s) => s.kind === destComp.kind);
      if (sourceHasSameKind) continue;
      const extraKey = `${normSerial(node.serial)}|${destComp.kind}|${normSerial(destComp.serial)}`;
      if (!extraMap.has(extraKey)) {
        extraMap.set(extraKey, {
          itemSerial: node.serial,
          itemLabel: node.label,
          complementKind: destComp.kind,
          complementLabel: destComp.label,
          destSerial: destComp.serial,
          message: `En ${destName}, ${node.label} ${node.serial} ya tiene otro componente vinculado: ${destComp.label} ${destComp.serial}.`,
        });
      }
    }
  }

  // Ensure a complement doesn't show up as both matching and missing
  for (const key of matchingMap.keys()) {
    missingMap.delete(key);
  }

  const actions: PlannedTransferAction[] = selectedItems.map((node) => {
    const key = transferNodeKey(node);
    const destEntry = destinationLookup.findByKindAndSerial(node.kind, node.serial);
    if (blockedKeys.has(key)) {
      return {
        node,
        action: 'conflict_blocked',
        destId: destEntry?.id ?? null,
      };
    }
    if (destEntry) {
      return {
        node,
        action: 'merge_and_delete_source',
        destId: destEntry.id,
      };
    }
    return {
      node,
      action: 'create_and_delete_source',
      destId: null,
    };
  });

  const conflicts = Array.from(conflictMap.values());

  return {
    destination,
    hasDuplicates,
    hasConflicts: conflicts.length > 0,
    matchingComplements: Array.from(matchingMap.values()),
    missingInDest: Array.from(missingMap.values()),
    conflicts,
    extraInDest: Array.from(extraMap.values()),
    actions,
    skippedSourceItems,
  };
}

export function computeDefaultSelectedKeys(
  input: Omit<AnalyzeTransferInput, 'selectedKeys'>
): string[] {
  const { destination, primaryKey, sourceItems, destinationLookup } = input;
  const primaryAnalysis = analyzeTransfer({
    destination,
    primaryKey,
    sourceItems,
    selectedKeys: [primaryKey],
    destinationLookup,
  });

  if (!primaryAnalysis.hasDuplicates) {
    return [primaryKey];
  }

  const keys = [primaryKey];
  const candidates = [
    ...primaryAnalysis.matchingComplements,
    ...primaryAnalysis.missingInDest,
  ];
  for (const candidate of candidates) {
    const key = transferNodeKey(candidate);
    if (keys.includes(key)) continue;
    // Check if adding this complement causes a conflict (e.g. already linked to another PC in dest)
    const testAnalysis = analyzeTransfer({
      destination,
      primaryKey,
      sourceItems,
      selectedKeys: [...keys, key],
      destinationLookup,
    });
    const isBlocked = testAnalysis.actions.some(
      (a) => transferNodeKey(a.node) === key && a.action === 'conflict_blocked'
    );
    if (!isBlocked) {
      keys.push(key);
    }
  }
  return keys;
}
