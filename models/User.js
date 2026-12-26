const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    avatar: {
        type: String,
        default: 'https://res.cloudinary.com/demo/image/upload/v1578587614/sample.jpg'
    },
    bio: { type: String, default: '' },
    status: {
        type: String,
        enum: ["pending", "active"],
        default: "pending"
    },
    invitationToken: { type: String },
    invitationSentAt: { type: Date, default: null },
    resetPasswordToken: { type: String },

    // --- Engagement / racha ---
    lastActiveAt: { type: Date, default: null },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    streakLastIncrementDay: { type: String, default: null }, // 'YYYY-MM-DD' (UTC) para idempotencia
    achievements: [{
        code: { type: String },          // ej: 'first_login', 'streak_7', 'course_completed', 'first_referral'
        unlockedAt: { type: Date, default: Date.now },
        meta: { type: mongoose.Schema.Types.Mixed }
    }],
    topAchievementTier: { type: String, enum: ['bronze', 'silver', 'gold', 'diamond'], default: null },
    topAchievementCode: { type: String, default: null }, // código del logro de mayor tier (para badge text)
    earlyLoginCount: { type: Number, default: 0 },       // pings antes de las 7am
    lateLoginCount: { type: Number, default: 0 },        // pings después de las 11pm
    weekDaysSet: { type: [String], default: [] },        // 'YYYY-WW-N' para detectar full_week
    lastReminderSentAt: { type: Date, default: null },
    lastReminderType: { type: String, default: null },
    // Recordatorio de segunda cuota (lo manda la admin desde /admin/recordatorio-cuota).
    installmentReminderSentAt: { type: Date, default: null },
    installmentReminderCount: { type: Number, default: 0 },
    resetPasswordExpire: { type: Date },
    subscription: {
        id: String,
        status: String,
        plan: String,
        currentPeriodEnd: Date,
        customerId: String
    },
    // Acceso vitalicio (plan de pago único $457). Si es true, el acceso nunca vence
    // y los crons de vencimiento lo ignoran.
    lifetimeAccess: { type: Boolean, default: false },
    lifetimeGrantedAt: { type: Date, default: null },
    // Marca de que ya se avisó a las admins del alta de esta usuaria.
    // Evita mandar el aviso dos veces si llegan varios eventos de Stripe.
    adminNotifiedAt: { type: Date, default: null },

    // --- Programa de afiliadas ---
    partnerLevel: {
        type: Number,
        enum: [1, 2, 3, 4],
        default: 1
    },
    partnerLevelSetManually: {
        type: Boolean,
        default: false
    },
    referredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    // Código único para el link de afiliada: /r/<referralCode>
    referralCode: {
        type: String,
        unique: true,
        sparse: true,   // permite null en usuarias que aún no son afiliadas
        index: true,
        trim: true
    },
    // Contadores del link (para medir cuánto tráfico trae cada afiliada)
    referralClicks: { type: Number, default: 0 },
    referralSignups: { type: Number, default: 0 },
    referralStats: {
        totalReferred: { type: Number, default: 0 },
        activeReferred: { type: Number, default: 0 },
        totalEarnedUSD: { type: Number, default: 0 },
        pendingUSD: { type: Number, default: 0 },
        paidUSD: { type: Number, default: 0 }
    },
    // --- Rango de Arquitecta (por USD generado en comisiones) ---
    // Ver server/config/rankConfig.js. Solo sube: si una comisión se anula y el
    // total baja, el rango alcanzado no se retira.
    rankCode: { type: String, default: null },
    rankLevel: { type: Number, default: 0 },
    rankReachedAt: { type: Date, default: null },
    // Hasta qué nivel se le mostró ya la pantalla de celebración. Va aparte de
    // rankLevel para que, si asciende sin estar conectada, la vea igual al entrar.
    rankCelebratedLevel: { type: Number, default: 0 },
    rankHistory: [{
        code: { type: String },
        level: { type: Number },
        reachedAt: { type: Date, default: Date.now },
        totalUSD: { type: Number }
    }],

    partnerActivatedAt: { type: Date },
    // Entrenamiento comercial requerido para promover de N2 a N3 (sec. 5.2 del doc).
    trainingCompleted: { type: Boolean, default: false },
    trainingCompletedAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
