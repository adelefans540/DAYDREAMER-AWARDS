/* Mensajes, confirmaciones y campos con el estilo del sitio.
   Reemplazan alert(), confirm() y prompt() del navegador. */
(function () {
  'use strict';

  const esIdioma = () => (document.documentElement.lang || 'en').toLowerCase().startsWith('es');
  const textos = () => (esIdioma() ? { ok: 'Aceptar', cancelar: 'Cancelar' } : { ok: 'OK', cancelar: 'Cancel' });

  function abrir(mensaje, opciones) {
    const cfg = Object.assign({ modo: 'aviso', valor: '' }, opciones || {});
    const modo = cfg.modo;
    const t = textos();

    return new Promise(resolve => {
      const previo = document.activeElement;

      const capa = document.createElement('div');
      capa.setAttribute('role', 'dialog');
      capa.setAttribute('aria-modal', 'true');
      capa.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(5,5,7,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';

      const tarjeta = document.createElement('div');
      tarjeta.style.cssText = 'width:100%;max-width:420px;border-radius:18px;padding:24px 22px;text-align:center;font-family:Inter,Arial,sans-serif;color:var(--text-main,#f3f4f6);background:linear-gradient(135deg,rgba(255,255,255,.12),var(--card-bg,rgba(14,17,23,.94)) 45%,rgba(125,211,252,.14));border:1px solid rgba(226,232,240,.25);box-shadow:0 18px 46px rgba(0,0,0,.5);';

      const marca = document.createElement('p');
      marca.textContent = 'Daydreamers Awards';
      marca.style.cssText = 'margin:0 0 12px;font-family:Cinzel,Georgia,serif;font-size:.72rem;letter-spacing:.18em;text-transform:uppercase;opacity:.75;';

      const texto = document.createElement('p');
      texto.textContent = String(mensaje == null ? '' : mensaje);
      texto.style.cssText = 'margin:0 0 16px;font-size:.98rem;line-height:1.55;white-space:pre-line;';

      let campo = null;
      if (modo === 'pedir') {
        campo = document.createElement('input');
        campo.type = 'text';
        campo.value = cfg.valor || '';
        campo.style.cssText = 'width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(226,232,240,.3);background:rgba(255,255,255,.06);color:inherit;font:inherit;margin-bottom:16px;box-sizing:border-box;';
      }

      const fila = document.createElement('div');
      fila.style.cssText = 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;';

      const boton = (txt, principal) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = txt;
        b.style.cssText = principal
          ? 'min-width:120px;padding:11px 18px;border:none;border-radius:12px;cursor:pointer;font:700 .8rem Cinzel,Georgia,serif;letter-spacing:.1em;text-transform:uppercase;color:#0b0d12;background:linear-gradient(90deg,#7dd3fc,#ffffff,#e879f9);'
          : 'min-width:120px;padding:11px 18px;border-radius:12px;cursor:pointer;font:600 .8rem Cinzel,Georgia,serif;letter-spacing:.1em;text-transform:uppercase;color:inherit;background:transparent;border:1px solid rgba(226,232,240,.3);';
        return b;
      };

      const cerrar = valorFinal => {
        document.removeEventListener('keydown', teclas, true);
        capa.remove();
        if (previo && previo.focus) previo.focus();
        resolve(valorFinal);
      };
      const aceptar = () => cerrar(modo === 'pedir' ? campo.value : (modo === 'confirmar' ? true : undefined));
      const cancelar = () => cerrar(modo === 'pedir' ? null : (modo === 'confirmar' ? false : undefined));
      const teclas = e => {
        if (e.key === 'Escape') { e.preventDefault(); cancelar(); }
        if (e.key === 'Enter' && (modo !== 'pedir' || document.activeElement === campo)) { e.preventDefault(); aceptar(); }
      };

      const bAceptar = boton(t.ok, true);
      bAceptar.onclick = aceptar;
      fila.appendChild(bAceptar);
      if (modo !== 'aviso') {
        const bCancelar = boton(t.cancelar, false);
        bCancelar.onclick = cancelar;
        fila.appendChild(bCancelar);
      }

      tarjeta.append(marca, texto);
      if (campo) tarjeta.appendChild(campo);
      tarjeta.appendChild(fila);
      capa.appendChild(tarjeta);
      capa.addEventListener('click', e => { if (e.target === capa && modo !== 'aviso') cancelar(); });

      document.addEventListener('keydown', teclas, true);
      document.body.appendChild(capa);
      (campo || bAceptar).focus();
      if (campo) campo.select();
    });
  }

  window.sitioAviso = msg => abrir(msg, { modo: 'aviso' }).then(() => undefined);
  window.sitioConfirmar = msg => abrir(msg, { modo: 'confirmar' });
  window.sitioPedir = (msg, valor) => abrir(msg, { modo: 'pedir', valor: valor });
})();