// Запускается в консоли страницы gemini.google.com (вкладка с вашим аккаунтом).
// Берёт очередь промптов из localStorage.bkQueue ([{id, prompt}]), для каждой истории:
// новый чат → вставить промпт → отправить → дождаться картинки → скачать как bk-<id>.png.
// Журнал — localStorage.bkLog. Остановить: window.__bkStop = true.
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (e) => {
    const l = JSON.parse(localStorage.getItem('bkLog') || '[]');
    l.push({ ...e, t: new Date().toISOString().slice(11, 19) });
    localStorage.setItem('bkLog', JSON.stringify(l));
  };
  const bigImgs = () => [...document.querySelectorAll('model-response img, message-content img, img')]
    .filter((i) => i.complete && i.naturalWidth >= 1000);

  async function one(item) {
    document.querySelector('a[aria-label="New chat"]').click();
    await sleep(3000);
    const before = new Set(bigImgs().map((i) => i.src));
    const ed = document.querySelector('.ql-editor');
    if (!ed) return { status: 'no-editor' };
    ed.focus();
    document.execCommand('selectAll', false);
    document.execCommand('insertText', false, item.prompt);
    await sleep(1200);
    const send = document.querySelector('button[aria-label="Send message"]');
    if (!send) return { status: 'no-send' };
    send.click();
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) {
      await sleep(4000);
      if (window.__bkStop) return { status: 'stopped' };
      const img = bigImgs().find((i) => !before.has(i.src));
      if (img) {
        await sleep(1500);
        const a = document.createElement('a');
        a.href = img.src;
        a.download = `bk-${item.id}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        await sleep(2500);
        return { status: 'ok', w: img.naturalWidth, h: img.naturalHeight, sec: Math.round((Date.now() - t0) / 1000) };
      }
      const busy = document.querySelector('button[aria-label*="Stop" i]');
      const resp = [...document.querySelectorAll('model-response')].pop();
      const text = resp ? resp.innerText.trim() : '';
      if (!busy && Date.now() - t0 > 25000 && text && !/generat|creat|loading/i.test(text.slice(0, 40))) {
        return { status: 'text', text: text.slice(0, 200) };
      }
    }
    return { status: 'timeout' };
  }

  async function run() {
    window.__bkStop = false;
    window.__bkRunning = true;
    while (!window.__bkStop) {
      const q = JSON.parse(localStorage.getItem('bkQueue') || '[]');
      if (!q.length) break;
      const item = q[0];
      let r;
      try { r = await one(item); } catch (e) { r = { status: 'error', text: String(e).slice(0, 200) }; }
      log({ id: item.id, ...r });
      if (r.status === 'stopped') break;
      localStorage.setItem('bkQueue', JSON.stringify(q.slice(1)));
      // Лимит или ошибка сервиса — остановиться, чтобы не сжечь очередь.
      if (r.status === 'text' && /limit|try again later|quota|лимит/i.test(r.text)) { log({ id: '-', status: 'halt-limit' }); break; }
      await sleep(3000);
    }
    window.__bkRunning = false;
  }
  if (!window.__bkRunning) run();
  return 'started';
})();
