// Recordatorio de segunda cuota — rutas del panel de admin.
// Las reglas viven en services/installmentReminderService.js.
const { Resend } = require('resend');
const {
    listCandidates,
    previewFor,
    sendReminders,
    MAX_PER_SEND
} = require('../services/installmentReminderService');

const FROM = 'Arquitecta <soporte@arquitectadetupropioexito.com>';

// GET /admin/installment-reminders?q=&onlyPending=1|0&page=
// onlyPending (de entrada sí): solo quienes pagaron una cuota y deben la segunda.
const listInstallmentReminders = async (req, res) => {
    try {
        const { q, page, onlyPending } = req.query;
        const result = await listCandidates({
            q,
            page,
            onlyPending: onlyPending !== '0' && onlyPending !== 'false'
        });
        res.json(result);
    } catch (err) {
        console.error('listInstallmentReminders', err);
        res.status(500).json({ message: 'Error al cargar las alumnas' });
    }
};

// GET /admin/installment-reminders/:userId/preview
const previewInstallmentReminder = async (req, res) => {
    try {
        const preview = await previewFor(req.params.userId);
        if (!preview) return res.status(404).json({ message: 'Esta alumna no tiene pagos registrados.' });
        res.json(preview);
    } catch (err) {
        console.error('previewInstallmentReminder', err);
        res.status(500).json({ message: 'Error al preparar la vista previa' });
    }
};

// POST /admin/installment-reminders/send   body: { userIds: string[] }
const sendInstallmentReminders = async (req, res) => {
    const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
    if (!userIds.length) return res.status(400).json({ message: 'Elige al menos una alumna.' });
    if (!process.env.RESEND_API_KEY) {
        return res.status(503).json({ message: 'El correo no está configurado en el servidor (falta RESEND_API_KEY).' });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const sendEmail = async ({ to, subject, html, text }) => {
        const { error } = await resend.emails.send({ from: FROM, to, subject, html, text });
        if (error) throw new Error(error.message || 'Resend rechazó el correo');
    };

    try {
        const result = await sendReminders({ userIds, sendEmail });
        console.log(`[cuota] enviados=${result.sent.length} fallidos=${result.failed.length} omitidos=${result.skipped.length}`);
        res.json(result);
    } catch (err) {
        if (err.code === 'DEMASIADAS') {
            return res.status(400).json({ message: `Puedes enviar a ${MAX_PER_SEND} alumnas como máximo por vez.` });
        }
        console.error('sendInstallmentReminders', err);
        res.status(500).json({ message: 'Error al enviar los recordatorios' });
    }
};

module.exports = { listInstallmentReminders, previewInstallmentReminder, sendInstallmentReminders };
