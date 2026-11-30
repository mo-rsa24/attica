import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Lock, X } from 'lucide-react';
import { Button, Field } from '../ui';
import { focusRing } from '../ui/classes';
import { FailureNotice, SkeletonLines } from '../ui/StateContent';
import RunOfShowEditor from './RunOfShowEditor';
import {
  TEMPLATES, TEMPLATE_VERSION, ZONES, blankRow, buildPayload, classifyError, differences, fingerprint,
  kindLabel, rowTimeText, rowsFromServer, rowsFromTemplate, savedAtText, validate, warningsFor, zoneLabel,
} from './runOfShow';

const ICON_BUTTON = `inline-flex h-control w-control flex-none items-center justify-center rounded-pill border border-line-control bg-surface-card text-content-primary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-disabled ${focusRing}`;
const NOTICE_LOOKS = {
  error: 'bg-status-danger-surface text-status-danger-content',
  good: 'bg-status-success-surface text-status-success-content',
  info: 'bg-status-progress-surface text-status-progress-content',
};
const CHIP = 'inline-flex items-center whitespace-nowrap rounded-pill px-[9px] py-0.5 text-caption font-medium';

const focusById = (id) => document.getElementById(id)?.focus();
const rowName = (row) => row.title.trim() || 'Untitled row';

/**
 * The private run of show for one saved draft. Loads the saved copy, edits it locally, and
 * writes it back in one revision-checked Save. It never touches requests, holds or bookings.
 */
