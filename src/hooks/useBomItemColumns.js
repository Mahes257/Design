import { useEffect, useMemo, useState } from 'react';
import {
  createDefaultColumns,
  loadColumns,
  nextColumnId,
  saveColumns,
  visibleColumns,
} from '../services/bom/bomItemColumns';

/**
 * Shared BOM Items column state: definitions, order and visibility.
 * Persisted on its own key, so item data is never rewritten by a change here.
 */
export default function useBomItemColumns() {
  const [columns, setColumns] = useState(loadColumns);

  useEffect(() => {
    saveColumns(columns);
  }, [columns]);

  const value = useMemo(() => {
    const sorted = [...columns].sort((a, b) => a.order - b.order);

    const normalizeOrder = (rows) => rows.map((row, index) => ({ ...row, order: index + 1 }));

    const addColumn = ({ name, type, options = [] }) => {
      const clean = String(name || '').trim();
      if (!clean) return { error: 'Column name is required.' };
      if (sorted.some((row) => row.name.toLowerCase() === clean.toLowerCase())) {
        return { error: `A column named "${clean}" already exists.` };
      }
      if (!type) return { error: 'Column type is required.' };
      const choices = Array.isArray(options) ? options.map((option) => String(option).trim()).filter(Boolean) : [];
      if (type === 'dropdown' && choices.length === 0) {
        return { error: 'Add at least one dropdown option.' };
      }
      const column = {
        id: nextColumnId(sorted),
        key: '',
        name: clean,
        type,
        width: type === 'checkbox' ? 90 : 120,
        visible: true,
        mandatory: false,
        system: false,
        order: sorted.length + 1,
        options: choices,
      };
      setColumns((previous) => [...previous, column]);
      return { column };
    };

    const updateColumn = (id, patch) => {
      const current = sorted.find((row) => row.id === id);
      if (!current) return { error: 'Column not found.' };
      if (patch.name != null) {
        const clean = String(patch.name).trim();
        if (!clean) return { error: 'Column name is required.' };
        const duplicate = sorted.find(
          (row) => row.id !== id && row.name.toLowerCase() === clean.toLowerCase(),
        );
        if (duplicate) return { error: `A column named "${clean}" already exists.` };
        patch = { ...patch, name: clean };
      }
      setColumns((previous) => previous.map((row) => (row.id === id ? { ...row, ...patch } : row)));
      return { column: { ...current, ...patch } };
    };

    const toggleColumn = (id, visible) => {
      setColumns((previous) =>
        previous.map((row) => (row.id === id ? { ...row, visible: Boolean(visible) } : row)),
      );
    };

    const removeColumn = (id) => {
      const current = sorted.find((row) => row.id === id);
      if (!current) return { error: 'Column not found.' };
      if (current.system) return { error: 'System columns cannot be deleted.' };
      setColumns((previous) =>
        normalizeOrder(previous.filter((row) => row.id !== id)),
      );
      return { ok: true };
    };

    const moveColumn = (id, offset) => {
      setColumns((previous) => {
        const rows = [...previous].sort((a, b) => a.order - b.order);
        const index = rows.findIndex((row) => row.id === id);
        const target = index + offset;
        if (index < 0 || target < 0 || target >= rows.length) return previous;
        [rows[index], rows[target]] = [rows[target], rows[index]];
        return normalizeOrder(rows);
      });
    };

    const reorderColumn = (sourceId, targetId) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      setColumns((previous) => {
        const rows = [...previous].sort((a, b) => a.order - b.order);
        const from = rows.findIndex((row) => row.id === sourceId);
        const to = rows.findIndex((row) => row.id === targetId);
        if (from < 0 || to < 0) return previous;
        const [moved] = rows.splice(from, 1);
        rows.splice(to, 0, moved);
        return normalizeOrder(rows);
      });
    };

    const resetColumns = () => setColumns(createDefaultColumns());

    return {
      columns: sorted,
      visibleColumns: visibleColumns(sorted),
      addColumn,
      updateColumn,
      toggleColumn,
      removeColumn,
      moveColumn,
      reorderColumn,
      resetColumns,
    };
  }, [columns]);

  return value;
}
