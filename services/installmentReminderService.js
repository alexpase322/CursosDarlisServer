// Recordatorio de segunda cuota (programa de pago único vendido en cuotas).
// La admin elige a quién se le manda desde /admin/recordatorio-cuota.
// Fecha límite = mismo día del mes siguiente al último pago. Si ese mes no
// tiene ese día, el último día del mes (31 de enero → 28/29 de febrero).
// Las fechas se leen en la hora de Florida, la de Darlis, para que un pago
// hecho de noche no salga con el día siguiente.
// Diseño: .progreso/recordatorio-cuota/DISENO.md (carpeta CursosDarlis).

const TIME_ZONE = 'America/New_York';

const WHATSAPP_LABEL = '+1 (689) 215-2124';
const WHATSAPP_URL = `https://wa.me/16892152124?text=${encodeURIComponent(
    'Hola Darlis, quiero pagar mi segunda cuota de Arquitecta de tu Propio Éxito.'
)}`;

const SUBJECT = 'Recordatorio: tu segunda cuota de Arquitecta de tu Propio Éxito';

const MONTHS_ES = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

const partsFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
});

// Día, mes (1-12) y año de una fecha, vistos en la hora de Florida.
function localDateParts(date) {
    const parts = partsFormatter.formatToParts(new Date(date));
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return { y: get('year'), m: get('month'), d: get('day') };
}

const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function dueDateFrom(date) {
    const { y, m, d } = localDateParts(date);
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    return { y: nextY, m: nextM, d: Math.min(d, daysInMonth(nextY, nextM)) };
}

// Días para pagar contados desde la fecha de pago de cada alumna, no desde el
// día del envío: si le tocaba el 3 de diciembre, el plazo es hasta el 6.
// Es solo el texto: nada elimina usuarias automáticamente, eso lo hace la
// admin a mano desde el panel.
const GRACE_DAYS = 3;

