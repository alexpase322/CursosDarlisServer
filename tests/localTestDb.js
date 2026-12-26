// Seguro para las pruebas: solo se aceptan bases de datos de esta computadora
// cuyo nombre termine en _test o empiece con arquitecta_test. Las pruebas
// borran colecciones enteras; nunca deben tocar una base real.
function assertLocalTestUri(uri) {
    let url;
    try {
        url = new URL(uri);
    } catch {
        throw new Error('MONGO_URI_TEST no es una dirección válida');
    }
    const dbName = url.pathname.replace(/^\//, '');
    const isLocal = url.protocol === 'mongodb:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    const isTestName = /(^arquitecta_test|_test$)/.test(dbName);
    if (!isLocal || !isTestName) {
        throw new Error('MONGO_URI_TEST debe ser una base local de prueba (localhost y nombre *_test)');
    }
    return uri;
}

module.exports = { assertLocalTestUri };
