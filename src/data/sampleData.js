/** Idiomas disponibles. */
export const langs = ["Español", "Catalán", "Inglés", "Alemán", "Italiano", "Francés", "Portugués", "Japonés", "Árabe", "Chino"];
/** Niveles. */
export const levels = ["A1", "A2", "B1", "B2", "C1", "C2", "Nativo"];
/** Modalidades del intercambio. */
export const types = ["Presencial", "En línia"];
/** "Oferta": el usuario enseña su idioma | "Petición": el usuario quiere aprenderlo. */
export const services = ["Oferta", "Petición"];
/** Roles de usuario. */
export const roles = ["admin", "user"];

/** Usuarios de ejemplo (contraseña 1234). */
export const users = [
    { name: "Dafler", email: "dafler@dafler.com", password: "1234", nativeLang: "Catalán", city: "Barcelona", role: "admin" },
    { name: "Florian", email: "florian@dafler.com", password: "1234", nativeLang: "Español", city: "Barcelona", role: "user" },
    { name: "Daniel", email: "daniel@dafler.com", password: "1234", nativeLang: "Español", city: "Girona", role: "user" },
    { name: "Erik", email: "erik@dafler.com", password: "1234", nativeLang: "Catalán", city: "Tarragona", role: "user" }
];

/** Intercambios de ejemplo (ofertas y peticiones). */
export const exchanges = [
    { service: "Oferta", lang: "Catalán", level: "Nativo", type: "Presencial", user: "Daniel", email: "daniel@dafler.com", title: "Ofrezco catalán solo por la mañana", description: "Quedaríamos en la biblioteca cerca de la universidad de Girona para hacer clases de 1h.", date: "2026-10-18" },
    { service: "Oferta", lang: "Español", level: "Nativo", type: "En línia", user: "Florian", email: "florian@dafler.com", title: "Ofrezco español 1h de 10h a 14h", description: "Las clases durarían una hora y serían a través de google meet.", date: "2026-10-19" },
    { service: "Oferta", lang: "Inglés", level: "B2", type: "Presencial", user: "Erik", email: "erik@dafler.com", title: "Ofrezco inglés de lunes a viernes todas las tardes.", description: "Quedaríamos en la biblioteca cerca de la universidad de Tarragona para hacer clases de 1h.", date: "2026-10-18" },
    { service: "Petición", lang: "Italiano", level: "B1", type: "En línia", user: "Erik", email: "erik@dafler.com", title: "Tengo un examen de italiano", description: "Necesito aprender italiano en un B2 para poder presentarme al examen, puedo todas las tardes de 16h a 20h.", date: "2026-10-18" }
];