function addDays({ y, m, d }, days) {
    const t = new Date(Date.UTC(y, m - 1, d + days));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

const formatDayMonthEs = ({ m, d }) => `${d} de ${MONTHS_ES[m - 1]}`;

// 'YYYY-MM-DD', para ordenar y comparar en la lista del panel.
const isoDay = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const escapeHtml = (s) => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// `today` existe para las pruebas; en el servidor es la fecha actual.
// El plazo es siempre la fecha de pago + GRACE_DAYS; `today` solo cambia si se
// dice en presente o en pasado, y si se avisa que ese plazo ya venció.
function buildInstallmentEmail({ name, paidAt, today = new Date() }) {
    const displayName = (name || '').trim() || 'Arquitecta';
    const lastPaidLabel = formatDayMonthEs(localDateParts(paidAt));
    const due = dueDateFrom(paidAt);
    const dueLabel = formatDayMonthEs(due);
    const lastDay = addDays(due, GRACE_DAYS);
    const lastDayLabel = formatDayMonthEs(lastDay);
    const todayIso = isoDay(localDateParts(today));
    const isOverdue = isoDay(due) < todayIso;
    const isGraceOver = isoDay(lastDay) < todayIso;

    const intro = 'Te recordamos que tienes pendiente el pago de tu segunda cuota del programa Arquitecta de tu Propio Éxito.';
    // La misma frase para el texto y el HTML; en el HTML se resalta el plazo.
    const datesWith = (mark) => [
        `Tu último pago fue el ${lastPaidLabel} y tu fecha de pago ${isOverdue ? 'era' : 'es'} el ${mark(dueLabel)}.`,
        isGraceOver
            ? `A partir de esa fecha tenías ${GRACE_DAYS} días para realizar el pago, ${mark(`hasta el ${lastDayLabel}`)}. Ese plazo ya venció: si no realizas el pago, la plataforma eliminará tu usuario.`
            : `A partir de esa fecha tienes ${GRACE_DAYS} días para realizar el pago, ${mark(`hasta el ${lastDayLabel}`)}; si no, la plataforma eliminará tu usuario.`
    ].join(' ');
    const datesText = datesWith((t) => t);
    const datesHtml = datesWith((t) => `<strong style="color:#905361;">${t}</strong>`);
    const reminder = `${intro} ${datesText}`;
    const howToPay = `Para pagarla, comunícate con Darlis al ${WHATSAPP_LABEL} por WhatsApp.`;

    const text = [
        `Hola, ${displayName}:`,
        '',
        reminder,
        '',
        howToPay,
        '',
        `WhatsApp de Darlis: ${WHATSAPP_URL}`,
        '',
        'Gracias por ser parte de Arquitecta de tu Propio Éxito.'
    ].join('\n');

    const html = `
<div style="font-family:'Helvetica Neue',Arial,sans-serif;background:#F7F2EF;padding:32px 16px;color:#1B3854;">
  <table width="100%" style="max-width:520px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 8px 24px rgba(27,56,84,0.08);">
    <tr><td style="background:linear-gradient(135deg,#905361 0%,#5E2B35 100%);padding:32px;text-align:center;color:#fff;">
      <h1 style="margin:0;font-size:24px;">Hola, ${escapeHtml(displayName)}</h1>
      <p style="margin:8px 0 0;font-size:14px;opacity:0.95;">Recordatorio de tu segunda cuota</p>
    </td></tr>
    <tr><td style="padding:32px;">
      <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">
        Te recordamos que tienes pendiente el pago de tu <strong>segunda cuota</strong> del programa Arquitecta de tu Propio Éxito.
      </p>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">
        ${datesHtml}
      </p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${escapeHtml(howToPay)}</p>
      <div style="text-align:center;">
        <a href="${escapeHtml(WHATSAPP_URL)}" style="display:inline-block;margin:6px;padding:12px 24px;background:#905361;color:#fff;font-weight:700;text-decoration:none;border-radius:12px;">
          Escribir a Darlis por WhatsApp
        </a>
      </div>
      <p style="margin:24px 0 0;font-size:13px;color:#64748b;text-align:center;">
        Gracias por ser parte de Arquitecta de tu Propio Éxito.
      </p>
    </td></tr>
  </table>
</div>`;

    return { subject: SUBJECT, html, text, lastPaidLabel, dueLabel, isOverdue };
}

// ─────────────────────────────────────────────────────────────────────────
// Lista y envío (con base de datos).
// "Último pago" = el más reciente con estado pagado y monto > 0, igual que el
// panel de Suscripciones pero sin contar los de $0 (invitaciones, pruebas).
// ─────────────────────────────────────────────────────────────────────────
const mongoose = require('mongoose');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { safeSearchRegex } = require('../middleware/security');

const MAX_PER_SEND = 50;
const normEmail = (e) => String(e || '').toLowerCase().trim();
const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id)) && /^[a-f\d]{24}$/i.test(String(id));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Mapa correo → { paidAt, amountUSD, plan, count } con el último pago válido.
async function lastValidPayments(emails) {
    if (!emails.length) return new Map();
    const rows = await Payment.aggregate([
        { $match: { email: { $in: emails }, status: 'paid', amountUSD: { $gt: 0 } } },
        { $sort: { paidAt: -1 } },
        { $group: {
            _id: '$email',
            paidAt: { $first: '$paidAt' },
            amountUSD: { $first: '$amountUSD' },
            plan: { $first: '$plan' },
            count: { $sum: 1 }
        } }
    ]);
    return new Map(rows.map((r) => [r._id, r]));
}

// Precio completo más bajo que ha tenido el pago único ($297 hasta el
// 2026-12-02, $457 hoy). Un solo pago por debajo de esto es una cuota.
const FULL_PRICE_MIN_USD = 297;
const SUBSCRIPTION_PLANS = ['monthly', 'quarterly', 'yearly'];
// Para no mandar dos veces sin querer (doble clic, reintento tras un corte).
const RECENT_MINUTES = 10;

// Tipo de alumna según su pago, para el filtro y las etiquetas del panel:
//   'cuota'       → un solo pago del programa, menor al precio completo
//   'completo'    → pagó el precio completo
//   'suscripcion' → plan mensual, trimestral o anual
//   'varios'      → ya hizo más de un pago
function paymentKind(p) {
    if (SUBSCRIPTION_PLANS.includes(p.plan)) return 'suscripcion';
    if (p.amountUSD >= FULL_PRICE_MIN_USD) return 'completo';
    if (p.count > 1) return 'varios';
    return 'cuota';
}

