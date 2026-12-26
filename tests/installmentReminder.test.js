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

// En el HTML las fechas van en negrita: se compara el texto visible.
const visibleBodies = (mail) => [mail.html.replace(/<[^>]+>/g, ''), mail.text];
const assertSays = (mail, phrase) => {
    for (const body of visibleBodies(mail)) assert.ok(body.includes(phrase), `falta «${phrase}» en:\n${body}`);
};

// Los 3 días se cuentan desde la fecha de pago de cada alumna, no desde el envío.
test('antes de la fecha de pago, el plazo es la fecha + 3 días', () => {
    const mail = buildInstallmentEmail({ name: 'Karla', paidAt: '2026-11-10T15:00:00Z', today: '2026-12-10T20:00:00Z' });
    assert.equal(mail.isOverdue, false);
    assertSays(mail, 'Tu último pago fue el 10 de noviembre y tu fecha de pago es el 10 de diciembre.');
    assertSays(mail, 'A partir de esa fecha tienes 3 días para realizar el pago, hasta el 13 de diciembre; si no, la plataforma eliminará tu usuario.');
});

test('dentro de los 3 días, el plazo sigue siendo la fecha + 3 días', () => {
    // 03:00 UTC del 7 = 22:00 del 6 en Florida: todavía es el último día.
    const mail = buildInstallmentEmail({ name: 'Lucía', paidAt: '2026-11-03T15:00:00Z', today: '2026-12-07T03:00:00Z' });
    assert.equal(mail.isOverdue, true);
    assertSays(mail, 'Tu último pago fue el 3 de noviembre y tu fecha de pago era el 3 de diciembre.');
    assertSays(mail, 'A partir de esa fecha tienes 3 días para realizar el pago, hasta el 6 de diciembre; si no, la plataforma eliminará tu usuario.');
});

test('pasados los 3 días, dice que el plazo era hasta la fecha + 3 y que ya venció', () => {
    const mail = buildInstallmentEmail({ name: 'Lucía', paidAt: '2026-11-03T15:00:00Z', today: '2026-12-26T15:00:00Z' });
    assertSays(mail, 'Tu último pago fue el 3 de noviembre y tu fecha de pago era el 3 de diciembre.');
    assertSays(mail, 'A partir de esa fecha tenías 3 días para realizar el pago, hasta el 6 de diciembre.');
    assertSays(mail, 'Ese plazo ya venció: si no realizas el pago, la plataforma eliminará tu usuario.');
    for (const body of visibleBodies(mail)) assert.ok(!body.includes('29 de diciembre'), 'no cuenta desde el día del envío');
});

test('enviados el mismo día, cada alumna tiene su propio plazo', () => {
    const today = '2026-12-26T15:00:00Z';
    assertSays(buildInstallmentEmail({ name: 'A', paidAt: '2026-11-15T15:00:00Z', today }), 'hasta el 18 de diciembre');
    assertSays(buildInstallmentEmail({ name: 'B', paidAt: '2026-11-25T15:00:00Z', today }), 'hasta el 28 de diciembre');
    // Pasa bien de mes y de año.
    assertSays(buildInstallmentEmail({ name: 'C', paidAt: '2026-11-29T15:00:00Z', today }), 'hasta el 1 de enero');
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
