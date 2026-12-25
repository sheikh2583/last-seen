/**
 * Drives the Chrome that is already on this computer, over its debugging protocol. No packages needed.
 * Set CHROME to the path of the browser if it is not in one of the usual places.
 */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';

const PLACES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

/** One browser with its own empty profile. */
export class Chrome {
  /** @param {{headless?: boolean, flags?: string[]}} [options] */
  static async launch({ headless = true, flags = [] } = {}) {
    const path = PLACES.find((place) => place && existsSync(place));
    if (!path) throw new Error('Chrome was not found. Set the CHROME environment variable to its path.');
    const profile = mkdtempSync(join(tmpdir(), 'last-to-know-'));
    const child = spawn(path, [
      ...(headless ? ['--headless=new'] : []),
      '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
      '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...flags,
      'about:blank',
    ], { stdio: 'ignore' });
    const portFile = join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
    await sleep(100);
    const [port, route] = readFileSync(portFile, 'utf8').trim().split('\n');
    const socket = new WebSocket(`ws://127.0.0.1:${port}${route}`);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    return new Chrome(child, socket, profile);
  }

  /**
   * @param {import('node:child_process').ChildProcess} child
   * @param {WebSocket} socket
   * @param {string} profile
   */
  constructor(child, socket, profile) {
    this.child = child;
    this.socket = socket;
    this.profile = profile;
    this.nextId = 1;
    /** @type {Map<number, {resolve: (value: any) => void, reject: (error: Error) => void, method: string}>} */
    this.waiting = new Map();
    /** @type {Map<string, Page>} */
    this.pages = new Map();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(String(data));
      const call = this.waiting.get(message.id);
      if (call) {
        this.waiting.delete(message.id);
        if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
        else call.resolve(message.result);
      } else if (message.sessionId) {
        this.pages.get(message.sessionId)?.hear(message);
      }
    });
    // A browser that has gone will not answer what is still open.
    socket.addEventListener('close', () => {
      for (const { reject, method } of this.waiting.values()) reject(new Error(`${method}: the browser has closed`));
      this.waiting.clear();
    });
  }

  /**
   * @param {string} method
   * @param {object} [params]
   * @param {string} [sessionId]
   * @returns {Promise<any>}
   */
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  /**
   * @param {string} url
   * @param {{width?: number, height?: number, scale?: number, touch?: boolean, calm?: boolean, before?: string}} [options]
   */
  async open(url, { width = 1920, height = 1080, scale = 1, touch = false, calm = false, before } = {}) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', newWindow: true });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const page = new Page(this, sessionId, targetId);
    this.pages.set(sessionId, page);
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map((method) => page.send(method)));
    await page.resize(width, height, scale);
    if (touch) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (calm) {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    }
    if (before) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    await page.go(url);
    return page;
  }

  async close() {
    await this.send('Browser.close').catch(() => {});
    this.socket.close();
    for (let i = 0; i < 50 && this.child.exitCode === null; i++) await sleep(100);
    if (this.child.exitCode === null) this.child.kill();
    // Only the profile made by launch() above is removed.
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

/** One window. */
export class Page {
  /**
   * @param {Chrome} chrome
   * @param {string} sessionId
   * @param {string} targetId
   */
  constructor(chrome, sessionId, targetId) {
    this.chrome = chrome;
    this.sessionId = sessionId;
    this.targetId = targetId;
    /** Uncaught errors, console errors and failed requests. @type {string[]} */
    this.problems = [];
    /** @type {(() => void)[]} */
    this.loaded = [];
  }

  /** @param {{method: string, params: any}} message */
  hear({ method, params }) {
    if (method === 'Page.loadEventFired') this.loaded.splice(0).forEach((resolve) => resolve());
    if (method === 'Runtime.exceptionThrown') {
      this.problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    }
    if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) {
      this.problems.push(params.args.map((/** @type {any} */ arg) => arg.value ?? arg.description).join(' '));
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      this.problems.push(`${params.entry.text} ${params.entry.url ?? ''}`);
    }
  }

  /**
   * @param {string} method
   * @param {object} [params]
   */
  send(method, params) {
    return this.chrome.send(method, params, this.sessionId);
  }

  /** @param {string} url */
  async go(url) {
    const loaded = new Promise((resolve) => this.loaded.push(() => resolve(undefined)));
    await this.send('Page.navigate', { url });
    await loaded;
  }

  /**
   * Runs an expression in the page and returns its value.
   * @param {string} expression
   */
  async run(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true, userGesture: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  /**
   * Waits until an expression is true.
   * @param {string} expression
   * @param {number} [seconds]
   */
  async until(expression, seconds = 30) {
    const end = performance.now() + seconds * 1000;
    while (performance.now() < end) {
      if (await this.run(expression)) return;
      await sleep(15);
    }
    throw new Error(`Waited ${seconds} s for: ${expression}`);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  async touch(x, y) {
    await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  /**
   * Gives the window another shape, as turning a phone does.
   * @param {number} width
   * @param {number} height
   * @param {number} [scale]
   */
  async resize(width, height, scale = 1) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  }

  /** @param {string} key */
  async key(key) {
    const text = key.length === 1 ? key : undefined;
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, text });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key });
  }

  /**
   * @param {string | URL} [file]
   * @returns {Promise<Buffer>}
   */
  async picture(file) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const picture = Buffer.from(data, 'base64');
    if (file) writeFileSync(file, picture);
    return picture;
  }
}