async function listCandidates({ q, onlyPending = true, page = 1, limit = 50 } = {}) {
    const filter = { role: { $ne: 'admin' } };
    if (q && String(q).trim()) {
        filter.$or = [{ username: safeSearchRegex(q) }, { email: safeSearchRegex(q) }];
    }
    const users = await User.find(filter)
        .select('username email installmentReminderSentAt installmentReminderCount')
        .lean();
    const payments = await lastValidPayments([...new Set(users.map((u) => normEmail(u.email)))]);
    const todayIso = isoDay(localDateParts(new Date()));

    const all = [];
    for (const u of users) {
        const p = payments.get(normEmail(u.email));
        if (!p) continue;
        const kind = paymentKind(p);
        if (onlyPending && kind !== 'cuota') continue;
        const due = dueDateFrom(p.paidAt);
        const dueDate = isoDay(due);
        all.push({
            _id: u._id,
            username: u.username,
            email: u.email,
            lastPayment: { paidAt: p.paidAt, amountUSD: p.amountUSD, plan: p.plan },
            paymentsCount: p.count,
            kind,
            dueDate,
            dueLabel: formatDayMonthEs(due),
            isOverdue: dueDate < todayIso,
            reminder: { sentAt: u.installmentReminderSentAt || null, count: u.installmentReminderCount || 0 }
        });
    }
    all.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || String(a.username).localeCompare(String(b.username)));

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const start = (pageNum - 1) * limitNum;
    return { items: all.slice(start, start + limitNum), total: all.length, page: pageNum, limit: limitNum };
}

async function previewFor(userId) {
    if (!isValidId(userId)) return null;
    const user = await User.findOne({ _id: userId, role: { $ne: 'admin' } }).select('username email').lean();
    if (!user) return null;
    const p = (await lastValidPayments([normEmail(user.email)])).get(normEmail(user.email));
    if (!p) return null;
    const { subject, html } = buildInstallmentEmail({ name: user.username, paidAt: p.paidAt });
    return { subject, html };
}

// sendEmail({ to, subject, html, text }) se inyecta: Resend en el servidor,
// uno falso en las pruebas. Si lanza, esa alumna queda en `failed` y sin marcar.
async function sendReminders({ userIds, sendEmail, pauseMs = 600 }) {
    const unique = [...new Set((userIds || []).map((id) => String(id)))];
    if (unique.length > MAX_PER_SEND) {
        const err = new Error(`Máximo ${MAX_PER_SEND} alumnas por envío`);
        err.code = 'DEMASIADAS';
        throw err;
    }

    const sent = [];
    const failed = [];
    const skipped = [];

    const validIds = unique.filter(isValidId);
    for (const id of unique) if (!isValidId(id)) skipped.push({ _id: id, reason: 'Id no válido' });

    const users = await User.find({ _id: { $in: validIds }, role: { $ne: 'admin' } })
        .select('username email installmentReminderSentAt')
        .lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));
    const recentCutoff = Date.now() - RECENT_MINUTES * 60 * 1000;
    const payments = await lastValidPayments([...new Set(users.map((u) => normEmail(u.email)))]);

    let first = true;
    for (const id of validIds) {
        const user = byId.get(id);
        if (!user) { skipped.push({ _id: id, reason: 'No existe o es administradora' }); continue; }
        const p = payments.get(normEmail(user.email));
        if (!p) { skipped.push({ _id: id, email: user.email, reason: 'Sin pagos registrados' }); continue; }
        const lastSent = user.installmentReminderSentAt ? new Date(user.installmentReminderSentAt).getTime() : 0;
        if (lastSent > recentCutoff) {
            skipped.push({ _id: id, email: user.email, reason: `Ya se le envió hace menos de ${RECENT_MINUTES} minutos` });
            continue;
        }

        if (!first && pauseMs > 0) await sleep(pauseMs);
        first = false;

        const { subject, html, text } = buildInstallmentEmail({ name: user.username, paidAt: p.paidAt });
        try {
            await sendEmail({ to: user.email, subject, html, text });
            await User.updateOne(
                { _id: user._id },
                { $set: { installmentReminderSentAt: new Date() }, $inc: { installmentReminderCount: 1 } }
            );
            sent.push({ _id: id, email: user.email });
        } catch (err) {
            failed.push({ _id: id, email: user.email, reason: err.message || 'Error al enviar' });
        }
    }

    return { sent, failed, skipped };
}

module.exports = {
    MAX_PER_SEND,
    FULL_PRICE_MIN_USD,
    RECENT_MINUTES,
    listCandidates,
    previewFor,
    sendReminders,
    TIME_ZONE,
    WHATSAPP_URL,
    WHATSAPP_LABEL,
    localDateParts,
    dueDateFrom,
    formatDayMonthEs,
    isoDay,
    buildInstallmentEmail
};
