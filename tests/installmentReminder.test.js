// Reglas puras del recordatorio de segunda cuota: fecha límite y texto del correo.
// Correr con: npm test
const test = require('node:test');
const assert = require('node:assert/strict');

const {
    localDateParts,
    dueDateFrom,
    formatDayMonthEs,
    buildInstallmentEmail,
    WHATSAPP_LABEL
} = require('../services/installmentReminderService');

test('la fecha límite es el mismo día del mes siguiente', () => {
    const due = dueDateFrom('2026-11-29T15:00:00Z');
    assert.deepEqual(due, { y: 2026, m: 12, d: 29 });
    assert.equal(formatDayMonthEs(due), '29 de diciembre');
});

test('si el mes siguiente no tiene ese día, usa el último día del mes', () => {
    assert.deepEqual(dueDateFrom('2026-01-31T15:00:00Z'), { y: 2026, m: 2, d: 28 });
    assert.deepEqual(dueDateFrom('2028-01-31T15:00:00Z'), { y: 2028, m: 2, d: 29 });
    assert.deepEqual(dueDateFrom('2026-03-31T15:00:00Z'), { y: 2026, m: 4, d: 30 });
});

test('diciembre pasa a enero del año siguiente', () => {
    assert.deepEqual(dueDateFrom('2026-12-15T15:00:00Z'), { y: 2027, m: 1, d: 15 });
});

test('un pago de noche en Florida cuenta en el día de Florida', () => {
    // 03:00 UTC del 30 = 22:00 del 29 en Florida.
    assert.deepEqual(localDateParts('2026-11-30T03:00:00Z'), { y: 2026, m: 11, d: 29 });
    assert.deepEqual(dueDateFrom('2026-11-30T03:00:00Z'), { y: 2026, m: 12, d: 29 });
});

test('el correo dice la segunda cuota, las dos fechas y cómo pagar', () => {
    const mail = buildInstallmentEmail({ name: 'Karla', paidAt: '2026-11-29T15:00:00Z', today: '2026-12-01T15:00:00Z' });
    assert.equal(mail.subject, 'Recordatorio: tu segunda cuota de Arquitecta de tu Propio Éxito');
    assert.equal(mail.lastPaidLabel, '29 de noviembre');
    assert.equal(mail.dueLabel, '29 de diciembre');
    for (const body of [mail.html, mail.text]) {
        assert.ok(body.includes('Karla'));
        assert.ok(body.includes('segunda cuota'));
        assert.ok(body.includes('29 de noviembre'));
        assert.ok(body.includes('29 de diciembre'));
        assert.ok(!/beacons/i.test(body), 'el correo ya no menciona Beacons');
        assert.ok(body.includes('+1 (689) 215-2124'));
    }
    assert.equal(WHATSAPP_LABEL, '+1 (689) 215-2124');
    // WhatsApp es la única forma de pago: un solo enlace en todo el correo.
    assert.deepEqual(mail.html.match(/href="https:\/\/[^/?"]+/g), ['href="https://wa.me']);
    assert.ok(mail.html.includes('https://wa.me/16892152124'));
    assert.ok(mail.text.includes('https://wa.me/16892152124'));
});

test('a tiempo, el correo dice «tienes hasta»', () => {
    const mail = buildInstallmentEmail({ name: 'Karla', paidAt: '2026-11-29T15:00:00Z', today: '2026-12-29T20:00:00Z' });
    assert.equal(mail.isOverdue, false);
    assert.ok(mail.text.includes('tienes hasta el 29 de diciembre'));
    assert.ok(!mail.text.includes('eliminará'), 'a tiempo no se avisa de eliminar la cuenta');
});

// En el HTML las fechas van en negrita: se compara el texto visible.
const visibleBodies = (mail) => [mail.html.replace(/<[^>]+>/g, ''), mail.text];

test('vencida, el correo da 3 días y avisa que se eliminará el usuario', () => {
    const mail = buildInstallmentEmail({ name: 'Lucía', paidAt: '2026-11-15T15:00:00Z', today: '2026-12-24T15:00:00Z' });
    assert.equal(mail.isOverdue, true);
    for (const body of visibleBodies(mail)) {
        assert.ok(body.includes('Tu último pago fue el 15 de noviembre y la fecha para pagarla era el 15 de diciembre.'));
        assert.ok(body.includes('Tienes 3 días, hasta el 27 de diciembre, para realizar el pago; si no, la plataforma eliminará tu usuario.'));
    }
});

test('los 3 días se cuentan en hora de Florida y pasan bien de mes y de año', () => {
    // 03:00 UTC del 31 = 22:00 del 30 en Florida; 3 días después es el 2 de enero.
    const mail = buildInstallmentEmail({ name: 'Lucía', paidAt: '2026-11-15T15:00:00Z', today: '2026-12-31T03:00:00Z' });
    for (const body of visibleBodies(mail)) assert.ok(body.includes('hasta el 2 de enero,'));
});

test('el nombre se escapa en el HTML del correo', () => {
    const mail = buildInstallmentEmail({ name: '<b>Ana & co</b>', paidAt: '2026-11-29T15:00:00Z' });
    assert.ok(mail.html.includes('&lt;b&gt;Ana &amp; co&lt;/b&gt;'));
    assert.ok(!mail.html.includes('<b>Ana'));
});

test('sin nombre, el saludo dice Arquitecta', () => {
    const mail = buildInstallmentEmail({ name: '', paidAt: '2026-11-29T15:00:00Z' });
    assert.ok(mail.html.includes('Hola, Arquitecta'));
    assert.ok(mail.text.includes('Hola, Arquitecta'));
});