export default function RunOfShowDialog({ api, draftId, draftName, isPhone, onClose }) {
  const [phase, setPhase] = useState('loading'); // loading | error | unavailable | ready
  const [baseline, setBaseline] = useState(null);
  const [rows, setRows] = useState([]);
  const [zone, setZone] = useState('');
  const [template, setTemplate] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { look, text, retry }
  const [conflict, setConflict] = useState(null); // { currentRevision, newer, state }
  const [removed, setRemoved] = useState(null); // { row, index }
  const [confirm, setConfirm] = useState(null); // 'leave' | 'discard'
  const [said, setSaid] = useState('');

  const apiRef = useRef(api);
  const alive = useRef(true);
  const turn = useRef(0);
  const rowsRef = useRef(rows);
  const dialogRef = useRef(null);
  const headingRef = useRef(null);
  rowsRef.current = rows;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      turn.current += 1;
    };
  }, []);

  const adopt = useCallback((schedule) => {
    setBaseline(schedule);
    setRows(rowsFromServer(schedule));
    setZone(schedule.timezone || '');
    setTemplate(null);
    setErrors({});
    setRemoved(null);
  }, []);

  // Every response checks it is still the latest request for this draft before touching state.
  const load = useCallback(async () => {
    turn.current += 1;
    const mine = turn.current;
    setPhase('loading');
    try {
      const { data } = await apiRef.current.get(`/api/events/event-drafts/${draftId}/run-of-show/`);
      if (!alive.current || turn.current !== mine) return;
      adopt(data);
      setPhase('ready');
    } catch (error) {
      if (!alive.current || turn.current !== mine) return;
      setPhase(classifyError(error).kind === 'unavailable' ? 'unavailable' : 'error');
    }
  }, [draftId, adopt]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const baselineRows = useMemo(() => (baseline ? rowsFromServer(baseline) : []), [baseline]);
  const dirty = phase === 'ready'
    && fingerprint({ rows, template }) !== fingerprint({ rows: baselineRows, template: null });
  const zoneFrozen = Boolean(baseline?.timezone);
  const shownZone = zoneFrozen ? baseline.timezone : zone;
  const warnings = useMemo(() => warningsFor(rows), [rows]);
  const selectedIndex = rows.findIndex((row) => row.id === selectedId);
  const selected = selectedIndex >= 0 ? rows[selectedIndex] : null;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const edited = () => {
    setNotice((current) => (current?.look === 'good' ? null : current));
  };

  const updateRow = (id, patch) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    edited();
  };

  const openRow = (id, focusTitle = false) => {
    flushSync(() => {
      setSelectedId(id);
      if (isPhone) setSheetOpen(true);
    });
    if (focusTitle) focusById(`ros-title-${id}`);
    else if (isPhone) focusById('ros-sheet-title');
  };

  const closeSheet = () => {
    const id = selectedId;
    flushSync(() => setSheetOpen(false));
    focusById(`ros-row-${id}`);
  };

  const addRow = (overrides) => {
    const row = blankRow(overrides);
    flushSync(() => setRows((current) => [...current, row]));
    setRemoved(null);
    edited();
    setSaid('Row added at the end.');
    openRow(row.id, true);
  };

  const applyTemplate = (key) => {
    const seeded = rowsFromTemplate(key);
    flushSync(() => {
      setRows(seeded);
      setTemplate({ key, version: TEMPLATE_VERSION });
      setSelectedId(isPhone ? null : seeded[0].id);
    });
    setNotice(null);
    setSaid(`${TEMPLATES[key].label} template added as ${seeded.length} unsaved rows.`);
    focusById(isPhone ? `ros-row-${seeded[0].id}` : `ros-title-${seeded[0].id}`);
  };

  const moveRow = (id, step, focusTarget) => {
    const at = rowsRef.current.findIndex((row) => row.id === id);
    const to = at + step;
    if (at < 0 || to < 0 || to >= rowsRef.current.length) return;
    const next = [...rowsRef.current];
    [next[at], next[to]] = [next[to], next[at]];
    flushSync(() => setRows(next));
    edited();
    setSaid(`${rowName(next[to])} moved to position ${to + 1} of ${next.length}. Its time is unchanged.`);
    const target = document.getElementById(focusTarget);
    if (target && !target.disabled) target.focus();
    else focusById(isPhone && sheetOpen ? 'ros-sheet-title' : `ros-row-${id}`);
  };

  const removeRow = (id) => {
    const index = rowsRef.current.findIndex((row) => row.id === id);
    if (index < 0) return;
    const row = rowsRef.current[index];
    const next = rowsRef.current.filter((item) => item.id !== id);
    flushSync(() => {
      setRows(next);
      setRemoved({ row, index });
      setSelectedId(null);
      setSheetOpen(false);
    });
    edited();
    setSaid(`Removed ${rowName(row)}. It is removed from the saved copy only when you save.`);
    focusById('ros-undo');
  };

  const undoRemove = () => {
    if (!removed) return;
    const { row, index } = removed;
    flushSync(() => {
      setRows((current) => [...current.slice(0, index), row, ...current.slice(index)]);
      setRemoved(null);
    });
    setSaid(`${rowName(row)} is back at position ${index + 1}.`);
    focusById(`ros-row-${row.id}`);
  };

  const discard = () => {
    flushSync(() => {
      setRows(baselineRows);
      setTemplate(null);
      setErrors({});
      setRemoved(null);
      setConfirm(null);
      setSelectedId(null);
      setSheetOpen(false);
      setNotice(null);
    });
    setSaid('Unsaved changes discarded.');
    headingRef.current?.focus();
  };

  const save = async () => {
    if (saving || conflict || phase !== 'ready') return;
    const chosenZone = shownZone;
    if (!chosenZone) {
      setNotice({ look: 'error', text: 'Choose the time zone for this run of show before saving.' });
      focusById('ros-zone');
      return;
    }
    const { errors: found, firstRowId } = validate(rows, chosenZone);
    if (firstRowId) {
      const count = Object.keys(found).length;
      setErrors(found);
      setNotice({ look: 'error', text: `${count} ${count === 1 ? 'row needs' : 'rows need'} fixing before saving. Nothing was saved.` });
      const field = Object.keys(found[firstRowId])[0];
      const fieldId = {
        title: `ros-title-${firstRowId}`,
        times: `ros-start-date-${firstRowId}`,
        start: `ros-start-${firstRowId}`,
        end: `ros-end-${firstRowId}`,
      }[field] || (field.startsWith('track:') ? `ros-track-${field.slice(6)}` : `ros-title-${firstRowId}`);
      flushSync(() => {
        setSelectedId(firstRowId);
        if (isPhone) setSheetOpen(true);
      });
      focusById(fieldId);
      return;
    }

    const sentRows = rows;
    const body = buildPayload({ rows, zone: chosenZone, template, expectedRevision: baseline.revision });
    turn.current += 1;
    const mine = turn.current;
    setSaving(true);
    setNotice(null);
    setErrors({});
    try {
      const { data } = await apiRef.current.put(`/api/events/event-drafts/${draftId}/run-of-show/`, body);
      if (!alive.current || turn.current !== mine) return;
      setBaseline(data);
      setZone(data.timezone || chosenZone);
      setTemplate(null);
      // Edits typed while the save was on its way stay on screen, still marked unsaved.
      if (rowsRef.current === sentRows) setRows(rowsFromServer(data));
      setRemoved(null);
      setNotice({ look: 'good', text: 'Run of show saved.' });
      setSaid('Run of show saved.');
    } catch (error) {
      if (!alive.current || turn.current !== mine) return;
      const outcome = classifyError(error);
      if (outcome.kind === 'conflict') {
        setConflict({ currentRevision: outcome.currentRevision, newer: null, state: 'idle' });
        setSaid('Not saved. A newer version was saved somewhere else. Your edits are still here.');
      } else if (outcome.kind === 'unavailable') {
        setNotice({ look: 'error', text: 'This run of show is no longer available to you, so nothing was saved. Your edits are still on screen.' });
      } else if (outcome.kind === 'invalid') {
        setNotice({ look: 'error', text: `Not saved. ${outcome.message || 'Some details were refused.'} Your edits are still here.` });
      } else if (outcome.kind === 'network') {
        setNotice({ look: 'error', text: 'Not saved. Check your connection and try again. Your edits are still here.', retry: true });
      } else {
        setNotice({ look: 'error', text: 'Not saved. Something went wrong on our side. Your edits are still here.', retry: true });
      }
    } finally {
      if (alive.current) setSaving(false);
    }
  };

  const reviewNewer = async () => {
    turn.current += 1;
    const mine = turn.current;
    setConflict((current) => ({ ...current, state: 'loading' }));
    try {
      const { data } = await apiRef.current.get(`/api/events/event-drafts/${draftId}/run-of-show/`);
      if (!alive.current || turn.current !== mine) return;
      setConflict((current) => ({ ...current, newer: data, state: 'idle' }));
      setSaid('The newer version is shown beside your edits.');
    } catch (error) {
      if (!alive.current || turn.current !== mine) return;
      const unavailable = classifyError(error).kind === 'unavailable';
      setConflict((current) => ({ ...current, state: unavailable ? 'unavailable' : 'error' }));
    }
  };

  // Puts the editor's rows on top of the newer revision. Nothing is saved until Save.
  const keepMine = () => {
    const { newer } = conflict;
    flushSync(() => {
      setBaseline(newer);
      if (newer.timezone) setZone(newer.timezone);
      // A template the newer version already recorded is never replaced.
      if (newer.template_applied) setTemplate(null);
      setConflict(null);
      setNotice({ look: 'info', text: `Your edits are kept and now build on version ${newer.revision}. Saving will replace the newer version with what you see here.` });
    });
    headingRef.current?.focus();
  };

  const takeNewer = () => {
    const { newer } = conflict;
    flushSync(() => {
      adopt(newer);
      setConflict(null);
      setSelectedId(null);
      setSheetOpen(false);
      setNotice({ look: 'info', text: 'Showing the newer version. Your unsaved edits were discarded.' });
    });
    headingRef.current?.focus();
  };

  const requestClose = () => {
    if (saving) {
      setSaid('Wait for the save to finish.');
      return;
    }
    if (dirty) {
      setConfirm('leave');
      return;
    }
    onClose();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Tab') {
      // While a confirmation is up, Tab stays inside it.
      const scope = (confirm && dialogRef.current.querySelector('[role="alertdialog"]')) || dialogRef.current;
      const stops = [...scope.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((node) => node.offsetParent !== null);
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (!scope.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    if (confirm) {
      flushSync(() => setConfirm(null));
      headingRef.current?.focus();
      return;
    }
    if (isPhone && sheetOpen) {
      closeSheet();
      return;
    }
    requestClose();
  };

  const onRowKey = (id) => (event) => {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    moveRow(id, event.key === 'ArrowUp' ? -1 : 1, `ros-row-${id}`);
  };

  const statusText = (() => {
    if (phase !== 'ready') return '';
    if (saving) return 'Saving';
    if (conflict) return 'Not saved, newer version exists';
    if (dirty) return baseline?.id ? 'Unsaved changes' : 'Not saved yet';
    if (baseline?.updated_at) return `Saved ${savedAtText(baseline.updated_at, baseline.timezone)}`;
    return 'Nothing saved yet';
  })();
  const statusLook = saving
    ? 'bg-status-progress-surface text-status-progress-content'
    : dirty || conflict ? 'bg-status-waiting-surface text-status-waiting-content' : 'bg-status-neutral-surface text-status-neutral-content';

  const savedTemplate = baseline?.template_applied;
  const showStart = phase === 'ready' && rows.length === 0 && !template && !savedTemplate && !(baseline?.items || []).length;

  const rowList = (
    <ol aria-label="Rows, in running order" className="flex flex-col">
      {rows.map((row, index) => {
        const chips = warnings.byRow[row.id] || [];
        const broken = Boolean(errors[row.id]);
        const isSelected = row.id === selectedId;
        const hint = [
          kindLabel(row.kind),
          row.performerLabel.trim(),
          row.kind === 'set' && row.setlist.length ? `${row.setlist.length} ${row.setlist.length === 1 ? 'track' : 'tracks'}` : '',
        ].filter(Boolean).join(' · ');
        return (
          <li key={row.id} className="flex items-start gap-2 border-t border-line-subtle py-2 first:border-t-0">
            <button
              id={`ros-row-${row.id}`}
              type="button"
              aria-pressed={isPhone ? undefined : isSelected}
              aria-label={`${index + 1}. ${rowName(row)}, ${rowTimeText(row)}${broken ? ', needs fixing' : ''}${chips.length ? `, ${chips.join(', ')}` : ''}`}
              onClick={() => openRow(row.id)}
              onKeyDown={onRowKey(row.id)}
              className={`min-w-0 flex-1 rounded-control border px-3 py-2 text-left hover:bg-surface-page ${isSelected && !isPhone ? 'border-action-primary bg-action-primary-subtle' : 'border-transparent'} ${focusRing}`}
            >
              <span className="block text-caption text-content-muted">{`${index + 1}. ${rowTimeText(row)}`}</span>
              <span className="block font-medium text-content-primary [overflow-wrap:anywhere]">{rowName(row)}</span>
              <span className="block text-caption text-content-muted">{hint}</span>
              {(chips.length > 0 || broken) && (
                <span className="mt-1 flex flex-wrap gap-1">
                  {broken && <span className={`${CHIP} bg-status-danger-surface text-status-danger-content`}>Needs fixing</span>}
                  {chips.map((chip) => <span key={chip} className={`${CHIP} bg-status-waiting-surface text-status-waiting-content`}>{chip}</span>)}
                </span>
              )}
            </button>
            <span className="flex flex-none flex-col gap-1">
              <button id={`ros-up-${row.id}`} type="button" className={ICON_BUTTON} disabled={index === 0} aria-label={`Move ${rowName(row)} up`} onClick={() => moveRow(row.id, -1, `ros-up-${row.id}`)}>
                <ArrowUp aria-hidden="true" size={16} />
              </button>
              <button id={`ros-down-${row.id}`} type="button" className={ICON_BUTTON} disabled={index === rows.length - 1} aria-label={`Move ${rowName(row)} down`} onClick={() => moveRow(row.id, 1, `ros-down-${row.id}`)}>
                <ArrowDown aria-hidden="true" size={16} />
              </button>
            </span>
          </li>
        );
      })}
    </ol>
  );

  const editor = selected && (
    <RunOfShowEditor
      key={selected.id}
      row={selected}
      index={selectedIndex}
      count={rows.length}
      errors={errors[selected.id]}
      zone={shownZone}
      onChange={(patch) => updateRow(selected.id, patch)}
      onMove={(step, focusTarget) => moveRow(selected.id, step, focusTarget)}
      onRemove={() => removeRow(selected.id)}
    />
  );

  const conflictBox = conflict && (
    <div role="alert" className="flex flex-col gap-2 rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">
      <p className="font-medium">A newer version was saved somewhere else. Your changes are not saved yet, and they are still here.</p>
      {conflict.state === 'error' && <p>The newer version could not be loaded. Try again.</p>}
      {conflict.state === 'unavailable' && <p>This run of show is no longer available to you.</p>}
      {!conflict.newer && conflict.state !== 'unavailable' && (
        <div>
          <Button state={conflict.state === 'loading' ? 'loading' : 'idle'} loadingLabel="Loading" onClick={reviewNewer}>
            Review newer version
          </Button>
        </div>
      )}
      {conflict.newer && (
        <div className="flex flex-col gap-2 rounded-control bg-surface-card p-3 text-content-body">
          <p className="font-medium text-content-primary">
            {`Newer version ${conflict.newer.revision}${conflict.newer.updated_at ? `, saved ${savedAtText(conflict.newer.updated_at, conflict.newer.timezone)}` : ''}${conflict.newer.timezone ? `, ${conflict.newer.timezone}` : ''}`}
          </p>
          {(() => {
            const newerRows = rowsFromServer(conflict.newer);
            const lines = differences(rows, newerRows);
            return (
              <>
                <ol className="list-decimal pl-5 text-caption">
                  {newerRows.map((row) => <li key={row.id}>{`${rowName(row)}, ${rowTimeText(row)}`}</li>)}
                  {newerRows.length === 0 && <li className="list-none">No rows.</li>}
                </ol>
                <p className="text-caption font-semibold text-content-primary">How your edits differ</p>
                <ul className="list-disc pl-5 text-caption">
                  {lines.map((line) => <li key={line}>{line}</li>)}
                  {lines.length === 0 && <li className="list-none">Your rows match the newer version.</li>}
                </ul>
              </>
            );
          })()}
          <div className="flex flex-wrap gap-2">
            <Button onClick={keepMine}>Keep my edits</Button>
            <Button variant="secondary" onClick={takeNewer}>Use newer version</Button>
          </div>
          <p className="text-caption text-content-muted">Keep my edits does not save. You still press Save, and only then is the newer version replaced.</p>
        </div>
      )}
    </div>
  );

  const zoneControl = phase === 'ready' && (zoneFrozen ? (
    <p className="text-caption text-content-muted">{`All times are in ${shownZone}.`}</p>
  ) : (
    <Field
      id="ros-zone"
      as="select"
      label="Time zone"
      hint="Chosen once, at the first save. Times are never converted to this device's zone."
      value={zone}
      onChange={(event) => {
        setZone(event.target.value);
        edited();
      }}
    >
      <option value="">Choose a time zone</option>
      {ZONES.map((name) => <option key={name} value={name}>{zoneLabel(name)}</option>)}
    </Field>
  ));

  const templateLine = template
    ? `${TEMPLATES[template.key]?.label || 'Template'} template, not saved yet. Discard changes removes it.`
    : savedTemplate ? `Started from the ${(TEMPLATES[savedTemplate.key]?.label || savedTemplate.key).toLowerCase()} template.` : '';

  const saveNotice = notice && (
        <div role={notice.look === 'error' ? 'alert' : 'status'} className={`flex flex-wrap items-center gap-2 rounded-control px-3 py-2.5 ${NOTICE_LOOKS[notice.look]}`}>
          <span className="flex-1">{notice.text}</span>
          {notice.retry && <Button variant="secondary" onClick={save}>Try again</Button>}
        </div>
      );

  const listColumn = (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4">
      {conflictBox}
      {saveNotice}
      {zoneControl}
      {templateLine && <p className="text-caption text-content-muted">{templateLine}</p>}
      {showStart && (
        <div className="rounded-[10px] border border-dashed border-line-control p-4">
          <p className="font-semibold text-content-primary">No run of show yet.</p>
          <p className="mt-1 text-content-body">Plan the order of the night or the day. Only you can see it. A template only fills in rows here; nothing is kept until you save.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => applyTemplate('concert')}>Start from concert template</Button>
            <Button variant="secondary" onClick={() => applyTemplate('workshop')}>Start from workshop template</Button>
            <Button variant="quiet" onClick={() => addRow()}>Start blank</Button>
          </div>
        </div>
      )}
      {phase === 'ready' && !showStart && rows.length === 0 && (
        <p className="rounded-control bg-surface-muted px-3 py-2.5 text-content-body">This run of show has no rows. Add one below.</p>
      )}
      {phase === 'ready' && (warnings.untimed > 0 && rows.length > 0) && (
        <p className="text-caption text-content-muted">
          {`${warnings.untimed} ${warnings.untimed === 1 ? 'row has' : 'rows have'} no complete time yet. Overlaps and order are flagged here, never changed for you.`}
        </p>
      )}
      {rows.length > 0 && rowList}
      {removed && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-control bg-surface-muted px-3 py-2">
          <span className="flex-1">{`Removed ${rowName(removed.row)}.`}</span>
          <Button id="ros-undo" variant="secondary" onClick={undoRemove}>Undo</Button>
        </div>
      )}
      {phase === 'ready' && !showStart && (
        <div><Button variant="secondary" onClick={() => addRow()}>+ Add row</Button></div>
      )}
    </div>
  );

  let body;
  if (phase === 'loading') {
    body = <div className="p-4"><SkeletonLines lines={4} label="Loading run of show" /></div>;
  } else if (phase === 'error') {
    body = <div className="p-4"><FailureNotice message="Your run of show could not be loaded." onRetry={load} /></div>;
  } else if (phase === 'unavailable') {
    body = (
      <div className="p-4">
        <p className="rounded-control bg-surface-muted px-3 py-2.5 text-content-body">This run of show isn&apos;t available to you.</p>
      </div>
    );
  } else if (isPhone && sheetOpen && selected) {
    body = (
      <section aria-labelledby="ros-sheet-title" className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <div className="mb-3 flex items-center gap-2">
          <button type="button" aria-label="Back to all rows" onClick={closeSheet} className={`inline-flex h-control w-control flex-none items-center justify-center rounded-pill text-content-muted hover:bg-surface-muted ${focusRing}`}>
            <ArrowLeft aria-hidden="true" size={18} />
          </button>
          <h3 id="ros-sheet-title" tabIndex={-1} className="min-w-0 flex-1 truncate text-lg font-semibold text-content-primary">
            {`Row ${selectedIndex + 1} of ${rows.length}: ${rowName(selected)}`}
          </h3>
          <Button variant="secondary" onClick={closeSheet}>Done</Button>
        </div>
        {editor}
      </section>
    );
  } else if (isPhone) {
    body = listColumn;
  } else {
    body = (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_420px] max-[1160px]:grid-cols-[minmax(0,1fr)_360px]">
        {listColumn}
        <section aria-label="Row details" className="min-h-0 overflow-y-auto border-l border-line-subtle p-4">
          {editor || <p className="text-content-muted">{rows.length ? 'Select a row to edit it.' : 'Rows you add or start from a template appear here to edit.'}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="design-root fixed inset-0 z-[70] flex items-center justify-center bg-black/scrim max-[860px]:items-stretch">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ros-heading"
        aria-describedby="ros-private-note"
        onKeyDown={onKeyDown}
        className="relative flex h-[min(780px,calc(100dvh-32px))] w-[min(1040px,calc(100%-32px))] flex-col overflow-hidden rounded-overlay bg-surface-card shadow-overlay max-[860px]:h-full max-[860px]:w-full max-[860px]:rounded-none"
      >
        <header className="flex flex-none flex-col gap-1.5 border-b border-line-subtle py-2.5 pl-4 pr-3">
          <div className="flex items-center gap-2">
            <h2 id="ros-heading" ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 truncate text-xl font-semibold text-content-primary focus:outline-none">
              {`Run of show${draftName ? `: ${draftName}` : ''}`}
            </h2>
            <button
              type="button"
              aria-label="Close run of show"
              onClick={requestClose}
              className={`inline-flex h-control w-control flex-none items-center justify-center rounded-pill text-content-muted hover:bg-surface-muted ${focusRing}`}
            >
              <X aria-hidden="true" size={18} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${CHIP} gap-1 bg-status-neutral-surface text-status-neutral-content`}>
              <Lock aria-hidden="true" size={12} />
              Private · only you
            </span>
            <span id="ros-private-note" className="text-caption text-content-muted">
              This is your plan. It doesn&apos;t change any booking or tell providers anything.
            </span>
          </div>
        </header>

        {isPhone && sheetOpen && selected && (conflictBox || saveNotice) && (
          <div className="max-h-[38dvh] flex-none overflow-y-auto border-b border-line-subtle p-3">
            {conflictBox}
            {saveNotice}
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col">{body}</div>

        {phase === 'ready' && (
          <footer className="flex flex-none flex-wrap items-center gap-2 border-t border-line-subtle px-4 py-2.5">
            <span className={`${CHIP} ${statusLook}`}>{statusText}</span>
            <span className="ml-auto flex flex-wrap gap-2">
              {dirty && (
                <Button variant="quiet" disabled={saving} onClick={() => setConfirm('discard')}>Discard changes</Button>
              )}
              <Button
                state={saving ? 'loading' : 'idle'}
                loadingLabel="Saving"
                disabled={!dirty || Boolean(conflict)}
                onClick={save}
              >
                Save
              </Button>
            </span>
          </footer>
        )}

        <p role="status" aria-live="polite" className="sr-only">{said}</p>

        {confirm && (
          <div role="alertdialog" aria-modal="true" aria-labelledby="ros-confirm-title" className="absolute inset-0 z-10 flex items-center justify-center bg-black/scrim p-4">
            <div className="flex w-[min(420px,100%)] flex-col gap-3 rounded-overlay bg-surface-card p-4 shadow-overlay">
              <h3 id="ros-confirm-title" className="text-lg font-semibold text-content-primary">
                {confirm === 'leave' ? 'Leave without saving?' : 'Discard unsaved changes?'}
              </h3>
              <p className="text-content-body">
                {confirm === 'leave'
                  ? 'Your unsaved changes to this run of show will be lost.'
                  : 'The run of show goes back to the last saved copy. An unsaved template is removed too.'}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" autoFocus onClick={() => setConfirm(null)}>Keep editing</Button>
                <Button onClick={confirm === 'leave' ? onClose : discard}>
                  {confirm === 'leave' ? 'Leave' : 'Discard'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
