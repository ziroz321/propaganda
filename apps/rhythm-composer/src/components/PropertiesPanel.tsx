import React from "react";
import { AlertTriangle, Copy, Merge, Scissors, Trash2 } from "lucide-react";
import {
  ComputedShot,
  DiagnosticWarning,
  SHOT_TYPES,
  Shot,
  ShotType,
  TRANSITIONS,
  TransitionType,
} from "../types";

interface PropertiesPanelProps {
  shot: ComputedShot | undefined;
  canMergeNext: boolean;
  diagnostics: DiagnosticWarning[];
  onUpdate: (patch: Partial<Shot>) => void;
  onDuplicate: () => void;
  onSplit: () => void;
  onMergeNext: () => void;
  onDelete: () => void;
  onSelectShot: (id: string) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  shot,
  canMergeNext,
  diagnostics,
  onUpdate,
  onDuplicate,
  onSplit,
  onMergeNext,
  onDelete,
  onSelectShot,
}) => {
  return (
    <aside className="properties-pane">
      <div className="panel-heading">
        <span>لوحة الخصائص</span>
        {shot && (
          <span className="mono" style={{ fontSize: 11, color: shot.band.color }}>
            {shot.band.label}
          </span>
        )}
      </div>

      {!shot ? (
        <div style={{ fontSize: 12, color: "#71717a", paddingTop: 12 }}>
          اختر لقطة من الخط الزمني لتعديل خصائصها وإيقاعها وانتقالاتها.
        </div>
      ) : (
        <>
          <div className="field">
            <label>نوع اللقطة</label>
            <select
              value={shot.type}
              onChange={(e) => onUpdate({ type: e.target.value as ShotType })}
            >
              {SHOT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.labelEn} — {t.labelAr}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>الاسم</label>
            <input
              type="text"
              value={shot.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
            />
          </div>

          <div className="field">
            <label>الوصف البصري / النص</label>
            <textarea
              rows={2}
              value={shot.description}
              onChange={(e) => onUpdate({ description: e.target.value })}
            />
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label>البداية (s)</label>
              <input className="mono" type="text" readOnly value={shot.start.toFixed(2)} />
            </div>
            <div className="field">
              <label>النهاية (s)</label>
              <input className="mono" type="text" readOnly value={shot.end.toFixed(2)} />
            </div>
            <div className="field">
              <label>المدة (s)</label>
              <input
                className="mono"
                type="number"
                min={0.15}
                max={30}
                step={0.05}
                value={shot.duration}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) {
                    onUpdate({ duration: Math.max(0.15, Math.min(30, Number(v.toFixed(2)))) });
                  }
                }}
              />
            </div>
          </div>

          <div className="field">
            <label>الفصل</label>
            <input
              type="text"
              value={shot.chapter}
              onChange={(e) => onUpdate({ chapter: e.target.value })}
            />
          </div>

          <div className="field-grid-2">
            <div className="field">
              <label>الانتقال السابق</label>
              <select
                value={shot.transitionIn}
                onChange={(e) => onUpdate({ transitionIn: e.target.value as TransitionType })}
              >
                {TRANSITIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>الانتقال اللاحق</label>
              <select
                value={shot.transitionOut}
                onChange={(e) => onUpdate({ transitionOut: e.target.value as TransitionType })}
              >
                {TRANSITIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>ملاحظات إخراجية</label>
            <textarea
              rows={2}
              value={shot.notes}
              onChange={(e) => onUpdate({ notes: e.target.value })}
            />
          </div>

          <div className="action-grid">
            <button className="btn" onClick={onDuplicate}>
              <Copy size={13} /> تكرار
            </button>
            <button className="btn" onClick={onSplit} disabled={shot.duration < 0.35}>
              <Scissors size={13} /> تقسيم
            </button>
            <button className="btn" onClick={onMergeNext} disabled={!canMergeNext}>
              <Merge size={13} /> دمج بالتالي
            </button>
            <button className="btn btn-danger" onClick={onDelete}>
              <Trash2 size={13} /> حذف
            </button>
          </div>
        </>
      )}

      {diagnostics.length > 0 && (
        <div className="diagnostics-box" style={{ marginTop: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 800, color: "#F59E0B" }}>
            <AlertTriangle size={13} /> تنبيهات الإيقاع ({diagnostics.length})
          </div>
          {diagnostics.map((d) => (
            <div key={d.id} className="diag-item" onClick={() => onSelectShot(d.shotId)}>
              • {d.message}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
};
