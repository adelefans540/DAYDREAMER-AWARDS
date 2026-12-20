/* Pases personales 2027 (nominados y colaboradores).
   Librería compartida del panel admin: genera el código, guarda el pase en Firestore,
   copia los enlaces privados por rol y muestra la tarjeta con el QR. */
(function () {
  'use strict';

  const APP_ID = 'adele-fans-app';
  const PAGE_URL = 'https://adelefans540.github.io/DAYDREAMER-AWARDS/acceso.html';
  // 32 caracteres. Se excluyen 0, 1, I y O para que no se confundan al leer o escribir.
  const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CAMPOS_ENLACE = ['vipGroupLink', 'assetsUrl', 'sneakPeeksUrl', 'kitUrl'];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Código DDA27-NOM-XXXX-XXXX-XXXX (nominados) o DDA27-COL-XXXX-XXXX-XXXX (colaboradores).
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
      ? `Congratulations, ${info.name}! 🎉 You have been nominated for "${info.category}" at the Daydreamers Awards 2027. Your personal pass is here (please do not share it with anyone): ${info.link}`
      : `Hi, ${info.name}! Thank you for being part of the Daydreamers Awards 2027 team (${info.category}). Your staff pass is here (please do not share it with anyone): ${info.link}`;
  }

  // ---------- Enlaces privados por rol (awards_private/pass_links, solo lo lee el admin) ----------

  // Lee el documento completo. Si no existe o falla la lectura, lanza error (no se oculta).
  // Quita espacios sobrantes de los nombres y de los valores (al escribir en la consola de Firebase
  // es fácil dejar un espacio al final, por ejemplo "collaborator " o " assetsUrl").
  function limpiarClaves(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const nk = String(k).trim();
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out[nk] = limpiarClaves(v);
      } else {
        out[nk] = typeof v === 'string' ? v.trim() : v;
      }
    }
    return out;
  }

  async function leerDocEnlaces(store) {
    const snap = await store.getDoc(store.doc(store.db, 'artifacts', store.appId || APP_ID, 'public', 'data', 'awards_private', 'pass_links'));
    if (!snap.exists()) throw new Error('No existe el documento awards_private/pass_links.');
    return limpiarClaves(snap.data());
  }

  // Deja solo los campos válidos (https) de un bloque de rol.
  function enlacesValidos(bloque) {
    const out = {};
    for (const k of CAMPOS_ENLACE) {
      if (bloque && typeof bloque[k] === 'string' && /^https:\/\//i.test(bloque[k])) out[k] = bloque[k];
    }
    return out;
  }

  // Muestra qué enlaces lee el panel, sin escribir nada. Úsalo para comprobar antes de aplicar.
  async function leerEnlaces(store) {
    const doc = await leerDocEnlaces(store);
    return { collaborator: enlacesValidos(doc.collaborator), nominee: enlacesValidos(doc.nominee) };
  }

  // Para crear pases: si no se pueden leer los enlaces, el pase se crea sin ellos (y se avisa).
  async function linksDelRol(store, role) {
    try {
      const doc = await leerDocEnlaces(store);
      return enlacesValidos(doc[role]);
    } catch (err) {
      console.warn('Pase creado sin enlaces: no se pudo leer pass_links.', err);
      return {};
    }
  }

  // Rol de un pase: el campo role si es válido; si no, el que indica su código (DDA27-NOM / DDA27-COL).
  function rolDelPase(data, id) {
    if (data.role === 'nominee' || data.role === 'collaborator') return data.role;
    if (/^DDA27-NOM-/.test(id)) return 'nominee';
    if (/^DDA27-COL-/.test(id)) return 'collaborator';
    return null;
  }

  // Copia los enlaces de cada rol a TODOS los pases existentes.
  // Falla si no puede leer pass_links, para no fingir que se aplicó.
  async function aplicarEnlacesAPases(store) {
    const enlaces = await leerEnlaces(store);
    const col = store.collection(store.db, 'artifacts', store.appId || APP_ID, 'public', 'data', 'passes_2027');
    const snap = await store.getDocs(col);
    let actualizados = 0;
    const omitidos = [];
    const roles = {};
    for (const d of snap.docs) {
      const data = d.data();
      const rol = rolDelPase(data, d.id);
      roles[d.id] = { roleGuardado: data.role === undefined ? '(sin campo)' : data.role, rolUsado: rol };
      const e = rol ? (enlaces[rol] || {}) : {};
      if (Object.keys(e).length === 0) { omitidos.push(d.id); continue; }
      // Normaliza el rol del pase y le copia sus enlaces
      await store.updateDoc(d.ref, { role: rol, extraData: { ...(data.extraData || {}), ...e } });
      actualizados++;
    }
    const resumen = { pasesEncontrados: snap.size, actualizados: actualizados, omitidos: omitidos, roles: roles, enlacesLeidos: enlaces };
    console.log('aplicarEnlacesAPases:', resumen);
    return resumen;
  }

  // store = { db, doc, setDoc, getDoc, getDocs, collection, updateDoc, appId } (las funciones que expone cada página)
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
      extraData: { ...(await linksDelRol(store, role)), ...(extra || {}) }
    });
    return code;
  }

  // ---------- Tarjeta del pase en el panel ----------
  const BTN = 'display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 14px;border:1px solid rgba(226,232,240,.3);background:rgba(255,255,255,.06);color:inherit;border-radius:10px;cursor:pointer;font:600 12px Inter,Arial,sans-serif;letter-spacing:.04em;text-decoration:none;';
  const BTN_MAIN = 'display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 14px;border:none;background:linear-gradient(90deg,#7dd3fc,#ffffff,#e879f9);color:#0b0d12;border-radius:10px;cursor:pointer;font:700 12px Inter,Arial,sans-serif;letter-spacing:.04em;text-decoration:none;';

  // Carga la librería del QR desde varias fuentes, por si una no responde.
  const FUENTES_QR = [
    'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js',
    'https://unpkg.com/qrcode@1.5.4/build/qrcode.min.js'
  ];
  let qrPromesa = null;
  function cargarQR() {
    if (typeof QRCode !== 'undefined') return Promise.resolve();
    if (qrPromesa) return qrPromesa;
    qrPromesa = new Promise((resolve, reject) => {
      let i = 0;
      const probar = () => {
        if (typeof QRCode !== 'undefined') return resolve();
        if (i >= FUENTES_QR.length) { qrPromesa = null; return reject(new Error('QR library unavailable')); }
        const s = document.createElement('script');
        s.src = FUENTES_QR[i++];
        s.onload = () => (typeof QRCode !== 'undefined' ? resolve() : probar());
        s.onerror = probar;
        document.head.appendChild(s);
      };
      probar();
    });
    return qrPromesa;
  }

  function mostrar(el, info) {
    const link = linkPase(info.code);
    const isNom = info.role === 'nominee';
    const titulo = isNom ? 'Official Nominee Pass 2027' : 'Official Staff Pass 2027';
    const borde = isNom ? 'rgba(125,211,252,.55)' : 'rgba(232,121,249,.6)';
    const fondo = isNom
      ? 'linear-gradient(135deg,rgba(125,211,252,.20),rgba(14,17,23,.9) 45%,rgba(148,163,184,.16))'
      : 'linear-gradient(135deg,rgba(232,121,249,.22),rgba(14,17,23,.9) 45%,rgba(125,211,252,.14))';
    const serie = String(info.code || '').slice(-4);

    el.innerHTML = `
      <div style="text-align:center;font-family:Inter,Arial,sans-serif;color:#f3f4f6;">
        <div style="border:1px solid ${borde};background:${fondo};border-radius:18px;padding:20px 18px 18px;box-shadow:0 0 30px ${isNom ? 'rgba(125,211,252,.18)' : 'rgba(232,121,249,.18)'};">
          <p style="font-size:10px;letter-spacing:.16em;text-transform:uppercase;opacity:.75;margin:0 0 4px;">${titulo}</p>
          <p style="font-family:monospace;font-size:10px;letter-spacing:.14em;opacity:.6;margin:0 0 10px;">Nº ${esc(serie)}</p>
          <h3 style="margin:0 0 4px;font-family:Cinzel,Georgia,serif;font-size:19px;letter-spacing:.04em;">${esc(info.name)}</h3>
          <p style="margin:0 0 12px;font-size:13px;opacity:.8;">${esc(info.category)}</p>
          <div style="display:flex;justify-content:center;"><canvas id="paseQR" style="background:#fff;border-radius:12px;padding:8px;"></canvas></div>
          <p style="font-family:monospace;font-size:14px;letter-spacing:.08em;margin:12px 0 0;">${esc(info.code)}</p>
        </div>

        <p style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.7;margin:16px 0 6px;text-align:left;">Message to send by DM</p>
        <textarea id="paseMsg" readonly rows="4" style="width:100%;font-size:12px;line-height:1.5;border-radius:10px;padding:10px;box-sizing:border-box;background:rgba(255,255,255,.05);color:inherit;border:1px solid rgba(226,232,240,.2);font-family:Inter,Arial,sans-serif;">${esc(mensaje({ ...info, link: link }))}</textarea>

        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px;">
          <button type="button" data-copy="link" style="${BTN}">Copy link</button>
          <button type="button" data-copy="msg" style="${BTN_MAIN}">Copy DM message</button>
          <button type="button" data-dl="qr" style="${BTN}">Download QR</button>
          <a href="${esc(link)}" target="_blank" rel="noopener noreferrer" style="${BTN}">Open pass (test)</a>
        </div>
        <p style="font-size:11px;color:#f87171;margin:12px 0 0;">Personal pass: do not publish it. Anyone with the code can see this pass.</p>
      </div>`;

    const canvas = el.querySelector('#paseQR');
    cargarQR()
      .then(() => QRCode.toCanvas(canvas, link, { width: 220, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#050507', light: '#ffffff' } }))
      .catch(err => {
        console.error('QR:', err);
        canvas.replaceWith(Object.assign(document.createElement('p'), {
          textContent: 'The QR generator could not load. Check your connection and open this again.'
        }));
      });

    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.copy) {
        const txt = b.dataset.copy === 'link' ? link : el.querySelector('#paseMsg').value;
        const etiqueta = b.dataset.copy === 'link' ? 'Copy link' : 'Copy DM message';
        try {
          await navigator.clipboard.writeText(txt);
          b.textContent = 'Copied!';
          setTimeout(() => { b.textContent = etiqueta; }, 1500);
        } catch (err) {
          const ta = el.querySelector('#paseMsg');
          ta.value = txt;
          ta.select();
          b.textContent = 'Selected: copy manually';
        }
      }
      if (b.dataset.dl && canvas && canvas.toDataURL) {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${info.code}.png`;
        a.click();
      }
    });
  }

  window.Pases = { generarCodigo, normalizarCodigo, linkPase, mensaje, crear, mostrar, leerEnlaces, aplicarEnlacesAPases };
})();
