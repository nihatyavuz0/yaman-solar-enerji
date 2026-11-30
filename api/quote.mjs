import crypto from 'node:crypto';

const PRODUCTION_ORIGIN = 'https://yaman-solar-enerji.vercel.app';
const MAX_BODY_BYTES = 4096;
const MAX_TRACKED_IPS = 2000;

const ALLOWED_SERVICES = new Set([
  'Villa Çatı GES',
  'Bağ Evi (Off-Grid)',
  'Karavan Solar Sistemi',
  'Tekne & Marin Solar',
  'Tarımsal Sulama Sistemi',
  'Araç Şarj İstasyonu',
  'Montaj & Kurulum',
]);

// Sliding-window in-memory rate limit store (warm-instance protection)
const rateLimitStore = new Map();

function getRateLimitConfig() {
  const maxRequests = Number.parseInt(process.env.QUOTE_RATE_LIMIT_MAX || '5', 10);
  const windowMs = Number.parseInt(process.env.QUOTE_RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10);
  return {
    maxRequests: Number.isFinite(maxRequests) && maxRequests > 0 ? maxRequests : 5,
    windowMs: Number.isFinite(windowMs) && windowMs >= 1000 ? windowMs : 15 * 60 * 1000,
  };
}

function getAllowedOrigins() {
  const origins = new Set([PRODUCTION_ORIGIN]);

  if (process.env.ALLOWED_ORIGINS) {
    for (const raw of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = raw.trim().replace(/\/+$/, '');
      if (trimmed.startsWith('https://')) {
        origins.add(trimmed);
      }
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, '')}`);
  }

  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '')}`);
  }

  return origins;
}

function isLocalDevOrigin(origin) {
  const isProd = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
  if (isProd) return false;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
}

function resolveCorsOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return { allowed: true, headerOrigin: PRODUCTION_ORIGIN };
  const normalized = origin.trim().replace(/\/+$/, '');
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.has(normalized) || isLocalDevOrigin(normalized)) {
    return { allowed: true, headerOrigin: normalized };
  }
  return { allowed: false, headerOrigin: null };
}

function buildHeaders(corsOrigin, extra = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    Vary: 'Origin',
    ...extra,
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Accept';
  }
  return headers;
}

function getClientIp(request) {
  const vercelIp = request.headers.get('x-vercel-forwarded-for');
  if (vercelIp) return vercelIp.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

function checkRateLimit(ip, now = Date.now()) {
  const { maxRequests, windowMs } = getRateLimitConfig();
  const windowStart = now - windowMs;

  if (rateLimitStore.size > MAX_TRACKED_IPS) {
    for (const [key, timestamps] of rateLimitStore.entries()) {
      const recent = timestamps.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        rateLimitStore.delete(key);
      } else {
        rateLimitStore.set(key, recent);
      }
    }
  }

  const existing = (rateLimitStore.get(ip) || []).filter((ts) => ts > windowStart);

  if (existing.length >= maxRequests) {
    const oldestInWindow = existing[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    rateLimitStore.set(ip, existing);
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetEpochSec: Math.ceil((oldestInWindow + windowMs) / 1000),
      retryAfterSec,
    };
  }

  existing.push(now);
  rateLimitStore.set(ip, existing);
  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - existing.length),
    resetEpochSec: Math.ceil((now + windowMs) / 1000),
    retryAfterSec: 0,
  };
}

function maskPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '***';
  return `${'*'.repeat(digits.length - 4)}${digits.slice(-4)}`;
}

function maskEmail(email) {
  if (!email) return '';
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function containsUnsafeChars(str) {
  // Reject HTML brackets and ASCII control characters
  return /[<>]/.test(str) || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(str);
}

function validateQuoteInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Geçersiz istek gövdesi.' };
  }

  const website = typeof raw.website === 'string' ? raw.website.trim() : '';
  if (website.length > 0) {
    return { ok: false, suspicious: 'honeypot', error: 'Talebiniz doğrulanamadı.' };
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const phone = typeof raw.phone === 'string' ? raw.phone.trim() : '';
  const email = typeof raw.email === 'string' ? raw.email.trim() : '';
  const city = typeof raw.city === 'string' ? raw.city.trim() : '';
  const service = typeof raw.service === 'string' ? raw.service.trim() : '';
  const message = typeof raw.message === 'string' ? raw.message.trim() : '';

  if (name.length < 2 || name.length > 100 || containsUnsafeChars(name)) {
    return { ok: false, error: 'Lütfen geçerli bir ad soyad girin (2–100 karakter).' };
  }

  if (phone.length > 25 || !/^[0-9+\s().-]+$/.test(phone)) {
    return { ok: false, error: 'Lütfen geçerli bir telefon numarası girin.' };
  }
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    return { ok: false, error: 'Telefon numarası en az 10, en fazla 15 rakam içermelidir.' };
  }

  if (email.length > 0) {
    if (email.length > 120 || containsUnsafeChars(email) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email)) {
      return { ok: false, error: 'Lütfen geçerli bir e-posta adresi girin.' };
    }
  }

  if (city.length < 2 || city.length > 100 || containsUnsafeChars(city)) {
    return { ok: false, error: 'Lütfen geçerli bir il / ilçe bilgisi girin (2–100 karakter).' };
  }

  if (!ALLOWED_SERVICES.has(service)) {
    return { ok: false, error: 'Lütfen listeden geçerli bir hizmet türü seçin.' };
  }

  if (message.length > 1500 || containsUnsafeChars(message)) {
    return { ok: false, error: 'Proje notunuz geçersiz karakter içeriyor veya 1500 karakteri aşıyor.' };
  }

  return {
    ok: true,
    data: { name, phone, email, city, service, message },
  };
}

