import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  Cog,
  FilePlus2,
  Flag,
  FolderKanban,
  ListChecks,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Target,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Button, Input, Modal, Select, Textarea } from '../../components/common';
import CollapsibleFormSection, { useRevealInvalidField } from '../../components/common/CollapsibleFormSection';
import EditableStatusField from '../../components/common/EditableStatusField';
import { useStatusOptionSet } from '../../services/statusOptionStore';
import DraftStatusBar from '../../components/drafts/DraftStatusBar';
import useAutoSaveDraft from '../../hooks/useAutoSaveDraft';
import { useProjects } from '../../context/ProjectsContext';
import { useEnquiryRequests } from '../../context/EnquiryRequestContext';
import {
  ENGINEERS,
  MILESTONE_STATUSES,
  PROJECT_MILESTONE_OPTIONS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  TODAY,
  addDays,
  daysBetween,
  formatDate,
  milestoneOption,
  orderedProjectMilestones,
} from '../../data/projectData';

const DOMAIN_OPTIONS = [
  'Machine Design',
  'Product Design',
  'Fabrication Design',
  'Sheet Metal Design',
  'Piping Design',
  'Equipment Design',
  'Automotive Components',
  'Other',
];

const CPR_STATUSES = [
  'Not Started',
  'Draft',
  'Submitted for Review',
  'Approved',
  'On Hold',
];

const DELIVERABLES = [
  'Concept Design',
  '2D Drawings',
  '3D CAD Models',
  'Engineering Calculations',
  'Analysis Reports',
  'Manufacturing Drawings',
  'Engineering BOM',
  'Cost Estimation',
  'Technical Documentation',
];

const ATTACHMENT_GROUPS = [
  {
    key: 'customer-drawings',
    label: 'Customer Drawings',
    hint: 'GA drawings · Interface drawings · Envelope sheets',
  },
  {
    key: 'reference-cad',
    label: 'Reference CAD Files',
    hint: 'STEP · IGES · Native CAD references',
  },
  {
    key: 'specifications',
    label: 'Technical Specifications',
    hint: 'Customer specifications · Standards · Datasheets',
  },
  {
    key: 'pdf',
    label: 'PDF Documents',
    hint: 'Approved reports · Purchase documents · Meeting minutes',
  },
  {
    key: 'images',
    label: 'Reference Images',
    hint: 'Site photos · Product samples · Sketches',
  },
  {
    key: 'supporting',
    label: 'Other Supporting Documents',
    hint: 'Calculations · Checklists · Correspondence',
  },
];

function sameName(left, right) {
  return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
}

function initialForm() {
  return {
    name: '',
    reference: '',
    customer: '',
    department: '',
    product: '',
    sourceEnquiryId: '',
    status: 'New Request',
    description: '',
    domain: 'Machine Design',
    type: 'New Design',
    priority: 'Medium',
    scope: '',
    objectives: '',
    technicalRequirements: '',
    functionalRequirements: '',
    constraints: '',
    operatingConditions: '',
    assumptions: '',
    risks: '',
    dependencies: '',
    remarks: '',
    expectedDeliverables: '',
    start: TODAY,
    target: addDays(TODAY, 90),
    manager: 'R. Kulkarni',
    owner: 'R. Kulkarni',
    responsibilities: '',
    reviewer: 'N. Joshi',
    analysisEngineer: 'A. Iyer',
    manufacturingEngineer: 'K. Pillai',
    engineers: [],
    members: [],
    deliverables: [],
    attachments: [],
    conceptualDesignEnabled: false,
    milestones: [],
    cprReference: '',
    cprStatus: 'Not Started',
    cprOwner: '',
    cprReviewDate: '',
    cprNotes: '',
  };
}

function formFromProject(project) {
  return {
    name: project.name || '',
    reference: project.reference || '',
    customer: project.customer || '',
    department: project.department || '',
    product: project.product || '',
    sourceEnquiryId: project.sourceEnquiryId || '',
    status: project.status || 'Draft',
    description: project.description || '',
    domain: project.domain || 'Machine Design',
    type: project.type || 'New Design',
    priority: project.priority || 'Medium',
    scope: project.scope || '',
    objectives: project.objectives || '',
    technicalRequirements: project.technicalRequirements || '',
    functionalRequirements: project.functionalRequirements || '',
    constraints: project.constraints || '',
    operatingConditions: project.operatingConditions || '',
    assumptions: project.assumptions || '',
    risks: project.risks || '',
    dependencies: project.dependencies || '',
    remarks: project.remarks || '',
    expectedDeliverables: project.expectedDeliverables || '',
    start: project.start || TODAY,
    target: project.target || addDays(TODAY, 90),
    manager: project.manager || 'R. Kulkarni',
    owner: project.owner || project.manager || 'R. Kulkarni',
    responsibilities: project.responsibilities || '',
    reviewer: project.reviewer || 'N. Joshi',
    analysisEngineer: project.analysisEngineer || 'A. Iyer',
    manufacturingEngineer: project.manufacturingEngineer || 'K. Pillai',
    engineers: Array.isArray(project.engineers) ? project.engineers : [],
    members: Array.isArray(project.members) ? project.members : [],
    deliverables: Array.isArray(project.deliverables) ? project.deliverables : [],
    attachments: (project.attachmentFiles || []).map((file, index) => ({
      id: `saved-${index}-${file.name}`,
      category: file.category,
      name: file.name,
      size: file.size,
    })),
    conceptualDesignEnabled: Boolean(project.conceptualDesignEnabled),
    milestones: [],
    cprReference: project.cprReference || '',
    cprStatus: project.cprStatus || 'Not Started',
    cprOwner: project.cprOwner || '',
    cprReviewDate: project.cprReviewDate || '',
    cprNotes: project.cprNotes || '',
  };
}

function formFromProjectWithMilestones(project, milestones) {
  const base = formFromProject(project);
  const rows = orderedProjectMilestones(project.id, milestones).map((row) => ({
    id: row.id,
    name: row.name || '',
    description: row.description || '',
    owner: row.owner || project.manager || 'R. Kulkarni',
    planned: row.planned || '',
    plannedStart: row.plannedStart || row.planned || '',
    actual: row.actual || '',
    progress: Number(row.progress) || 0,
    status: row.status || 'Planned',
    mandatory: Boolean(row.mandatory),
  }));
  return { ...base, milestones: rows };
}

