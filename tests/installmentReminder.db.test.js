// Lista de alumnas y envío del recordatorio de segunda cuota.
// Usa SOLO una base de prueba local; se borra al terminar.
// Correr con: npm test   (si Mongo local no responde, estas pruebas se saltan)
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const User = require('../models/User');
const Payment = require('../models/Payment');
const {
    listCandidates,
    previewFor,
    sendReminders,
    buildInstallmentEmail,
    MAX_PER_SEND
} = require('../services/installmentReminderService');

const { assertLocalTestUri } = require('./localTestDb');

const TEST_URI = assertLocalTestUri(process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/arquitecta_test_cuota');

let connected = false;
const ids = {};

test.before(async () => {
    try {
        await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2000 });
        connected = true;
    } catch {
        connected = false;
    }
});

test.after(async () => {
    if (connected) {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
});

test.beforeEach(async (t) => {
    if (!connected) return t.skip('Mongo local no responde');
    await User.deleteMany({});
    await Payment.deleteMany({});
    const mk = (username, email, role = 'user') => User.create({ username, email, role });
    const [una, dos, cero, fallo, admin, otra, completo, mensual] = await Promise.all([
        mk('Karla Najera', 'karla@prueba.test'),
        mk('Beatriz Dos', 'beatriz@prueba.test'),
        mk('Carmen Cero', 'carmen@prueba.test'),
        mk('Diana Fallo', 'diana@prueba.test'),
        mk('Admin Uno', 'admin@prueba.test', 'admin'),
        mk('Elena Otra', 'ELENA@prueba.test'),
        mk('Fiona Completo', 'fiona@prueba.test'),
        mk('Gabi Mensual', 'gabi@prueba.test')
    ]);
    Object.assign(ids, { una, dos, cero, fallo, admin, otra, completo, mensual });
    await Payment.create([
        { email: 'karla@prueba.test', plan: 'lifetime', amountUSD: 100, paidAt: new Date('2026-11-29T15:00:00Z') },
        { email: 'beatriz@prueba.test', plan: 'lifetime', amountUSD: 100, paidAt: new Date('2026-10-05T15:00:00Z') },
        { email: 'beatriz@prueba.test', plan: 'lifetime', amountUSD: 100, paidAt: new Date('2026-11-05T15:00:00Z') },
        { email: 'carmen@prueba.test', plan: 'monthly', amountUSD: 0, paidAt: new Date('2026-11-10T15:00:00Z') },
        { email: 'diana@prueba.test', plan: 'lifetime', amountUSD: 100, status: 'failed', paidAt: new Date('2026-11-12T15:00:00Z') },
        { email: 'admin@prueba.test', plan: 'lifetime', amountUSD: 100, paidAt: new Date('2026-11-12T15:00:00Z') },
        { email: 'elena@prueba.test', plan: 'lifetime', amountUSD: 228.5, paidAt: new Date('2026-11-20T15:00:00Z') },
        { email: 'fiona@prueba.test', plan: 'lifetime', amountUSD: 457, paidAt: new Date('2026-11-01T15:00:00Z') },
        { email: 'gabi@prueba.test', plan: 'monthly', amountUSD: 50, paidAt: new Date('2026-11-02T15:00:00Z') }
    ]);
});

const emailsOf = (res) => res.items.map((i) => i.email).sort();
const fakeSender = (failFor = []) => {
    const calls = [];
    const send = async (msg) => {
        calls.push(msg);
        if (failFor.includes(msg.to)) throw new Error('rebotado');
    };
    return { calls, send };
};

test('de entrada lista solo a quienes pagaron una cuota, con su fecha límite', async () => {
    const res = await listCandidates({});
    assert.deepEqual(emailsOf(res), ['ELENA@prueba.test', 'karla@prueba.test']);
    const karla = res.items.find((i) => i.email === 'karla@prueba.test');
    assert.equal(karla.kind, 'cuota');
    assert.equal(karla.dueDate, '2026-12-29');
    assert.equal(karla.dueLabel, '29 de diciembre');
    assert.equal(karla.lastPayment.amountUSD, 100);
    assert.equal(karla.paymentsCount, 1);
    assert.equal(karla.reminder.count, 0);
    // la fecha límite más próxima va primero
    assert.deepEqual(res.items.map((i) => i.dueDate), ['2026-12-20', '2026-12-29']);
});

test('sin el filtro aparecen todas las que pagaron, marcadas por tipo', async () => {
    const res = await listCandidates({ onlyPending: false });
    assert.deepEqual(emailsOf(res), [
        'ELENA@prueba.test', 'beatriz@prueba.test', 'fiona@prueba.test', 'gabi@prueba.test', 'karla@prueba.test'
    ]);
    const kindOf = (email) => res.items.find((i) => i.email === email).kind;
    assert.equal(kindOf('beatriz@prueba.test'), 'varios');
    assert.equal(kindOf('fiona@prueba.test'), 'completo');
    assert.equal(kindOf('gabi@prueba.test'), 'suscripcion');
    assert.equal(kindOf('ELENA@prueba.test'), 'cuota');
    const beatriz = res.items.find((i) => i.email === 'beatriz@prueba.test');
    assert.equal(beatriz.dueDate, '2026-12-05');
    assert.equal(beatriz.paymentsCount, 2);
});

test('el buscador filtra por nombre y por correo', async () => {
    assert.deepEqual(emailsOf(await listCandidates({ q: 'najera' })), ['karla@prueba.test']);
    assert.deepEqual(emailsOf(await listCandidates({ q: 'elena@' })), ['ELENA@prueba.test']);
});

test('envía a las elegidas y deja anotado el recordatorio', async () => {
    const { calls, send } = fakeSender();
    const res = await sendReminders({ userIds: [ids.una._id, ids.otra._id], sendEmail: send, pauseMs: 0 });
    assert.equal(res.sent.length, 2);
    assert.deepEqual(calls.map((c) => c.to).sort(), ['ELENA@prueba.test', 'karla@prueba.test']);
    const karlaMail = calls.find((c) => c.to === 'karla@prueba.test');
    assert.ok(karlaMail.html.includes('29 de diciembre'));
    const karla = await User.findById(ids.una._id).lean();
    assert.ok(karla.installmentReminderSentAt instanceof Date);
    assert.equal(karla.installmentReminderCount, 1);

    // Un segundo envío enseguida (doble clic, reintento tras un corte) no sale.
    const quick = await sendReminders({ userIds: [ids.una._id], sendEmail: send, pauseMs: 0 });
    assert.equal(quick.sent.length, 0);
    assert.equal(quick.skipped.length, 1);
    assert.ok(quick.skipped[0].reason.includes('10 minutos'));
    assert.equal(calls.length, 2);

    // Pasados 10 minutos sí se puede reenviar.
    await User.updateOne({ _id: ids.una._id }, { $set: { installmentReminderSentAt: new Date(Date.now() - 11 * 60 * 1000) } });
    await sendReminders({ userIds: [ids.una._id], sendEmail: send, pauseMs: 0 });
    const again = await User.findById(ids.una._id).lean();
    assert.equal(again.installmentReminderCount, 2);
    assert.equal(calls.length, 3);
    const listed = (await listCandidates({ q: 'karla' })).items[0];
    assert.equal(listed.reminder.count, 2);
});

test('no manda a repetidas, inexistentes, admins ni alumnas sin pago válido', async () => {
    const { calls, send } = fakeSender();
    const res = await sendReminders({
        userIds: [
            ids.una._id, String(ids.una._id),
            new mongoose.Types.ObjectId(), 'no-es-un-id',
            ids.admin._id, ids.cero._id, ids.fallo._id
        ],
        sendEmail: send,
        pauseMs: 0
    });
    assert.deepEqual(calls.map((c) => c.to), ['karla@prueba.test']);
    assert.equal(res.sent.length, 1);
    assert.equal(res.skipped.length, 5);
    const cero = await User.findById(ids.cero._id).lean();
    assert.equal(cero.installmentReminderCount, 0);
});

test('si falla un correo, los demás salen y la fallida no queda marcada', async () => {
    const { send } = fakeSender(['karla@prueba.test']);
    const res = await sendReminders({ userIds: [ids.una._id, ids.otra._id], sendEmail: send, pauseMs: 0 });
    assert.deepEqual(res.sent.map((s) => s.email), ['ELENA@prueba.test']);
    assert.equal(res.failed.length, 1);
    assert.equal(res.failed[0].email, 'karla@prueba.test');
    assert.equal(res.failed[0].reason, 'rebotado');
    const karla = await User.findById(ids.una._id).lean();
    assert.equal(karla.installmentReminderSentAt, null);
});

test('más de 50 alumnas por envío se rechaza sin mandar nada', async () => {
    const { calls, send } = fakeSender();
    const many = Array.from({ length: MAX_PER_SEND + 1 }, () => new mongoose.Types.ObjectId());
    await assert.rejects(
        sendReminders({ userIds: many, sendEmail: send, pauseMs: 0 }),
        (err) => err.code === 'DEMASIADAS'
    );
    assert.equal(calls.length, 0);
    assert.equal(MAX_PER_SEND, 50);
});

test('la vista previa es el mismo correo que se envía', async () => {
    const preview = await previewFor(ids.una._id);
    const expected = buildInstallmentEmail({ name: 'Karla Najera', paidAt: '2026-11-29T15:00:00Z' });
    assert.equal(preview.subject, expected.subject);
    assert.equal(preview.html, expected.html);
    assert.equal(await previewFor(ids.cero._id), null);
    assert.equal(await previewFor('no-es-un-id'), null);
});
