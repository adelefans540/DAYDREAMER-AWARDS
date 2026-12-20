
(function () {
  'use strict';

  const APP_ID = 'adele-fans-app';
  const PAGE_URL = 'https://adelefans540.github.io/DAYDREAMER-AWARDS/acceso.html';

  const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


  function generarCodigo(role) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    let s = '';
    for (const b of bytes) s += ALFA[b % 32];
    return `DDA27-${role === 'nominee' ? 'NOM' : 'COL'}-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
  }

  function normalizarCodigo(input) {
    const s = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = s.match(/^DDA27(NOM|COL)([A-HJ-NP-Z2-9]{12})$/);
    if (!m) return null;
    const c = m[2];
    return `DDA27-${m[1]}-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
  }

  function linkPase(code) {
    return `${PAGE_URL}?code=${encodeURIComponent(code)}`;
  }

  function mensaje(info) {
    return info.role === 'nominee'
      ? `¡Felicidades, ${info.name}! 🎉 Quedaste nominado en "${info.category}" para los Daydreamers Awards 2027. Tu pase personal está aquí (no lo compartas con nadie): ${info.link}`
      : `¡Hola, ${info.name}! Gracias por formar parte del equipo de los Daydreamers Awards 2027 (${info.category}). Tu pase de colaborador está aquí (no lo compartas con nadie): ${info.link}`;
  }

  async function crear(store, { role, name, category, status, extra }) {
    const code = generarCodigo(role);
    const ref = store.doc(store.db, 'artifacts', store.appId || APP_ID, 'public', 'data', 'passes_2027', code);
    await store.setDoc(ref, {
      code: code,
      role: role,
      name: name,
      category: category,
      status: status || (role === 'nominee' ? 'Nominated' : 'Official Staff'),
      dateCreated: new Date().toISOString().slice(0, 10),
      active: true,
      extraData: extra || {}
    });
    return code;
  }

  const BTN = 'padding:8px 14px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:8px;cursor:pointer;font:600 12px sans-serif;';

  function mostrar(el, info) {
    const link = linkPase(info.code);
    const titulo = info.role === 'nominee' ? 'Official Nominee Pass 2027' : 'Official Staff Pass 2027';
    el.innerHTML = `
      <div style="text-align:center;">
        <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin:0 0 6px;">${titulo}</p>
        <h3 style="margin:0 0 4px;font-size:20px;">${esc(info.name)}</h3>
        <p style="margin:0 0 12px;font-size:13px;opacity:.75;">${esc(info.category)}</p>
        <div style="display:flex;justify-content:center;"><canvas id="paseQR" style="background:#fff;border-radius:10px;padding:8px;"></canvas></div>
        <p style="font-family:monospace;font-size:15px;letter-spacing:.08em;margin:10px 0 6px;">${esc(info.code)}</p>
        <textarea id="paseMsg" readonly rows="4" style="width:100%;font-size:12px;border-radius:8px;padding:8px;box-sizing:border-box;">${esc(mensaje({ ...info, link: link }))}</textarea>
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:10px;">
          <button type="button" data-copy="link" style="${BTN}">Copiar enlace</button>
          <button type="button" data-copy="msg" style="${BTN}">Copiar mensaje para DM</button>
          <button type="button" data-dl="qr" style="${BTN}">Descargar QR</button>
        </div>
        <p style="font-size:12px;color:#d9534f;margin:12px 0 0;">Pase personal: no lo publiques. Quien tenga el código puede ver el pase.</p>
      </div>`;

    const canvas = el.querySelector('#paseQR');
    if (typeof QRCode === 'undefined') {
      canvas.replaceWith(Object.assign(document.createElement('p'), {
        textContent: 'No se pudo cargar el generador de QR. Revisa tu conexión y vuelve a abrirlo.'
      }));
    } else {
      QRCode.toCanvas(canvas, link, { width: 220, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#050507', light: '#ffffff' } })
        .catch(err => console.error('QR:', err));
    }

    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.copy) {
        const txt = b.dataset.copy === 'link' ? link : el.querySelector('#paseMsg').value;
        try {
          await navigator.clipboard.writeText(txt);
          b.textContent = '¡Copiado!';
          setTimeout(() => { b.textContent = b.dataset.copy === 'link' ? 'Copiar enlace' : 'Copiar mensaje para DM'; }, 1500);
        } catch (err) {
          prompt('Copia este texto:', txt);
        }
      }
      if (b.dataset.dl && canvas.toDataURL) {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${info.code}.png`;
        a.click();
      }
    });
  }

  window.Pases = { generarCodigo, normalizarCodigo, linkPase, mensaje, crear, mostrar };
})();