function bumpId(id) {
  const parts = id.split('-');
  const numeric = Number(parts[parts.length - 1]);
  if (!Number.isFinite(numeric)) return id;
  return [...parts.slice(0, -1), String(numeric + 1).padStart(3, '0')].join('-');
}

function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function teamDiscipline(domain) {
  if (domain === 'Sheet Metal Design') return 'Sheet Metal';
  if (domain === 'Piping Design') return 'Piping';
  return 'Mechanical';
}

/**
 * Unified project form — the single place to create a project and its design
 * planning information. Sections:
 *   1 Project Basic Information   5 Project Schedule
 *   2 Customer & Project Details  6 Project Milestones
 *   3 Technical Requirements      7 Documents & Attachments
 *   4 Design Team
 * Milestones are saved into the project milestone store, so one project has
 * exactly one milestone workflow.
 */
export default function NewProjectForm({ project = null } = {}) {
  const navigate = useNavigate();
  const {
    team,
    projects,
    milestones: allMilestones,
    addProject,
    updateProject,
    addMember,
    nextProjectId,
    syncProjectMilestones,
  } = useProjects();
  const { markConverted } = useEnquiryRequests();

  const draftMode = Boolean(project) && project.status === 'Draft';
  const [projectId, setProjectId] = useState(() => project?.id || nextProjectId());
  const [form, setForm] = useState(() =>
    project ? formFromProjectWithMilestones(project, allMilestones) : initialForm(),
  );
  const [initialSnapshot] = useState(() =>
    JSON.stringify(
      project ? formFromProjectWithMilestones(project, allMilestones) : initialForm(),
    ),
  );
  const lastSavedRef = useRef(initialSnapshot);
  const [openSections, setOpenSections] = useState({
    basic: false,
    customer: false,
    technical: false,
    team: false,
    schedule: false,
    milestones: false,
  });
  const [errors, setErrors] = useState({});
  useRevealInvalidField(errors);
  const [banner, setBanner] = useState(null);
  const [memberDraft, setMemberDraft] = useState('V. Sharma');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saveState, setSaveState] = useState(draftMode ? 'saved' : '');
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [milestoneDialog, setMilestoneDialog] = useState(null);
  const [milestoneError, setMilestoneError] = useState('');
  const [milestoneQuery, setMilestoneQuery] = useState('');
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const { options: statusChoices, add: addStatus } = useStatusOptionSet('project', [
    'Draft',
    ...PROJECT_STATUSES,
    'On Hold',
    'Cancelled',
  ]);
  const { options: cprStatusChoices, add: addCprStatus } = useStatusOptionSet('project-cpr', CPR_STATUSES);
  const draft = useAutoSaveDraft({
    moduleKey: 'project-management',
    formKey: 'project-create',
    route: '/projects/new-project',
    title: 'Project draft',
    data: { form, projectId },
    enabled: !project,
    onRestore: (saved) => {
      if (saved.form) setForm((previous) => ({ ...previous, ...saved.form }));
      if (saved.projectId) setProjectId(saved.projectId);
    },
    onReset: () => {
      setForm(initialForm());
      setErrors({});
      setBanner(null);
    },
  });
  const finalizedRef = useRef(false);

  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const toggleInList = (key, value) =>
    setForm((previous) => ({
      ...previous,
      [key]: previous[key].includes(value)
        ? previous[key].filter((item) => item !== value)
        : [...previous[key], value],
    }));

  const durationLabel = useMemo(() => {
    if (!form.start || !form.target) return '—';
    const days = daysBetween(form.start, form.target);
    if (days < 0) return 'Check dates';
    if (days === 0) return 'Same day';
    return `${days} days · ${Math.round((days / 7) * 10) / 10} weeks`;
  }, [form.start, form.target]);

  const toggleSection = (key) =>
    setOpenSections((previous) => ({ ...previous, [key]: !previous[key] }));

  const isDirty = JSON.stringify(form) !== initialSnapshot;
  const totalAttachments = form.attachments.length;

  const validateAll = () => {
    const next = {};
    const number = projectId.trim();
    if (!number) next.projectId = 'Project ID is required.';
    else if (projects.some((row) => row.id !== project?.id && String(row.id).toLowerCase() === number.toLowerCase())) {
      next.projectId = 'This project ID already exists. Enter a different number.';
    }
    if (!form.name.trim()) next.name = 'Project name is required.';
    if (!form.customer.trim() && !form.department.trim()) {
      next.customer = 'Customer or department is required.';
    }
    if (!form.manager) next.manager = 'Select a project manager.';
    if (!form.start) next.start = 'Planned start date is required.';
    if (!form.target) next.target = 'Target completion date is required.';
    if (form.start && form.target && form.target < form.start) {
      next.target = 'Target date cannot be earlier than the start date.';
    }
    const names = form.milestones.map((row) => row.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) {
      next.milestones = 'Milestone names must be unique in this project.';
    } else {
      const badRow = form.milestones.find((row) => !row.name.trim() || !row.planned);
      if (badRow) next.milestones = 'Each milestone needs a name and a planned completion date.';
      const badDates = form.milestones.find(
        (row) => row.plannedStart && row.planned && row.plannedStart > row.planned,
      );
      if (!badRow && badDates) {
        next.milestones = 'A milestone cannot complete before its planned start date.';
      }
    }
    return next;
  };

  const buildRecord = (status, values = form) => ({
    ...(project || {}),
    id: projectId.trim(),
    name: values.name.trim(),
    reference: values.reference.trim() || project?.reference || '',
    customer: values.customer.trim(),
    department: values.department.trim(),
    product: values.product.trim() || values.name.trim(),
    sourceEnquiryId: values.sourceEnquiryId.trim(),
    cprReference: values.cprReference.trim(),
    cprStatus: values.cprStatus,
    cprOwner: values.cprOwner,
    cprReviewDate: values.cprReviewDate,
    cprNotes: values.cprNotes.trim(),
    description: values.description.trim(),
    domain: values.domain,
    scope: values.scope.trim(),
    objectives: values.objectives.trim(),
    technicalRequirements: values.technicalRequirements.trim(),
    functionalRequirements: values.functionalRequirements.trim(),
    constraints: values.constraints.trim(),
    operatingConditions: values.operatingConditions.trim(),
    assumptions: values.assumptions.trim(),
    risks: values.risks.trim(),
    dependencies: values.dependencies.trim(),
    remarks: values.remarks.trim(),
    expectedDeliverables: values.expectedDeliverables.trim(),
    type: values.type,
    priority: values.priority,
    manager: values.manager,
    owner: values.owner,
    responsibilities: values.responsibilities.trim(),
    reviewer: values.reviewer,
    analysisEngineer: values.analysisEngineer,
    manufacturingEngineer: values.manufacturingEngineer,
    engineers: values.engineers,
    members: values.members,
    deliverables: values.deliverables,
    conceptualDesignEnabled: values.milestones.some((row) =>
      sameName(row.name, 'Conceptual Design'),
    ),
    start: values.start || TODAY,
    target: values.target || addDays(TODAY, 90),
    progress: 0,
    status: status || values.status || 'New Request',
    delayed: false,
    archived: false,
    attachments: values.attachments.length,
    attachmentFiles: values.attachments.map(({ category, name, size }) => ({ category, name, size })),
  });

  /** Milestone rows for the store. The first enabled stage enters the workflow. */
  const milestoneRows = (values = form, status = 'Draft') =>
    values.milestones.map((row, index) => {
      const entered =
        status !== 'Draft' && index === 0 && row.status === 'Planned'
          ? { status: 'On Track' }
          : {};
      return {
        id: row.id || '',
        name: row.name.trim(),
        description: row.description?.trim() || '',
        owner: row.owner || values.manager,
        planned: row.planned,
        plannedStart: row.plannedStart || row.planned,
        actual: row.actual || '',
        progress: Number(row.progress) || 0,
        status: row.status || 'Planned',
        order: index,
        ...entered,
      };
    });

  // Draft auto-save: every edit of an existing draft is persisted shortly after typing.
  useEffect(() => {
    if (!draftMode) return undefined;
    const serialized = JSON.stringify(form);
    if (serialized === lastSavedRef.current) return undefined;
    setSaveState('saving');
    const timer = setTimeout(() => {
      const record = buildRecord('Draft');
      updateProject(project.id, record, { silent: true });
      syncProjectMilestones(project.id, milestoneRows(form, 'Draft'));
      lastSavedRef.current = serialized;
      setSaveState('saved');
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, draftMode, project?.id]);

  // Leaving the draft before the debounce fires must not lose the latest edits.
  const latestFormRef = useRef(form);
  latestFormRef.current = form;
  useEffect(() => {
    if (!draftMode) return undefined;
    return () => {
      if (finalizedRef.current) return;
      const values = latestFormRef.current;
      if (JSON.stringify(values) === lastSavedRef.current) return;
      updateProject(project.id, buildRecord('Draft', values), { silent: true });
      syncProjectMilestones(project.id, milestoneRows(values, 'Draft'));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftMode, project?.id]);

  const persistTeam = (record) => {
    if (team.some((member) => member.projectId === record.id)) return;
    const rows = [
      { name: record.manager, role: 'Project Manager' },
      ...record.engineers.map((name) => ({ name, role: 'Design Engineer' })),
      { name: record.reviewer, role: 'Simulation Engineer' },
      { name: record.analysisEngineer, role: 'Design Engineer' },
      { name: record.manufacturingEngineer, role: 'Design Engineer' },
      ...record.members.map((name) => ({ name, role: 'Team Member' })),
    ].filter((row, index, list) => row.name && list.findIndex((item) => item.name === row.name) === index);

    const highest = team.reduce((max, row) => {
      const numeric = Number(String(row.id).split('-').pop());
      return Number.isFinite(numeric) && numeric > max ? numeric : max;
    }, 100);

    rows.forEach((row, index) => {
      addMember({
        id: `TM-${highest + index + 1}`,
        name: row.name,
        role: row.role,
        discipline: teamDiscipline(record.domain),
        projectId: record.id,
        responsibilities:
          row.role === 'Project Manager'
            ? 'Project planning, customer interface and design sign-off'
            : `Assigned to ${record.name}`,
        allocation: row.role === 'Project Manager' ? 40 : 50,
      });
    });
  };

  const persistProject = (status) => {
    const record = buildRecord(status);
    if (project) {
      updateProject(project.id, record, { silent: true });
    } else {
      addProject(record);
    }
    syncProjectMilestones(record.id, milestoneRows(form, status));
    persistTeam(record);
    return record;
  };

  const resetForm = () => {
    setForm(initialForm());
    setErrors({});
  };

  const showError = (message, nextErrors) => {
    setErrors(nextErrors);
    setBanner({ tone: 'error', message });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveDraft = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Project name is required to identify the draft.';
    if (!form.customer.trim() && !form.department.trim()) {
      next.customer = 'Customer or department is required for the draft record.';
    }
    if (Object.keys(next).length > 0) {
      showError('Add a project name and customer or department before saving the draft.', next);
      return;
    }

    const record = persistProject('Draft');
    if (!project) draft.clearDraft();
    lastSavedRef.current = JSON.stringify(form);
    setSaveState('saved');
    setBanner({
      tone: 'success',
      message: project
        ? `Draft ${record.id} saved. Status remains Draft until Create Project is confirmed.`
        : `Draft ${record.id} saved with Draft status. It is listed in Project List and can be edited or submitted later.`,
      draftId: project ? undefined : record.id,
    });
    if (!project) {
      resetForm();
      setProjectId(bumpId(record.id));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveProject = (mode) => {
    const next = validateAll();
    if (Object.keys(next).length > 0) {
      showError('Complete the required project fields before saving.', next);
      return;
    }

    const nextStatus = draftMode
      ? 'New Request'
      : form.status === 'Draft'
        ? 'New Request'
        : form.status || 'New Request';

    // A request can only own one project: an existing draft is promoted in place.
    // A live project stays editable, so only draft promotion needs this guard.
    if (
      draftMode &&
      projects.some((row) => row.id === project.id && row.status !== 'Draft')
    ) {
      showError('This project has already been created.', {});
      return;
    }

    finalizedRef.current = true;
    const record = persistProject(nextStatus);
    draft.clearDraft();

    if (record.sourceRequestId) {
      const result = markConverted(record.sourceRequestId, record.id);
      if (result?.error) {
        showError(result.error, {});
        return;
      }
    }

    navigate(`/projects/all-projects/${record.id}`);
  };

  const requestCancel = () => {
    if (draftMode) {
      // Leaving a draft keeps it: persist the latest edits before returning.
      updateProject(project.id, buildRecord('Draft'), { silent: true });
      syncProjectMilestones(project.id, milestoneRows(form, 'Draft'));
      navigate('/projects');
      return;
    }
    if (isDirty) {
      setConfirmCancel(true);
      return;
    }
    navigate('/projects');
  };

  const addFiles = (category, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setForm((previous) => ({
      ...previous,
      attachments: [
        ...previous.attachments,
        ...files.map((file, index) => ({
          id: `${Date.now()}-${index}-${file.name}`,
          category,
          name: file.name,
          size: file.size,
        })),
      ],
    }));
  };

  const removeAttachment = (id) =>
    setForm((previous) => ({
      ...previous,
      attachments: previous.attachments.filter((file) => file.id !== id),
    }));

  const addTeamMember = () => {
    const name = memberDraft;
    if (!name) return;
    setForm((previous) =>
      previous.members.includes(name)
        ? previous
        : { ...previous, members: [...previous.members, name] },
    );
  };

  /* ------------------------------------------------------- milestones */

  const openMilestone = (index = null) => {
    setMilestoneError('');
    setMilestoneOpen(false);
    if (index === null) {
      setMilestoneQuery('');
      setMilestoneDialog({
        index: null,
        name: '',
        description: '',
        owner: form.manager,
        plannedStart: form.start || TODAY,
        planned: form.target || addDays(TODAY, 30),
        status: 'Planned',
      });
      return;
    }
    const row = form.milestones[index];
    setMilestoneQuery(row.name);
    setMilestoneDialog({ ...row, index });
  };

  const saveMilestone = () => {
    const draft = milestoneDialog;
    const name = String(draft?.name || '').trim();
    if (!name) {
      setMilestoneError('Milestone name is required.');
      return;
    }
    const duplicate = form.milestones.some(
      (row, index) => index !== draft.index && sameName(row.name, name),
    );
    if (duplicate) {
      setMilestoneError(`"${name}" is already in this project. Milestone names must be unique.`);
      return;
    }
    if (!draft.planned) {
      setMilestoneError('Planned completion date is required.');
      return;
    }
    if (draft.plannedStart && draft.planned && draft.plannedStart > draft.planned) {
      setMilestoneError('Planned completion cannot be earlier than the planned start.');
      return;
    }
    const option = milestoneOption(name);
    const record = {
      id: draft.id || '',
      name,
      description: (draft.description?.trim() || option?.description || ''),
      owner: draft.owner || form.manager,
      plannedStart: draft.plannedStart || draft.planned,
      planned: draft.planned,
      // Existing records keep their stored actual date and progress; new rows do not set them.
      ...(draft.actual ? { actual: draft.actual } : {}),
      ...(draft.progress !== undefined ? { progress: draft.progress } : {}),
      status: draft.status || 'Planned',
      mandatory: false,
    };
    setForm((previous) => {
      const rows = [...previous.milestones];
      if (draft.index === null) rows.push(record);
      else rows[draft.index] = record;
      return { ...previous, milestones: rows };
    });
    setMilestoneDialog(null);
    setMilestoneError('');
  };

  const removeMilestoneRow = (index) =>
    setForm((previous) => ({
      ...previous,
      milestones: previous.milestones.filter((row, rowIndex) => rowIndex !== index),
    }));

  const moveMilestone = (index, delta) =>
    setForm((previous) => {
      const target = index + delta;
      if (target < 0 || target >= previous.milestones.length) return previous;
      const rows = [...previous.milestones];
      [rows[index], rows[target]] = [rows[target], rows[index]];
      return { ...previous, milestones: rows };
    });

  /* --------------------------------- conceptual chip and milestone picker */
  const conceptualRow = form.milestones.find((row) => sameName(row.name, 'Conceptual Design'));

  const toggleConceptual = () => {
    if (conceptualRow) {
      if (conceptualRow.status !== 'Planned') {
        setBanner({
          tone: 'error',
          message:
            'Conceptual Design has already started. Complete it, or keep it in the project workflow.',
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setForm((previous) => ({
        ...previous,
        milestones: previous.milestones.filter((row) => !sameName(row.name, 'Conceptual Design')),
      }));
      return;
    }
    const option = milestoneOption('Conceptual Design');
    setForm((previous) => ({
      ...previous,
      milestones: [
        {
          id: '',
          name: 'Conceptual Design',
          description: option?.description || '',
          owner: previous.manager,
          plannedStart: previous.start || TODAY,
          planned: addDays(previous.start || TODAY, 14),
          status: 'Planned',
          mandatory: false,
        },
        ...previous.milestones,
      ],
    }));
  };

  const milestoneQueryText = milestoneQuery.trim();
  const usedMilestoneNames = form.milestones
    .filter((row, index) => index !== milestoneDialog?.index)
    .map((row) => row.name.trim().toLowerCase());
  const pickedOptions = PROJECT_MILESTONE_OPTIONS.filter(
    (option) =>
      option.name.toLowerCase().includes(milestoneQueryText.toLowerCase()) &&
      !usedMilestoneNames.includes(option.name.toLowerCase()),
  );
  const queryIsExistingOption = PROJECT_MILESTONE_OPTIONS.some(
    (option) => option.name.toLowerCase() === milestoneQueryText.toLowerCase(),
  );
  const queryIsDuplicate = usedMilestoneNames.includes(milestoneQueryText.toLowerCase());
  const canCreateMilestone = Boolean(milestoneQueryText) && !queryIsExistingOption && !queryIsDuplicate;

  const pickMilestoneOption = (option) => {
    setMilestoneDialog((previous) => ({
      ...previous,
      name: option.name,
      description: previous.description?.trim() ? previous.description : option.description,
    }));
    setMilestoneQuery(option.name);
    setMilestoneOpen(false);
  };

  const createMilestoneFromQuery = () => {
    if (!canCreateMilestone) return;
    setMilestoneDialog((previous) => ({ ...previous, name: milestoneQueryText }));
    setMilestoneQuery(milestoneQueryText);
    setMilestoneOpen(false);
  };

  const sectionCard = (key, icon, title, subtitle, body) => (
    <CollapsibleFormSection
      key={key}
      id={key}
      icon={icon}
      title={title}
      description={subtitle}
      open={Boolean(openSections[key])}
      onToggle={() => toggleSection(key)}
    >
      {body}
    </CollapsibleFormSection>
  );

  return (
    <>
      {banner && (
        <div className={`form-banner ${banner.tone}`} role="status">
          {banner.tone === 'success' ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
          <span>
            {banner.message}
            {banner.draftId && (
              <button
                type="button"
                className="form-banner-action"
                onClick={() => navigate('/projects')}
              >
                Open Project List <ArrowRight aria-hidden="true" />
              </button>
            )}
          </span>
        </div>
      )}

      <form
        className="np-layout"
        onSubmit={(event) => {
          event.preventDefault();
          if (draftMode) {
            const next = validateAll();
            if (Object.keys(next).length > 0) {
              showError('Complete the required project fields before creating the project.', next);
              return;
            }
            setConfirmCreate(true);
            return;
          }
          saveProject('save');
        }}
        noValidate
      >
        <div className="np-main">
          {project?.sourceRequestId && (
            <section className="np-source-banner">
              <div className="np-source-main">
                <span className={`status-pill ${draftMode ? 'tone-gray' : 'tone-green'}`}>
                  {project.status}
                </span>
                <div>
                  <strong>Source Request {project.sourceRequestId}</strong>
                  <span>
                    {project.sourceRequestSource || project.source || 'Request'}
                    {project.sourceRequestCategory ? ` · ${project.sourceRequestCategory}` : ''}
                    {project.sourceRequestRequester ? ` · ${project.sourceRequestRequester}` : ''}
                  </span>
                </div>
              </div>
              <div className="np-source-actions">
                {draftMode && (
                  <span className={`np-save-state is-${saveState || 'saved'}`} role="status">
                    {saveState === 'saving' ? 'Saving…' : 'All changes saved'}
                  </span>
                )}
                <Link className="qr-inline-link" to={`/customer-sales/requests/${project.sourceRequestId}`}>
                  Open Source Request
                </Link>
              </div>
            </section>
          )}

          <DraftStatusBar draft={draft} label="Project" />

          {sectionCard(
            'basic',
            FolderKanban,
            '1 · Project Basic Information',
            'Identification, product and project status',
            <div className="form-grid">
              <Input
                id="np-project-id"
                label="Project ID"
                value={projectId}
                hint={errors.projectId || 'Generated by default. Change it before saving if needed.'}
                aria-invalid={Boolean(errors.projectId)}
                disabled={Boolean(project)}
                onChange={(event) => {
                  setProjectId(event.target.value);
                  setErrors((previous) => ({ ...previous, projectId: '' }));
                }}
              />
              <Input
                id="np-project-name"
                label="Project Name"
                placeholder="e.g. Conveyor Drive Assembly"
                value={form.name}
                hint={errors.name}
                aria-invalid={Boolean(errors.name)}
                onChange={(event) => setField('name', event.target.value)}
              />
              <Input
                id="np-reference"
                label="Project Reference"
                placeholder="Customer / internal reference"
                value={form.reference}
                onChange={(event) => setField('reference', event.target.value)}
              />
              <Input
                id="np-product"
                label="Product / Machine Name"
                placeholder="e.g. Belt Conveyor Drive Unit"
                value={form.product}
                onChange={(event) => setField('product', event.target.value)}
              />
              <EditableStatusField
                id="np-status"
                label="Project Status"
                value={form.status}
                options={statusChoices}
                protectedStatuses={['Approved', 'Transferred', 'Completed']}
                onAdd={addStatus}
                onChange={(next) => setField('status', next)}
                hint="Pick an existing status or add a new one. Approved, Transferred and Completed are set by the workflow steps."
              />
              <Select
                id="np-domain"
                label="Engineering Domain"
                options={DOMAIN_OPTIONS.map((domain) => ({ value: domain, label: domain }))}
                value={form.domain}
                onChange={(event) => setField('domain', event.target.value)}
              />
              <Select
                id="np-type"
                label="Project Type"
                options={PROJECT_TYPES.map((type) => ({ value: type, label: type }))}
                value={form.type}
                onChange={(event) => setField('type', event.target.value)}
              />
              <Select
                id="np-priority"
                label="Priority"
                options={PROJECT_PRIORITIES.map((priority) => ({
                  value: priority,
                  label: priority,
                }))}
                value={form.priority}
                onChange={(event) => setField('priority', event.target.value)}
              />
              <div className="form-grid-full">
                <Textarea
                  id="np-description"
                  label="Project Description"
                  rows={3}
                  placeholder="What is being designed, for which application and under what constraints"
                  value={form.description}
                  onChange={(event) => setField('description', event.target.value)}
                />
              </div>
            </div>,
          )}

          {sectionCard(
            'customer',
            ClipboardCheck,
            '2 · Customer & Project Details',
            'Customer, source reference and CPR readiness details',
            <div className="form-grid">
              <Input
                id="np-customer"
                label="Customer"
                placeholder="Customer name"
                value={form.customer}
                hint={errors.customer}
                aria-invalid={Boolean(errors.customer)}
                onChange={(event) => setField('customer', event.target.value)}
              />
              <Input
                id="np-department"
                label="Department"
                placeholder="Requesting department (internal requests)"
                value={form.department}
                onChange={(event) => setField('department', event.target.value)}
              />
              <Input
                id="np-enquiry-id"
                label="Enquiry ID"
                placeholder="e.g. ENQ-2026-043"
                value={form.sourceEnquiryId}
                onChange={(event) => setField('sourceEnquiryId', event.target.value)}
              />
              <Input
                id="np-cpr-reference"
                label="CPR Reference"
                placeholder="e.g. CPR-2026-014"
                value={form.cprReference}
                onChange={(event) => setField('cprReference', event.target.value)}
              />
              <EditableStatusField
                id="np-cpr-status"
                label="CPR Status"
                value={form.cprStatus}
                options={cprStatusChoices}
                onAdd={addCprStatus}
                onChange={(next) => setField('cprStatus', next)}
                hint="Pick an existing CPR status or add a new one."
              />
              <Select
                id="np-cpr-owner"
                label="CPR Owner"
                options={[
                  { value: '', label: 'Assign CPR owner' },
                  ...ENGINEERS.map((engineer) => ({ value: engineer, label: engineer })),
                ]}
                value={form.cprOwner}
                onChange={(event) => setField('cprOwner', event.target.value)}
              />
              <Input
                id="np-cpr-review-date"
                label="CPR Review Date"
                type="date"
                value={form.cprReviewDate}
                onChange={(event) => setField('cprReviewDate', event.target.value)}
              />
              <div className="form-grid-full">
                <Textarea
                  id="np-cpr-notes"
                  label="CPR Details / Notes"
                  rows={2}
                  placeholder="Record project readiness inputs, dependencies and review notes for future CPR integration"
                  value={form.cprNotes}
                  onChange={(event) => setField('cprNotes', event.target.value)}
                />
              </div>
              <p className="form-note form-grid-full">
                The enquiry reference is optional for internal projects. CPR fields are a stored
                placeholder for the future CPR module. No CPR workflow is created here.
              </p>
            </div>,
          )}

          {sectionCard(
            'technical',
            Cog,
            '3 · Technical Requirements',
            'Design objective, scope, requirements, constraints and deliverables',
            <div className="form-grid">
              <div className="form-grid-full">
                <Textarea
                  id="np-objectives"
                  label="Design Objectives"
                  rows={2}
                  placeholder="What the design must achieve — performance, cost, life and customer goals"
                  value={form.objectives}
                  onChange={(event) => setField('objectives', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-scope"
                  label="Design Scope"
                  rows={3}
                  placeholder="Design envelope, standards, exclusions and interfaces"
                  value={form.scope}
                  onChange={(event) => setField('scope', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-technical-requirements"
                  label="Technical Requirements"
                  rows={3}
                  placeholder="Load cases, duty class, tolerances, codes and calculation basis"
                  value={form.technicalRequirements}
                  onChange={(event) => setField('technicalRequirements', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-functional-requirements"
                  label="Functional Requirements"
                  rows={2}
                  placeholder="Functions, performance limits and interfaces the design must satisfy"
                  value={form.functionalRequirements}
                  onChange={(event) => setField('functionalRequirements', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-constraints"
                  label="Design Constraints"
                  rows={2}
                  placeholder="Site limits, existing interfaces, material availability, manufacturing capability"
                  value={form.constraints}
                  onChange={(event) => setField('constraints', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-operating-conditions"
                  label="Operating Conditions"
                  rows={2}
                  placeholder="Ambient range, duty cycle, utilities, environment and service conditions"
                  value={form.operatingConditions}
                  onChange={(event) => setField('operatingConditions', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-assumptions"
                  label="Assumptions"
                  rows={2}
                  placeholder="Inputs taken as given until confirmed by the customer or reviewer"
                  value={form.assumptions}
                  onChange={(event) => setField('assumptions', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-risks"
                  label="Risks"
                  rows={2}
                  placeholder="Technical, schedule and supply risks with their mitigation"
                  value={form.risks}
                  onChange={(event) => setField('risks', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-dependencies"
                  label="Technical Dependencies"
                  rows={2}
                  placeholder="Customer approvals, vendor data, civil inputs and other interface dependencies"
                  value={form.dependencies}
                  onChange={(event) => setField('dependencies', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-expected-deliverables"
                  label="Expected Deliverables"
                  rows={2}
                  placeholder="What the customer expects at handover — select the exact pack below"
                  value={form.expectedDeliverables}
                  onChange={(event) => setField('expectedDeliverables', event.target.value)}
                />
              </div>
              <div className="form-grid-full">
                <span className="form-label">
                  Deliverables
                  <span className="form-label-count">{form.deliverables.length} selected</span>
                </span>
                <div className="deliverable-grid">
                  {DELIVERABLES.map((deliverable) => {
                    const selected = form.deliverables.includes(deliverable);
                    return (
                      <label
                        key={deliverable}
                        className={`deliverable-option${selected ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleInList('deliverables', deliverable)}
                        />
                        <span>{deliverable}</span>
                        {selected && <Check className="deliverable-check" aria-hidden="true" />}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="form-grid-full">
                <Textarea
                  id="np-remarks"
                  label="Remarks"
                  rows={2}
                  placeholder="Any other design planning note for the project team"
                  value={form.remarks}
                  onChange={(event) => setField('remarks', event.target.value)}
                />
              </div>
            </div>,
          )}

          {sectionCard(
            'team',
            Users,
            '4 · Design Team',
            'Design owner, engineers, responsibilities and additional members',
            <>
              <div className="form-grid form-grid-4">
                <Select
                  id="np-manager"
                  label="Project Manager"
                  options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
                  value={form.manager}
                  hint={errors.manager}
                  aria-invalid={Boolean(errors.manager)}
                  onChange={(event) => setField('manager', event.target.value)}
                />
                <Select
                  id="np-owner"
                  label="Design Owner"
                  options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
                  value={form.owner}
                  onChange={(event) => setField('owner', event.target.value)}
                />
                <Select
                  id="np-reviewer"
                  label="Simulation Engineer"
                  options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
                  value={form.reviewer}
                  onChange={(event) => setField('reviewer', event.target.value)}
                />
                <Select
                  id="np-analysis-engineer"
                  label="Analysis Engineer"
                  options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
                  value={form.analysisEngineer}
                  onChange={(event) => setField('analysisEngineer', event.target.value)}
                />
                <Select
                  id="np-manufacturing-engineer"
                  label="Manufacturing Engineer"
                  options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
                  value={form.manufacturingEngineer}
                  onChange={(event) => setField('manufacturingEngineer', event.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="form-grid-full">
                  <Textarea
                    id="np-responsibilities"
                    label="Design Responsibilities"
                    rows={2}
                    placeholder="Who owns which work package, review duty and deliverable"
                    value={form.responsibilities}
                    onChange={(event) => setField('responsibilities', event.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid np-team-lists">
                <div className="form-grid-full">
                  <span className="form-label">
                    Design Engineers
                    <span className="form-label-count">{form.engineers.length} selected</span>
                  </span>
                  <div className="check-grid">
                    {ENGINEERS.map((engineer) => (
                      <label
                        key={engineer}
                        className={`check-chip${form.engineers.includes(engineer) ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={form.engineers.includes(engineer)}
                          onChange={() => toggleInList('engineers', engineer)}
                        />
                        {engineer}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="form-grid-full">
                  <span className="form-label">
                    Additional Team Members
                    <span className="form-label-count">{form.members.length} added</span>
                  </span>
                  <div className="np-member-add">
                    <select
                      id="np-member-picker"
                      className="form-select"
                      aria-label="Select team member to add"
                      value={memberDraft}
                      onChange={(event) => setMemberDraft(event.target.value)}
                    >
                      {ENGINEERS.map((engineer) => (
                        <option key={engineer} value={engineer}>
                          {engineer}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      icon={Plus}
                      onClick={addTeamMember}
                    >
                      Add Member
                    </Button>
                  </div>
                  {form.members.length === 0 ? (
                    <p className="np-empty-note">No additional members added yet.</p>
                  ) : (
                    <ul className="np-member-chips">
                      {form.members.map((member) => (
                        <li key={member} className="np-member-chip">
                          {member}
                          <button
                            type="button"
                            aria-label={`Remove ${member}`}
                            onClick={() =>
                              setForm((previous) => ({
                                ...previous,
                                members: previous.members.filter((name) => name !== member),
                              }))
                            }
                          >
                            <X aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>,
          )}

          {sectionCard(
            'schedule',
            CalendarDays,
            '5 · Project Schedule',
            'Planned dates and automatically calculated duration',
            <div className="form-grid">
              <Input
                id="np-start"
                label="Planned Start Date"
                type="date"
                value={form.start}
                hint={errors.start}
                aria-invalid={Boolean(errors.start)}
                onChange={(event) => setField('start', event.target.value)}
              />
              <Input
                id="np-target"
                label="Target Completion Date"
                type="date"
                value={form.target}
                hint={errors.target}
                aria-invalid={Boolean(errors.target)}
                onChange={(event) => setField('target', event.target.value)}
              />
              <div className="form-field">
                <span className="form-label">Estimated Duration</span>
                <span className="form-static">{durationLabel}</span>
              </div>
            </div>,
          )}

          {sectionCard(
            'milestones',
            Flag,
            '6 · Project Milestones',
            'Add, edit and order the stages the project must complete',
            <>
              <button
                type="button"
                className={`np-milestone-chip${conceptualRow ? ' is-selected' : ''}`}
                aria-pressed={Boolean(conceptualRow)}
                onClick={toggleConceptual}
              >
                <span className="np-milestone-chip-check" aria-hidden="true">
                  {conceptualRow ? <Check /> : null}
                </span>
                <span className="np-milestone-chip-text">
                  <strong>Conceptual Design</strong>
                  <small>
                    {conceptualRow
                      ? 'Selected · first project stage'
                      : 'Not selected · click to add it to this project'}
                  </small>
                </span>
              </button>

              <p className="form-note">
                The first incomplete milestone is the current stage. A stage cannot start until
                every earlier milestone is completed. Custom milestones are tracked inside the
                project and have no conversion page.
              </p>
              {errors.milestones && (
                <p className="form-note np-field-error" role="alert">
                  {errors.milestones}
                </p>
              )}

              {form.milestones.length === 0 ? (
                <p className="np-empty-note">No milestones added yet.</p>
              ) : (
                <div className="np-milestone-table-wrap">
                  <table className="np-milestone-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Milestone</th>
                        <th>Owner</th>
                        <th>Planned Start</th>
                        <th>Planned End</th>
                        <th>Status</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {form.milestones.map((row, index) => (
                        <tr key={`${row.name}-${index}`}>
                          <td>{String(index + 1).padStart(2, '0')}</td>
                          <td>
                            <strong>{row.name}</strong>
                            {row.description && <small>{row.description}</small>}
                          </td>
                          <td>{row.owner || '—'}</td>
                          <td>{formatDate(row.plannedStart || row.planned)}</td>
                          <td>{formatDate(row.planned)}</td>
                          <td>{row.status}</td>
                          <td className="np-milestone-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Move ${row.name} up`}
                              disabled={index === 0}
                              onClick={() => moveMilestone(index, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Move ${row.name} down`}
                              disabled={index === form.milestones.length - 1}
                              onClick={() => moveMilestone(index, 1)}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Edit ${row.name}`}
                              onClick={() => openMilestone(index)}
                            >
                              <Pencil aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Remove ${row.name}`}
                              title="Remove milestone"
                              onClick={() => removeMilestoneRow(index)}
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="np-milestone-add">
                <Button type="button" variant="secondary" icon={Plus} onClick={() => openMilestone()}>
                  Add Milestone
                </Button>
                <span className="form-note">
                  Milestones run in this order. A stage cannot start until every earlier stage is
                  completed.
                </span>
              </div>
            </>,
          )}

          <div className="project-form-actions np-actions">
            <div className="project-form-actions-left">
              <Button type="button" variant="ghost" icon={X} onClick={requestCancel}>
                {draftMode ? 'Cancel / Return' : 'Cancel'}
              </Button>
              <span className="project-form-actions-note">
                {projectId} · {draftMode ? 'Draft · auto-saved locally' : 'saved locally in this browser'}
              </span>
            </div>
            <div className="project-form-footer-right">
              <Button type="button" variant="secondary" icon={Save} onClick={saveDraft}>
                {draftMode ? 'Save Draft' : 'Save as Draft'}
              </Button>
              {draftMode ? (
                <>
                  <Button type="button" variant="ghost" icon={ArrowRight} onClick={saveDraft}>
                    Continue Editing
                  </Button>
                  <Button type="submit" icon={Check}>
                    Create Project
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" icon={Check}>
                    Save
                  </Button>
                  <Button type="button" icon={ArrowRight} onClick={() => saveProject('continue')}>
                    Save &amp; Continue
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        <aside className="np-aside">
          <CollapsibleFormSection
            className="np-attachments"
            icon={Paperclip}
            title="Documents & Attachments"
            description="Customer inputs, references and supporting documents"
            badge={totalAttachments}
          >
            <div className="np-attach-body">
              <p className="np-attach-note">
                {totalAttachments === 0
                  ? 'No files attached yet.'
                  : `${totalAttachments} file${totalAttachments === 1 ? '' : 's'} attached in this session.`}{' '}
                Files stay in the browser — nothing is uploaded.
              </p>

              {ATTACHMENT_GROUPS.map((group) => {
                const files = form.attachments.filter((file) => file.category === group.key);
                return (
                  <div className="np-attach-group" key={group.key}>
                    <div className="np-attach-group-head">
                      <span className="np-attach-title">
                        {group.label}
                        <span className="form-label-count">{files.length}</span>
                      </span>
                      <label className="attachment-picker np-attach-pick">
                        <Upload aria-hidden="true" />
                        Choose Files
                        <input
                          type="file"
                          multiple
                          onChange={(event) => {
                            addFiles(group.key, event.target.files);
                            event.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    <p className="np-attach-hint">{group.hint}</p>
                    {files.length > 0 && (
                      <ul className="np-attach-files">
                        {files.map((file) => (
                          <li className="np-attach-file" key={file.id}>
                            <FilePlus2 aria-hidden="true" />
                            <span className="np-attach-file-name" title={file.name}>
                              {file.name}
                            </span>
                            <span className="np-attach-file-size">{formatSize(file.size)}</span>
                            <button
                              type="button"
                              className="np-attach-remove"
                              aria-label={`Remove ${file.name}`}
                              onClick={() => removeAttachment(file.id)}
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </CollapsibleFormSection>

          <section className="np-side-note">
            <CalendarDays aria-hidden="true" />
            <div>
              <strong>Planned window</strong>
              <span>
                {formatDate(form.start)} → {formatDate(form.target)} · {durationLabel}
              </span>
            </div>
          </section>
          <section className="np-side-note">
            <Target aria-hidden="true" />
            <div>
              <strong>Current stage</strong>
              <span>
                {form.milestones[0]?.name
                  ? `${form.milestones[0].name} is the first stage.`
                  : 'No milestone selected yet.'}
              </span>
            </div>
          </section>
        </aside>
      </form>

      <Modal
        open={Boolean(milestoneDialog)}
        onClose={() => setMilestoneDialog(null)}
        title={milestoneDialog?.index === null ? 'Add Milestone' : 'Edit Milestone'}
        subtitle={milestoneDialog?.name || 'Project stage'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setMilestoneDialog(null)}>
              Cancel
            </Button>
            <Button icon={Check} onClick={saveMilestone}>
              Save Milestone
            </Button>
          </>
        }
      >
        {milestoneDialog && (
          <div className="form-grid">
            {milestoneError && (
              <p className="form-note np-field-error form-grid-full" role="alert">
                {milestoneError}
              </p>
            )}
            <div className="form-grid-full np-combobox-field">
              <label className="form-label" htmlFor="np-milestone-name">
                Milestone Name
              </label>
              <div className="np-combobox">
                <input
                  id="np-milestone-name"
                  className="form-input"
                  type="text"
                  aria-expanded={milestoneOpen}
                  aria-controls="np-milestone-options"
                  autoComplete="off"
                  placeholder="Search or type a milestone name"
                  value={milestoneQuery}
                  onFocus={() => setMilestoneOpen(true)}
                  onClick={() => setMilestoneOpen(true)}
                  onChange={(event) => {
                    setMilestoneQuery(event.target.value);
                    setMilestoneDialog((previous) => ({ ...previous, name: event.target.value }));
                    setMilestoneOpen(true);
                  }}
                  onBlur={() => setTimeout(() => setMilestoneOpen(false), 150)}
                />
                {milestoneOpen && (
                  <ul className="np-combobox-list" id="np-milestone-options" role="listbox">
                    {pickedOptions.map((option) => (
                      <li key={option.name} role="option" aria-selected={false}>
                        <button
                          type="button"
                          className="np-combobox-option"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => pickMilestoneOption(option)}
                        >
                          <span>{option.name}</span>
                          <small>{option.path ? 'Opens conversion page' : 'Tracked in project'}</small>
                        </button>
                      </li>
                    ))}
                    {canCreateMilestone && (
                      <li role="option" aria-selected={false}>
                        <button
                          type="button"
                          className="np-combobox-option is-create"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={createMilestoneFromQuery}
                        >
                          <span>+ Create &quot;{milestoneQueryText}&quot;</span>
                          <small>Custom milestone tracked in this project</small>
                        </button>
                      </li>
                    )}
                    {queryIsDuplicate && milestoneQueryText && (
                      <li className="np-combobox-empty">
                        &quot;{milestoneQueryText}&quot; is already in this project.
                      </li>
                    )}
                    {!pickedOptions.length &&
                      !canCreateMilestone &&
                      !queryIsDuplicate && (
                        <li className="np-combobox-empty">No matching milestone. Type a name to create it.</li>
                      )}
                  </ul>
                )}
              </div>
              <span className="form-hint">
                Pick a predefined milestone, or type a new name and choose Create.
              </span>
            </div>

            <div className="form-grid-full">
              <Textarea
                id="np-milestone-description"
                label="Description"
                rows={2}
                value={milestoneDialog.description}
                onChange={(event) =>
                  setMilestoneDialog((previous) => ({ ...previous, description: event.target.value }))
                }
              />
            </div>
            <Select
              id="np-milestone-owner"
              label="Responsible Engineer"
              options={ENGINEERS.map((engineer) => ({ value: engineer, label: engineer }))}
              value={milestoneDialog.owner}
              onChange={(event) =>
                setMilestoneDialog((previous) => ({ ...previous, owner: event.target.value }))
              }
            />
            <Select
              id="np-milestone-status"
              label="Status"
              options={MILESTONE_STATUSES.map((status) => ({ value: status, label: status }))}
              value={milestoneDialog.status}
              onChange={(event) =>
                setMilestoneDialog((previous) => ({ ...previous, status: event.target.value }))
              }
            />
            <Input
              id="np-milestone-planned-start"
              label="Planned Start Date"
              type="date"
              value={milestoneDialog.plannedStart || ''}
              onChange={(event) =>
                setMilestoneDialog((previous) => ({
                  ...previous,
                  plannedStart: event.target.value,
                }))
              }
            />
            <Input
              id="np-milestone-planned"
              label="Planned Completion Date"
              type="date"
              value={milestoneDialog.planned}
              onChange={(event) =>
                setMilestoneDialog((previous) => ({ ...previous, planned: event.target.value }))
              }
            />
          </div>
        )}
      </Modal>

      <Modal
        open={confirmCreate}
        onClose={() => setConfirmCreate(false)}
        title="Create project from this draft?"
        subtitle={`${projectId} · ${form.name || 'Untitled project'}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmCreate(false)}>
              Keep Editing
            </Button>
            <Button
              icon={Check}
              onClick={() => {
                setConfirmCreate(false);
                saveProject('save');
              }}
            >
              Create Project
            </Button>
          </>
        }
      >
        <p className="dash-modal-note">
          The existing draft {projectId} will become a live project record with status{' '}
          <strong>New Request</strong>. No second project is created and the source request{' '}
          {project?.sourceRequestId ? ` (${project.sourceRequestId})` : ''} is linked to this project.
        </p>
      </Modal>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Discard unsaved changes?"
        subtitle={`${projectId} has not been saved yet`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>
              Keep Editing
            </Button>
            <Button
              icon={X}
              onClick={() => {
                setConfirmCancel(false);
                navigate('/projects');
              }}
            >
              Discard &amp; Leave
            </Button>
          </>
        }
      >
        <p className="dash-modal-note">
          The project details and {totalAttachments} attachment
          {totalAttachments === 1 ? '' : 's'} entered on this page will be lost. Save as Draft to
          keep them in Project List.
        </p>
      </Modal>
    </>
  );
}