export function __resetRateLimitForTests() {
  rateLimitStore.clear();
}

export async function OPTIONS(request) {
  const cors = resolveCorsOrigin(request);
  if (!cors.allowed) {
    return new Response(null, { status: 403, headers: buildHeaders(null) });
  }
  return new Response(null, { status: 204, headers: buildHeaders(cors.headerOrigin) });
}

export async function POST(request) {
  const ip = getClientIp(request);
  const cors = resolveCorsOrigin(request);

  if (!cors.allowed) {
    console.warn(JSON.stringify({ event: 'quote.blocked_origin', ip }));
    return Response.json(
      { ok: false, error: 'Bu kaynaktan gelen isteklere izin verilmiyor.' },
      { status: 403, headers: buildHeaders(null) }
    );
  }

  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite === 'cross-site') {
    console.warn(JSON.stringify({ event: 'quote.blocked_cross_site', ip }));
    return Response.json(
      { ok: false, error: 'Çapraz kaynaklı form gönderimine izin verilmiyor.' },
      { status: 403, headers: buildHeaders(cors.headerOrigin) }
    );
  }

  const rate = checkRateLimit(ip);
  const rateHeaders = {
    'X-RateLimit-Limit': String(rate.limit),
    'X-RateLimit-Remaining': String(rate.remaining),
    'X-RateLimit-Reset': String(rate.resetEpochSec),
  };

  if (!rate.allowed) {
    console.warn(JSON.stringify({ event: 'quote.rate_limited', ip, retryAfterSec: rate.retryAfterSec }));
    return Response.json(
      {
        ok: false,
        error: `Çok fazla talep gönderildi. Lütfen ${rate.retryAfterSec} saniye sonra tekrar deneyin.`,
      },
      {
        status: 429,
        headers: buildHeaders(cors.headerOrigin, {
          ...rateHeaders,
          'Retry-After': String(rate.retryAfterSec),
        }),
      }
    );
  }

  try {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return Response.json(
        { ok: false, error: 'İstek yalnızca application/json biçiminde gönderilmelidir.' },
        { status: 415, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
      );
    }

    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
      return Response.json(
        { ok: false, error: 'Gönderilen veri boyutu sınırı aşıyor.' },
        { status: 413, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
      );
    }

    let parsedBody;
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      return Response.json(
        { ok: false, error: 'Geçersiz JSON biçimi.' },
        { status: 400, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
      );
    }

    const validation = validateQuoteInput(parsedBody);
    if (!validation.ok) {
      if (validation.suspicious) {
        console.warn(JSON.stringify({ event: 'quote.suspicious_submission', reason: validation.suspicious, ip }));
      }
      return Response.json(
        { ok: false, error: validation.error },
        { status: 400, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
      );
    }

    const { name, phone, email, city, service, message } = validation.data;
    const referenceId = `YSE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Optional server-only webhook forwarding (never exposed to browser)
    const webhookUrl = process.env.QUOTE_WEBHOOK_URL;
    if (webhookUrl && webhookUrl.startsWith('https://')) {
      try {
        const webhookRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referenceId,
            receivedAt: new Date().toISOString(),
            name,
            phone,
            email,
            city,
            service,
            message,
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (!webhookRes.ok) {
          console.error(JSON.stringify({ event: 'quote.webhook_failed', referenceId, status: webhookRes.status }));
        }
      } catch {
        console.error(JSON.stringify({ event: 'quote.webhook_error', referenceId }));
      }
    }

    console.info(
      JSON.stringify({
        event: 'quote.accepted',
        referenceId,
        service,
        city,
        phoneMasked: maskPhone(phone),
        emailMasked: maskEmail(email),
      })
    );

    return Response.json(
      {
        ok: true,
        referenceId,
        message: `Teşekkürler ${name}! "${service}" talebiniz (${city}) sunucumuzda doğrulandı ve ${referenceId} referans numarasıyla alındı. Mühendislik ekibimiz en kısa sürede sizinle iletişime geçecektir.`,
      },
      { status: 200, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
    );
  } catch {
    console.error(JSON.stringify({ event: 'quote.internal_error', ip }));
    return Response.json(
      { ok: false, error: 'İstek işlenirken beklenmeyen bir hata oluştu.' },
      { status: 500, headers: buildHeaders(cors.headerOrigin, rateHeaders) }
    );
  }
}
