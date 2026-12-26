// El seguro que impide que las pruebas borren una base real.
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertLocalTestUri } = require('./localTestDb');

test('acepta la base local de prueba', () => {
    assert.equal(
        assertLocalTestUri('mongodb://127.0.0.1:27017/arquitecta_test_cuota'),
        'mongodb://127.0.0.1:27017/arquitecta_test_cuota'
    );
    assert.ok(assertLocalTestUri('mongodb://localhost:27017/otra_test'));
});

test('rechaza una base en la nube aunque se llame test', () => {
    assert.throws(() => assertLocalTestUri('mongodb+srv://user:pw@cluster0.abcd.mongodb.net/test'));
    assert.throws(() => assertLocalTestUri('mongodb://db.ejemplo.com:27017/arquitecta_test_cuota'));
});

test('rechaza una base local con nombre real', () => {
    assert.throws(() => assertLocalTestUri('mongodb://127.0.0.1:27017/arquitecta'));
    assert.throws(() => assertLocalTestUri('mongodb://127.0.0.1:27017/test'));
    assert.throws(() => assertLocalTestUri('no es una dirección'));
});
