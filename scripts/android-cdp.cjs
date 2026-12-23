/* Small page-level CDP client: Android WebView does not expose browser context management. */
const fs = require('node:fs');

class AndroidPage {
  constructor(socket) {
    this.socket = socket; this.sequence = 0; this.pending = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id); clearTimeout(pending.timeout);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
    socket.addEventListener('close', () => {
      for (const request of this.pending.values()) { clearTimeout(request.timeout); request.reject(new Error('Android WebView disconnected')); }
      this.pending.clear();
    });
  }
  static async connect() {
    const base = process.env.EMERGENCY_CDP_URL || 'http://127.0.0.1:9222';
    const deadline = Date.now() + 60000;
    let target, lastError;
    while (Date.now() < deadline) {
      try {
        const targets = await fetch(base + '/json/list', { signal: AbortSignal.timeout(3000) }).then(response => response.json());
        target = targets.find(item => item.type === 'page');
        if (target) break;
      } catch (error) { lastError = error; }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!target) throw new Error('Android WebView page discovery failed: ' + (lastError?.message || 'no page target'));
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
    return new AndroidPage(socket);
  }
  command(method, params = {}) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { this.pending.delete(id); reject(new Error('CDP command timed out: ' + method)); }, 75000);
      this.pending.set(id, { resolve, reject, timeout });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(fn, argument) {
    const expression = typeof fn === 'string' ? fn : '(' + fn.toString() + ')(' + JSON.stringify(argument) + ')';
    const result = await this.command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async waitForFunction(fn, argument, timeout = 60000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try { if (await this.evaluate(fn, argument)) return; } catch (_) { /* Navigation temporarily invalidates contexts. */ }
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    throw new Error('Android page condition timed out: ' + fn.toString().slice(0, 120));
  }
  waitForSelector(selector) { return this.waitForFunction(selector => !!document.querySelector(selector), selector); }
  waitForLoadState() { return this.waitForFunction(() => document.readyState === 'complete'); }
  async goto(url) {
    await this.command('Page.navigate', { url });
    await this.waitForFunction(url => location.href === url && document.readyState === 'complete', url);
  }
  url() { return this.evaluate(() => location.href); }
  title() { return this.evaluate(() => document.title); }
  async click(selector) {
    const point = await this.evaluate(selector => {
      const el = document.querySelector(selector);
      if (!el) throw new Error('Missing click target: ' + selector);
      el.scrollIntoView({block: 'center'});
      const r = el.getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + r.height / 2};
    }, selector);
    await this.command('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point]});
    await this.command('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  }
  async screenshot(path) {
    const result = await this.command('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path, Buffer.from(result.data, 'base64'));
  }
  close() { this.socket.close(); }
}
module.exports = { AndroidPage };
