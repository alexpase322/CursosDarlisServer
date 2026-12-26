const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/authMiddleware');
const {
    listAffiliates,
    getAffiliateDetail,
    changeLevel,
    listCommissions,
    markCommissionPaid,
    bulkMarkCommissionsPaid,
    listApplications,
    approveApplication,
    rejectApplication,
    recalculateCommissions,
    generateReferralLinks
} = require('../controllers/admin.crm.controller');
const { syncPayments } = require('../controllers/stripe.sync.controller');
const { listSubscriptions, registerManualPayment, backfillSubscriptionsFromPayments } = require('../controllers/admin.subscriptions.controller');
const { getMonthlyRevenue } = require('../controllers/admin.revenue.controller');
const { getKpis } = require('../controllers/admin.kpis.controller');
const { recalculateAllAchievements, recalculateAllRanksEndpoint, getRanksOverview } = require('../controllers/engagement.controller');
const { listPayments, diagnose } = require('../controllers/admin.payments.controller');
const { reassignReferrer, getUserReferrerInfo } = require('../controllers/admin.referrer.controller');
const { getPromo, updatePromo } = require('../controllers/admin.promos.controller');
const { listInstallmentReminders, previewInstallmentReminder, sendInstallmentReminders } = require('../controllers/admin.installments.controller');

router.use(protect, admin);

router.get('/affiliates', listAffiliates);
router.post('/affiliates/generate-links', generateReferralLinks);
router.get('/affiliates/:id', getAffiliateDetail);
router.put('/affiliates/:id/level', changeLevel);

router.get('/commissions', listCommissions);
router.post('/commissions/recalculate', recalculateCommissions);
router.post('/commissions/bulk-mark-paid', bulkMarkCommissionsPaid);
router.post('/commissions/:id/mark-paid', markCommissionPaid);

router.get('/partner-applications', listApplications);
router.post('/partner-applications/:id/approve', approveApplication);
router.post('/partner-applications/:id/reject', rejectApplication);

router.post('/stripe/sync-payments', syncPayments);

router.get('/subscriptions', listSubscriptions);
router.post('/subscriptions/:userId/manual-payment', registerManualPayment);
router.post('/subscriptions/backfill-from-payments', backfillSubscriptionsFromPayments);

router.get('/revenue/monthly', getMonthlyRevenue);

router.get('/kpis', getKpis);
router.post('/achievements/recalculate-all', recalculateAllAchievements);
router.post('/ranks/recalculate-all', recalculateAllRanksEndpoint);
router.get('/ranks', getRanksOverview);

router.get('/payments', listPayments);
router.get('/payments/diagnose', diagnose);

router.get('/users/:userId/referrer', getUserReferrerInfo);
router.put('/users/:userId/referrer', reassignReferrer);

router.get('/promos/quarterly', getPromo);
router.put('/promos/quarterly', updatePromo);

// Recordatorio de segunda cuota
router.get('/installment-reminders', listInstallmentReminders);
router.get('/installment-reminders/:userId/preview', previewInstallmentReminder);
router.post('/installment-reminders/send', sendInstallmentReminders);

module.exports = router;
