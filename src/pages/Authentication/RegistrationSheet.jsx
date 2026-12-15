import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import useMobileViewport from '../../hooks/useMobileViewport';

const plurals = { User: 'Users', Store: 'Stores', Floor: 'Floors', Warehouse: 'Warehouses' };

export default function RegistrationSheet({
  entity, count, creating, setCreating, editing, editingId, values, busy, alert, setAlert,
  onReset, onSubmit, notice, className, children,
}) {
  const mobile = useMobileViewport();
  const initial = useRef(null);
  const hasDraft = values.some(Boolean);

  // A draft started on desktop should stay open even if the last field is cleared.
  useLayoutEffect(() => {
    if (mobile && !editing && !creating && hasDraft) setCreating(true);
  }, [mobile, editing, creating, hasDraft, setCreating]);

  // Capture the populated edit fields once, even if the viewport subsequently changes.
  useLayoutEffect(() => {
    if (!editing) initial.current = null;
    else if (!initial.current || initial.current.id !== editingId) {
      initial.current = { id: editingId, values };
    }
  }, [editing, editingId, values]);

  useEffect(() => {
    if (mobile || !editing) return;
    const cancelEdit = event => {
      if (event.key === 'Escape') onReset();
    };
    window.addEventListener('keydown', cancelEdit);
    return () => window.removeEventListener('keydown', cancelEdit);
  }, [editing, mobile, onReset]);

  if (!mobile) return <div className={className}>{children}</div>;

  function dismiss() {
    onReset();
    setAlert(null);
  }

  function changed() {
    return editing ? values.some((value, i) => value !== initial.current.values[i]) : hasDraft;
  }

  return (
    <>
      <div className="reg-list-heading">
        <h2>{plurals[entity]} <span>{count.toLocaleString('en-IN')}</span></h2>
        <button type="button" onClick={() => { setAlert(null); setCreating(true); }}>
          <Plus size={18} /> Add {entity}
        </button>
      </div>
      {(creating || editing) && (
        <MobileEditor
          entity={entity} editing={editing} busy={busy} changed={changed}
          dismiss={dismiss} onSubmit={onSubmit}
          onReset={() => { onReset(); setCreating(true); setAlert(null); }}
          error={alert?.type === 'error' ? alert.message : null}
          clearError={() => setAlert(null)}
          notice={notice}
        >
          {children}
        </MobileEditor>
      )}
    </>
  );
}

function MobileEditor({ entity, editing, busy, changed, dismiss, onReset, onSubmit, error, clearError, notice, children }) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const dragStart = useRef(null);
  const [confirm, setConfirm] = useState(null);
  const keepRef = useRef(null);
  const closeRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const viewport = window.visualViewport;
    const previousFocus = document.activeElement;
    dialog.showModal();

    // Mobile keyboards can shrink the visual viewport without resizing the page.
    const resize = () => {
      dialog.style.top = (viewport?.offsetTop ?? 0) + 'px';
      dialog.style.height = (viewport?.height ?? window.innerHeight) + 'px';
      const focused = document.activeElement;
      if (focused?.matches('input') && dialog.contains(focused)) {
        const menu = focused.closest('.custom-select-menu');
        (menu || focused).scrollIntoView({ block: 'nearest' });
      }
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      dialog.close();
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    if (confirm) keepRef.current?.focus();
  }, [confirm]);

  function finish(action) {
    setConfirm(null);
    if (action === 'reset') {
      onReset();
      panelRef.current.querySelector('.reg-scroll').scrollTop = 0;
      closeRef.current?.focus();
    } else {
      dismiss();
    }
  }

  function request(action = 'close') {
    if (busy) return;
    if (confirm) {
      setConfirm(null);
      closeRef.current?.focus();
    } else if (changed()) {
      setConfirm(action);
    } else {
      finish(action);
    }
  }

  function dragEnd(event) {
    if (dragStart.current === null) return;
    const distance = event.clientY - dragStart.current;
    dragStart.current = null;
    panelRef.current.style.translate = '';
    if (distance > 70) request();
  }

  return (
    <dialog ref={dialogRef} className="reg-overlay" aria-labelledby="reg-title"
      onCancel={event => { event.preventDefault(); request(); }}
      onClick={event => { if (event.target === event.currentTarget) request(); }}
      onFocusCapture={event => {
        if (event.target.matches('.custom-select-search-input')) {
          event.target.closest('.custom-select-menu').scrollIntoView({ block: 'nearest' });
        }
      }}
      onKeyDownCapture={event => {
        if (event.key === 'Escape' && event.currentTarget.querySelector('.custom-select-container.open')) {
          event.preventDefault();
        }
        if (event.key === 'Enter' && event.target.matches('.custom-select-search-input')) {
          event.preventDefault();
        }
      }}>
      <section className="reg-panel" ref={panelRef}>
        <header className="reg-head"
          onPointerDown={event => {
            if (busy || confirm || event.target.closest('button') || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            dragStart.current = event.clientY;
          }}
          onPointerMove={event => {
            if (dragStart.current !== null) {
              panelRef.current.style.translate = '0 ' + Math.max(0, event.clientY - dragStart.current) + 'px';
            }
          }}
          onPointerUp={dragEnd}
          onPointerCancel={() => { dragStart.current = null; panelRef.current.style.translate = ''; }}>
          <div>
            <h2 id="reg-title">{editing ? 'Edit' : 'Create'} {entity}</h2>
            <p>Fields marked <strong>*</strong> are required</p>
          </div>
          <button ref={closeRef} type="button" aria-label="Close form" disabled={busy}
            onClick={() => request()}><X size={20} /></button>
        </header>
        <div className="reg-scroll" inert={busy || Boolean(confirm)}
          onChange={event => { if (error && event.target.matches('.vmm-auth-input')) clearError(); }}
          onClick={event => { if (error && event.target.closest('.custom-select-option')) clearError(); }}>
          <div className="report-search-card">{children}</div>
        </div>
        {confirm ? (
          <footer className="reg-confirm" role="alertdialog" aria-label="Discard unsaved changes?">
            <h3>{confirm === 'reset' ? 'Reset this form?' : 'Discard unsaved changes?'}</h3>
            <p>Your changes haven’t been saved.</p>
            <div className="reg-actions">
              <button type="button" ref={keepRef} onClick={() => request()}>Keep editing</button>
              <button type="button" className="reg-discard" onClick={() => finish(confirm)}>
                {confirm === 'reset' ? 'Reset' : 'Discard'}
              </button>
            </div>
          </footer>
        ) : (
          <footer>
            {error && <p className="reg-error" role="alert">{error}</p>}
            {!error && notice && <p className="reg-notice" role="status">{notice}</p>}
            <div className="reg-actions">
              <button type="button" disabled={busy} onClick={() => request(editing ? 'close' : 'reset')}>
                {editing ? 'Cancel' : 'Reset'}
              </button>
              <button type="button" className={`reg-save${editing ? ' reg-save--edit' : ''}`} disabled={busy} onClick={onSubmit}>
                {editing ? <Check size={17} /> : <Plus size={17} />}
                {busy ? 'Saving…' : (editing ? 'Update ' : 'Create ') + entity}
              </button>
            </div>
          </footer>
        )}
      </section>
    </dialog>
  );
}
