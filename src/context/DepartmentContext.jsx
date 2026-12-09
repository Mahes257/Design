import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createDefaultDepartments,
  findDepartmentByName,
  findDepartmentById,
  loadDepartments,
  nextDepartmentId,
  saveDepartments,
} from '../services/departments/departmentService';

/**
 * Department configuration state.
 *
 * The list is shared by the Request Register tabs, the request form department
 * selectors and the department manager drawer. It persists on its own key, so
 * adding or renaming a department never touches request records.
 */
const DepartmentContext = createContext(null);

/** Names the user deleted, so old request names do not bring them back. */
const REMOVED_NAMES_KEY = 'md-department-removed-names-v1';

function loadRemovedNames() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REMOVED_NAMES_KEY));
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function DepartmentProvider({ children }) {
  const [departments, setDepartments] = useState(loadDepartments);
  const [removedNames, setRemovedNames] = useState(loadRemovedNames);

  useEffect(() => {
    saveDepartments(departments);
  }, [departments]);

  useEffect(() => {
    try {
      localStorage.setItem(REMOVED_NAMES_KEY, JSON.stringify(removedNames));
    } catch {
      // Storage can be unavailable; the list still works for this session.
    }
  }, [removedNames]);

  const value = useMemo(() => {
    const sorted = [...departments].sort((a, b) => a.order - b.order);
    const activeDepartments = sorted.filter((row) => row.active);

    const addDepartment = ({ name, code = '', description = '', active = true }) => {
      const clean = String(name || '').trim();
      if (!clean) return { error: 'Department name is required.' };
      if (findDepartmentByName(departments, clean)) {
        return { error: `A department named "${clean}" already exists.` };
      }
      if (removedNames.includes(clean.toLowerCase())) {
        setRemovedNames((previous) => previous.filter((name) => name !== clean.toLowerCase()));
      }
      const row = {
        id: nextDepartmentId(departments),
        name: clean,
        code: String(code || '').trim(),
        description: String(description || '').trim(),
        active: active !== false,
        order: departments.length + 1,
        system: false,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDepartments((previous) => [...previous, row]);
      return { department: row };
    };

    const updateDepartment = (id, patch) => {
      const current = findDepartmentById(departments, id);
      if (!current) return { error: 'Department not found.' };
      const nextName = patch.name != null ? String(patch.name).trim() : current.name;
      if (!nextName) return { error: 'Department name is required.' };
      const duplicate = findDepartmentByName(departments, nextName, id);
      if (duplicate) return { error: `A department named "${nextName}" already exists.` };
      const renamedFrom = current.name !== nextName ? current.name : '';
      setDepartments((previous) =>
        previous.map((row) => (row.id === id ? { ...row, ...patch, name: nextName } : row)),
      );
      return { department: { ...current, ...patch, name: nextName }, renamedFrom };
    };

    const setDepartmentActive = (id, active) => {
      setDepartments((previous) =>
        previous.map((row) => (row.id === id ? { ...row, active: Boolean(active) } : row)),
      );
    };

    const deleteDepartment = (id) => {
      const current = findDepartmentById(departments, id);
      if (!current) return { error: 'Department not found.' };
      setDepartments((previous) =>
        previous
          .filter((row) => row.id !== id)
          .map((row, index) => ({ ...row, order: index + 1 })),
      );
      setRemovedNames((previous) =>
        previous.includes(current.name.toLowerCase())
          ? previous
          : [...previous, current.name.toLowerCase()],
      );
      return { ok: true };
    };

    const moveDepartment = (id, offset) => {
      setDepartments((previous) => {
        const rows = [...previous].sort((a, b) => a.order - b.order);
        const index = rows.findIndex((row) => row.id === id);
        const target = index + offset;
        if (index < 0 || target < 0 || target >= rows.length) return previous;
        [rows[index], rows[target]] = [rows[target], rows[index]];
        return rows.map((row, order) => ({ ...row, order: order + 1 }));
      });
    };

    /**
     * Adds a department for every name found on existing requests that is not
     * in the list yet, so older records always have a tab of their own.
     */
    const ensureDepartments = (names = []) => {
      setDepartments((previous) => {
        const next = [...previous];
        let changed = false;
        names.forEach((rawName) => {
          const name = String(rawName || '').trim();
          if (!name || findDepartmentByName(next, name)) return;
          if (removedNames.includes(name.toLowerCase())) return;
          next.push({
            id: nextDepartmentId(next),
            name,
            code: '',
            description: 'Added from an existing request record.',
            active: true,
            order: next.length + 1,
            system: false,
            createdAt: new Date().toISOString().slice(0, 10),
          });
          changed = true;
        });
        return changed ? next : previous;
      });
    };

    const resetDepartments = () => setDepartments(createDefaultDepartments());

    return {
      departments: sorted,
      activeDepartments,
      addDepartment,
      updateDepartment,
      setDepartmentActive,
      deleteDepartment,
      moveDepartment,
      ensureDepartments,
      resetDepartments,
    };
  }, [departments, removedNames]);

  return <DepartmentContext.Provider value={value}>{children}</DepartmentContext.Provider>;
}

export function useDepartments() {
  const context = useContext(DepartmentContext);
  if (!context) throw new Error('useDepartments must be used inside DepartmentProvider');
  return context;
}
