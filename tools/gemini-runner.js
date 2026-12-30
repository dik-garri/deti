// Запускается на странице gemini.google.com (вкладка с вашим аккаунтом).
// Очередь — localStorage[KEY] = [{id, prompt}]; KEY = window.__bkKey || 'bkQueue'
// (несколько вкладок — каждая со своим ключом: bkQueue, bkQueue2…).
// Для каждой истории: новый чат → вставить промпт → отправить → дождаться картинки →
// скачать как bk-<id>.png. Журнал — localStorage.bkLog. Остановить: window.__bkStop = true.
// Неудача (отказ, ошибка, таймаут) — один повтор в конце очереди.
//
// Ожидание построено на MutationObserver, а не на setTimeout: Chrome в фоновых вкладках
// тормозит таймеры до одного срабатывания в минуту, а изменения DOM — нет.
(() => {
  const KEY = window.__bkKey || 'bkQueue';
  const log = (e) => {
    const l = JSON.parse(localStorage.getItem('bkLog') || '[]');
    l.push({ ...e, q: KEY, t: new Date().toISOString().slice(11, 19) });
    localStorage.setItem('bkLog', JSON.stringify(l));
  };
  // Ждёт, пока pred() вернёт истину: проверка на каждое изменение DOM и на загрузку картинок.
  const waitFor = (pred, ms) => new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; obs.disconnect(); document.removeEventListener('load', check, true); clearTimeout(tm); clearInterval(iv); resolve(v); };
    const check = () => { if (window.__bkStop) return finish('stop'); try { const v = pred(); if (v) finish(v); } catch (e) { /* ждём дальше */ } };
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    document.addEventListener('load', check, true);
    const tm = setTimeout(() => finish(null), ms);
    const iv = setInterval(check, 5000); // если ответ уже пришёл и страница больше не меняется
    check();
  });
  const LIMIT = /limit|try again later|quota|лимит/i;
  const bigImgs = () => [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth >= 1000);

  async function one(item) {
    // Новый чат — это адрес /app. Старый ответ после перехода ещё какое-то время висит в DOM
    // (особенно в фоновой вкладке), поэтому старые ответы и картинки просто запоминаем и игнорируем.
    const oldResp = new Set(document.querySelectorAll('model-response'));
    const before = new Set(bigImgs().map((i) => i.src));
    let ed = null;
    for (let i = 0; i < 5 && !ed; i++) {
      document.querySelector('a[aria-label="New chat"]')?.click();
      ed = await waitFor(() => location.pathname === '/app' && document.querySelector('.ql-editor'), 6000);
      if (ed === 'stop') return { status: 'stopped' };
    }
    if (!ed) return { status: 'no-editor' };
    ed.focus();
    document.execCommand('selectAll', false);
    document.execCommand('insertText', false, item.prompt);
    const send = await waitFor(() => {
      const b = document.querySelector('button[aria-label="Send message"]');
      return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b;
    }, 15000);
    if (send === 'stop') return { status: 'stopped' };
    if (!send) return { status: 'no-send' };
    send.click();
    const t0 = Date.now();
    const res = await waitFor(() => {
      const img = bigImgs().find((i) => !before.has(i.src));
      if (img) return { img };
      const busy = document.querySelector('button[aria-label*="Stop" i]');
      const resp = [...document.querySelectorAll('model-response')].filter((m) => !oldResp.has(m)).pop();
      const text = resp ? resp.innerText.trim() : '';
      if (!busy && LIMIT.test(text)) return { text };
      if (!busy && Date.now() - t0 > 45000 && text && !/image is ready|creating your image/i.test(text)) return { text };
      return null;
    }, 300000);
    if (res === 'stop') return { status: 'stopped' };
    if (!res) return { status: 'timeout' };
    if (res.text) return { status: 'text', text: res.text.slice(0, 200) };
    const a = document.createElement('a');
    a.href = res.img.src;
    a.download = `bk-${item.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Gemini ещё дописывает ответ после картинки — пока не закончит, «New chat» не срабатывает.
    await waitFor(() => !document.querySelector('button[aria-label*="Stop" i]'), 120000);
    // Дать браузеру забрать blob до перехода в новый чат. Одиночный таймер (не цепочка)
    // в фоне тормозится лишь до ~1 с, так что это не замедляет работу.
    await new Promise((r) => setTimeout(r, 2500));
    return { status: 'ok', sec: Math.round((Date.now() - t0) / 1000) };
  }

  async function run() {
    window.__bkStop = false;
    window.__bkRunning = true;
    while (!window.__bkStop) {
      const q = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!q.length) break;
      const item = q[0];
      let r;
      try { r = await one(item); } catch (e) { r = { status: 'error', text: String(e).slice(0, 200) }; }
      log({ id: item.id, ...r });
      if (r.status === 'stopped') break;
      // Страница не та (нет поля ввода) — остановиться, а не прогонять всю очередь вхолостую.
      if (r.status === 'no-editor' || r.status === 'no-send') { window.__bkStop = true; break; }
      // Лимит — не вина картинки: оставить её первой в очереди и остановиться.
      if (r.status === 'text' && LIMIT.test(r.text)) { log({ id: '-', status: 'halt-limit' }); break; }
      const rest = JSON.parse(localStorage.getItem(KEY) || '[]').filter((x) => x.id !== item.id || x.retried !== item.retried);
      if (r.status !== 'ok' && !item.retried) rest.push({ ...item, retried: true });
      localStorage.setItem(KEY, JSON.stringify(rest));
    }
    window.__bkRunning = false;
  }
  if (!window.__bkRunning) run();
  return `started ${KEY}`;
})();
