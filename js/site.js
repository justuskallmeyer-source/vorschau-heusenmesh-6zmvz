/* Kopfzeile (Menü, weiß sobald der Hero vorbei ist) und E-Mail-Link (Adresse erst im Browser zusammengesetzt). */
(() => {
  const kopf = document.querySelector('[data-kopf]');
  const toggle = document.querySelector('[data-toggle]');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const open = kopf.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open);
    });
    kopf.querySelectorAll('.kopf-nav a').forEach(a => a.addEventListener('click', () => { kopf.classList.remove('is-open'); toggle.setAttribute('aria-expanded', false); }));
  }
  const marke = document.querySelector('#was-ist-das');
  if (kopf && marke && !kopf.classList.contains('is-fest')) {
    const upd = () => kopf.classList.toggle('is-fest', marke.getBoundingClientRect().top <= kopf.offsetHeight + 1);
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  }
  const adr = ['frank', 'beachmail.de'].join('@');
  document.querySelectorAll('[data-mail]').forEach(a => { a.href = 'mailto:' + adr + '?subject=HeusenMESH'; });
  document.querySelectorAll('[data-mail-text]').forEach(p => { p.textContent = adr; });
})();
