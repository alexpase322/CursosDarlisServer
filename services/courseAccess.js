// Quién puede ver los cursos (y por lo tanto sus videos) y qué datos se le
// entregan. La regla está en canWatchCourses.
//
// Dónde se aplica HOY (requireCourseAccess, en routes/courseRoutes.js):
//   GET /courses, GET /courses/vault y GET /courses/:id.
// Dónde NO se aplica todavía (solo piden sesión con `protect`):
//   - routes/quiz.routes.js: GET /quizzes/course/:courseId y
//     POST /quizzes/:quizId/attempts (el examen).
//   - routes/tutor.routes.js: GET /tutor/available y POST /tutor/ask (la
//     tutora responde con la descripción y los recursos de la clase).
//   - routes/courseProgress.routes.js: GET /courses/progress/me (títulos y
//     portadas de todos los cursos), GET /courses/:courseId/progress y marcar
//     o desmarcar clases.
// Con la regla de hoy da igual (solo exige que la cuenta exista). Si algún día
// se endurece, hay que:
//   1. cambiar canWatchCourses aquí;
//   2. poner requireCourseAccess también en las rutas de alumna de la lista
//      de arriba;
//   3. mostrar el 403 en el cliente: hoy StudentDashboard enseña "No tienes
//      cursos disponibles" y CourseViewer manda a /dashboard sin explicar nada.
//
// Regla de HOY (revisada en noviembre 2026): la plataforma no condiciona los
// cursos a la suscripción. Ni el cliente (ProtectedRoute solo pide sesión) ni
// el servidor miran `subscription.status`, `lifetimeAccess` ni `status`; al
// vencer o cancelarse una suscripción solo cambia el estado guardado. Lo que
// sí corta el acceso es BORRAR la cuenta: el token puede seguir vigente hasta
// 30 días, pero la usuaria ya no existe. `protect` deja pasar esa petición con
// `req.user = null`, y esta regla la frena.
//
// Endurecer la regla (por ejemplo, exigir suscripción activa) es una decisión
// de la dueña: hay alumnas que pagaron por transferencia o con suscripción
// manual y podrían quedarse afuera si sus datos no están completos.

const isAdmin = (user) => !!user && user.role === 'admin';

const canWatchCourses = (user) => !!user;

// Middleware para las rutas de cursos que ve una alumna.
//   401: la cuenta ya no existe (token de una cuenta borrada).
//   403: la cuenta existe pero no tiene acceso. Con la regla de hoy no pasa
//        nunca; queda separado para que, si se endurece, el mensaje no diga
//        "vuelve a iniciar sesión" a quien solo tiene la suscripción vencida.
const requireCourseAccess = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.' });
    }
    if (!canWatchCourses(req.user)) {
        return res.status(403).json({ message: 'Tu acceso a los cursos no está activo.' });
    }
    next();
};

const sameId = (a, b) => String(a) === String(b);

// Una clase tal como la ve una alumna: sin la lista de quién la completó
// (eran los ids de todas las alumnas), con un booleano solo para ella.
function lessonForStudent(lesson, userId, { withContent }) {
    const { completedBy, ...rest } = lesson;
    const completed = (completedBy || []).some(id => sameId(id, userId));
    if (withContent) return { ...rest, completed };
    // En el listado de cursos no hace falta el video ni los recursos.
    return {
        _id: rest._id,
        title: rest.title,
        order: rest.order,
        completed
    };
}

// Curso para una alumna. `withContent` = true en la vista de un curso (lleva
// videoUrl, descripción y recursos de cada clase); false en el listado.
function courseForStudent(course, userId, { withContent = true } = {}) {
    const rest = typeof course?.toJSON === 'function' ? course.toJSON() : { ...course };
    // `students` eran los ids de todas las inscritas: a una alumna no le sirve.
    delete rest.students;
    return {
        ...rest,
        modules: (rest.modules || []).map(mod => ({
            ...mod,
            lessons: (mod.lessons || []).map(l => lessonForStudent(l, userId, { withContent }))
        }))
    };
}

module.exports = { isAdmin, canWatchCourses, requireCourseAccess, courseForStudent };
