// Client styles; edit here and run `npm run build`.
const css = `
.dshfs2-root{display:flex;flex-direction:column;gap:16px;padding:16px 20px;color:var(--dsw-alias-label-primary);font:inherit;max-width:720px}
.dshfs2-title{font-size:15px;font-weight:600;margin:0}
.dshfs2-desc{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.5;margin:0}
.dshfs2-field{display:flex;flex-direction:column;gap:6px}
.dshfs2-label{font-size:13px;font-weight:500}
.dshfs2-hint{font-size:11px;color:var(--dsw-alias-label-secondary);line-height:1.45}
.dshfs2-input,.dshfs2-select,.dshfs2-textarea{box-sizing:border-box;width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:8px 10px}
.dshfs2-textarea{min-height:64px;resize:vertical}
.dshfs2-input:focus,.dshfs2-select:focus,.dshfs2-textarea:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;border-color:var(--dsw-alias-brand-primary)}
.dshfs2-check{display:flex;align-items:center;gap:8px;font-size:13px}
.dshfs2-check input{accent-color:var(--dsw-alias-brand-primary)}
.dshfs2-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dshfs2-btn{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:6px 14px;cursor:pointer}
.dshfs2-btn:hover:not(:disabled),.dshfs2-btn:focus-visible{background:var(--dsw-alias-bg-layer-1)}
.dshfs2-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshfs2-btnPrimary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.dshfs2-btn:disabled{opacity:.5;cursor:default}
.dshfs2-msg{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dshfs2-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}
.dshfs2-providerStatus{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:1.45}
.dshfs2-ok{color:var(--dsw-alias-state-success-primary)}
.dshfs2-warn{color:var(--dsw-alias-state-warn-primary)}
`;
const tagId = "dsh-free-search/config.css";
if (typeof document !== "undefined") {
  let tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]");
  if (tag === null) {
    tag = document.createElement("style");
    tag.dataset.plugin = "dsh-free-search";
    tag.dataset.pluginCss = tagId;
    document.head.appendChild(tag);
  }
  if (tag.textContent !== css) tag.textContent = css;
}

export { css, tagId };
