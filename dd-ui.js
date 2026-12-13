/* Daydreamers Awards - dd-ui.js
   Diálogos propios que sustituyen alert() y confirm(). Cargar ANTES de los demás scripts de mejoras:
   <script src="dd-ui.js"></script>
   API:  ddNotify(mensaje)            -> aviso temporal, no bloquea
         await ddConfirm(mensaje)     -> true si aceptan, false si cancelan, Escape o clic fuera */
(() => {
'use strict';
const isEs = () => (document.documentElement.lang || '').toLowerCase().startsWith('es');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const css = document.createElement('style');
css.textContent = `
#ddNotify{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);max-width:90vw;display:none;z-index:6000;padding:14px 24px;background:var(--card-bg,#1c1a14);color:var(--text-main,#f5eedc);border:1px solid var(--primary-color,#C5A059);font:600 15px system-ui,sans-serif;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.35)}
#ddDlg{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6);z-index:6100}
#ddDlg .dd-box{width:100%;max-width:420px;padding:24px;background:var(--card-bg,#1c1a14);color:var(--text-main,#f5eedc);border:1px solid var(--primary-color,#C5A059);text-align:center;font:15px/1.5 system-ui,sans-serif}
#ddDlg p{margin:0 0 20px}
#ddDlg .dd-acts{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
#ddDlg button{padding:10px 18px;border:1px solid var(--primary-color,#C5A059);background:transparent;color:inherit;cursor:pointer;font:inherit}
#ddDlg button.dd-ok{background:var(--primary-color,#C5A059);color:#1a1508}
#ddDlg button:focus-visible,#ddNotify:focus-visible{outline:2px solid var(--primary-color,#C5A059);outline-offset:2px}`;
document.head.appendChild(css);

let timer;
window.ddNotify = function (msg) {
  let el = document.getElementById('ddNotify');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ddNotify'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = String(msg ?? '');
  el.style.display = 'block';
  clearTimeout(timer);
  timer = setTimeout(() => { el.style.display = 'none'; }, 4000);
};

window.ddConfirm = function (msg) {
  const es = isEs();
  const okTxt = es ? 'Aceptar' : 'OK', noTxt = es ? 'Cancelar' : 'Cancel';
  return new Promise(resolve => {
    const prev = document.activeElement;
    const ov = document.createElement('div');
    ov.id = 'ddDlg'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="dd-box"><p>${esc(msg)}</p><div class="dd-acts">` +
      `<button type="button" class="dd-no">${esc(noTxt)}</button><button type="button" class="dd-ok">${esc(okTxt)}</button></div></div>`;
    const btnOk = ov.querySelector('.dd-ok'), btnNo = ov.querySelector('.dd-no');
    const finish = v => {
      document.removeEventListener('keydown', onKey, true);
      ov.remove();
      if (prev && typeof prev.focus === 'function') prev.focus();
      resolve(v);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); finish(false); return; }
      if (e.key !== 'Tab') return;
      // mantiene el foco dentro del diálogo
      if (e.shiftKey && document.activeElement === btnNo) { e.preventDefault(); btnOk.focus(); }
      else if (!e.shiftKey && document.activeElement === btnOk) { e.preventDefault(); btnNo.focus(); }
    };
    btnOk.onclick = () => finish(true);
    btnNo.onclick = () => finish(false);
    ov.addEventListener('click', e => { if (e.target === ov) finish(false); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    btnNo.focus();
  });
};
})();
