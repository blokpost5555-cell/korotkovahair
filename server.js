/*
 * Минимальный сервер без зависимостей:
 *  1) отдаёт статический сайт;
 *  2) принимает POST /api/booking и пересылает заявку в ВКонтакте.
 *
 * Токены читаются из переменных окружения или .env и НИКОГДА не уходят в браузер.
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 5173);
const MAX_BODY = 16 * 1024;

function loadEnv(file) {
  const result = {};
  try {
    const text = fs.readFileSync(file, 'utf8');
    text.split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq < 0) return;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      result[key] = value;
    });
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Не удалось прочитать .env:', error.message);
  }
  return result;
}

const fileEnv = loadEnv(path.join(ROOT, '.env'));
const env = Object.assign({}, fileEnv, process.env);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2'
};

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function sendJson(res, code, payload) {
  send(res, code, JSON.stringify(payload));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) {
      const error = new Error('Слишком большая заявка.');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    const parseError = new Error('Некорректный формат заявки.');
    parseError.status = 400;
    throw parseError;
  }
}

const clean = (value, max) => String(value == null ? '' : value).trim().slice(0, max);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const validTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function buildMessage(data) {
  const service = data.service === 'custom' && data.customService
    ? `Предложить свою: ${data.customService}`
    : (data.serviceName || data.service);
  return [
    '💈 Новая заявка с сайта мастера',
    `Заявка №: ${data.bookingId || '—'}`,
    `Имя: ${data.name}`,
    `Телефон: ${data.phone}`,
    `Услуга: ${service}`,
    `Дата: ${data.date}`,
    `Время: ${data.time}`,
    `Комментарий: ${data.comment || '—'}`,
    'Источник: QR-визитка',
    `Сайт: ${env.PUBLIC_URL || ''}`
  ].join('\n');
}

async function sendVk(text) {
  const token = env.VK_ACCESS_TOKEN;
  const peer = env.VK_PEER_ID;
  if (!token || !peer) throw new Error('Бот VK не настроен: заполните VK_ACCESS_TOKEN и VK_PEER_ID в .env.');
  const params = new URLSearchParams({
    access_token: token,
    v: '5.199',
    peer_id: String(peer),
    message: text,
    random_id: String(Math.floor(Math.random() * 2147483647))
  });
  const response = await fetch('https://api.vk.com/method/messages.send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) {
    throw new Error(`VK отклонил заявку: ${result.error && result.error.error_msg ? result.error.error_msg : response.status}`);
  }
}

const attempts = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const previous = (attempts.get(ip) || []).filter((time) => now - time < 10 * 60 * 1000);
  if (previous.length >= 5) {
    attempts.set(ip, previous);
    return true;
  }
  previous.push(now);
  attempts.set(ip, previous);
  return false;
}

async function handleBooking(req, res) {
  try {
    const payload = await readBody(req);
    if (!payload || typeof payload !== 'object') throw new Error('Пустая заявка.');
    if (payload.website) return sendJson(res, 200, { ok: true });

    const data = {
      bookingId: clean(payload.bookingId, 24),
      name: clean(payload.name, 120),
      phone: clean(payload.phone, 30),
      service: clean(payload.service, 60),
      serviceName: clean(payload.serviceName, 120),
      customService: clean(payload.customService, 160),
      date: clean(payload.date, 10),
      time: clean(payload.time, 5),
      comment: clean(payload.comment, 1000)
    };

    if (data.name.length < 2) throw new Error('Укажите имя.');
    if (data.phone.replace(/\D/g, '').length < 10) throw new Error('Укажите телефон.');
    if (!data.service && !data.serviceName) throw new Error('Выберите услугу.');
    if (data.service === 'custom' && !data.customService) throw new Error('Опишите свою услугу.');
    if (!validDate(data.date)) throw new Error('Некорректная дата.');
    if (!validTime(data.time)) throw new Error('Некорректное время.');

    const ip = req.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) throw new Error('Слишком много заявок. Попробуйте через 10 минут.');

    const text = buildMessage(data);
    await sendVk(text);

    console.log(`Заявка: ${data.name}, ${data.phone}, ${data.date} ${data.time} → ВКонтакте`);
    return sendJson(res, 200, { ok: true });
  } catch (error) {
    const status = error.status || (error.name === 'FetchError' ? 502 : 503);
    console.warn('Ошибка заявки:', error.message);
    return sendJson(res, status, { ok: false, error: error.message });
  }
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
  } catch (error) {
    return sendJson(res, 400, { ok: false, error: 'Некорректный адрес.' });
  }

  /* Дешёвый эндпоинт для пинга: он не даёт Render Free уснуть. */
  if (pathname === '/health') {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'Только GET.' });
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/booking') {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Только POST.' });
    return handleBooking(req, res);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { ok: false, error: 'Метод не поддерживается.' });
  }

  if (pathname === '/') pathname = '/index.html';
  const segments = pathname.split('/').filter(Boolean);
  if (segments.some((segment) => segment.startsWith('.'))) return send(res, 404, 'Не найдено', 'text/plain; charset=utf-8');

  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(ROOT + path.sep)) return send(res, 403, 'Доступ запрещён', 'text/plain; charset=utf-8');

  try {
    const content = await fs.promises.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.end(req.method === 'HEAD' ? undefined : content);
  } catch (error) {
    return send(res, error.code === 'ENOENT' ? 404 : 500, error.code === 'ENOENT' ? 'Не найдено' : 'Ошибка сервера', 'text/plain; charset=utf-8');
  }
});

server.listen(PORT, () => {
  console.log(`Сайт: http://localhost:${PORT}`);
  console.log('Заявки отправляются в сообщество ВКонтакте.');
});
