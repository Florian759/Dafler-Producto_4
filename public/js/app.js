import {
    cerrarSesion,
    comprobarSesion,
    getMe,
    getToken,
    getUsers,
    onUnauthorized
} from "./almacenaje.js";
import { initDashboard } from "./dashboard.js";
import { initExchanges } from "./exchanges.js";
import { initLogin, resetLoginForm, showLoginNotice } from "./login.js";
import { initUsers } from "./users.js";

const VIEWS = ["login", "dashboard", "exchanges", "users"];

const nav = document.getElementById("main-nav");
const navLinks = [...nav.querySelectorAll("a[data-view]")];
const usersNavLink = document.getElementById("nav-users-link");
const loginButton = document.getElementById("btn-nav-login");
const userBox = document.getElementById("user-box");
const userNameButton = document.getElementById("user-name");
const userNameText = document.getElementById("user-name-text");
const userRoleBadge = document.getElementById("user-role-badge");
const logoutButton = document.getElementById("btn-logout");
const realtimeBadge = document.getElementById("realtime-status");
const realtimeText = document.getElementById("realtime-status-text");

let currentUser = null;
let accounts = [];
let currentView = "login";
let socket = null;
let refreshTimer = null;
let loggingOut = false;

const dashboard = initDashboard({
    getUser: () => currentUser,
    onAccountsLoaded: (list) => {
        accounts = list;
    }
});

const exchanges = initExchanges({
    getUser: () => currentUser,
    getAccounts: () => accounts,
    onChanged: () => dashboard.refreshFromRealtime()
});

const users = initUsers({
    getUser: () => currentUser,
    onProfileUpdated: async (updated) => {
        currentUser = { ...currentUser, ...updated };
        renderHeader();
        if (currentUser.role === "admin") {
            await refreshAccounts();
        }
    },
    onAccountsChanged: async () => {
        await refreshAccounts();
        await dashboard.refreshFromRealtime();
    }
});

initLogin({
    onSuccess: async (user) => {
        currentUser = user;
        renderHeader();
        await refreshAccounts();
        connectSocket();
        await showView("dashboard");
    }
});

loginButton.addEventListener("click", () => showView("login"));
userNameButton.addEventListener("click", () => showView("users"));
logoutButton.addEventListener("click", logout);
document.getElementById("brand-link").addEventListener("click", (event) => {
    event.preventDefault();
    showView(currentUser ? "dashboard" : "login");
});

navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        event.preventDefault();
        showView(link.dataset.view);
    });
});

window.addEventListener("hashchange", () => {
    const requested = location.hash.replace("#", "");
    if (requested && requested !== currentView) {
        showView(requested);
    }
});

onUnauthorized(() => {
    disconnectSocket();
    currentUser = null;
    accounts = [];
    dashboard.reset();
    exchanges.reset();
    users.reset();
    renderHeader();
    showView("login");
    showLoginNotice("Tu sesión ha caducado. Vuelve a iniciar sesión.", false);
});

async function bootstrap() {
    renderHeader();
    try {
        const session = await comprobarSesion();
        currentUser = await getMe().catch(() => session.user);
        renderHeader();
        await refreshAccounts();
        connectSocket();
        const requested = location.hash.replace("#", "");
        await showView(VIEWS.includes(requested) && requested !== "login" ? requested : "dashboard");
    } catch {
        await showView("login");
    }
}

async function showView(name) {
    if (!currentUser && name !== "login") {
        name = "login";
    }
    if (currentUser && name === "login") {
        name = "dashboard";
    }

    currentView = name;
    VIEWS.forEach((view) => {
        document.getElementById(`view-${view}`).hidden = view !== name;
    });

    navLinks.forEach((link) => {
        link.classList.toggle("active", link.dataset.view === name);
    });

    if (currentUser) {
        history.replaceState(null, "", `#${name}`);
    } else if (location.hash) {
        history.replaceState(null, "", location.pathname);
    }

    if (name === "dashboard") await dashboard.show();
    if (name === "exchanges") await exchanges.show();
    if (name === "users") await users.show();
}

function renderHeader() {
    const loggedIn = Boolean(currentUser);
    nav.hidden = !loggedIn;
    loginButton.hidden = loggedIn;
    userBox.classList.toggle("d-none", !loggedIn);
    userBox.classList.toggle("d-flex", loggedIn);

    if (!loggedIn) {
        setRealtimeStatus("disconnected", "Sin sesión");
        return;
    }

    const isAdmin = currentUser.role === "admin";
    userNameText.textContent = currentUser.name;
    userRoleBadge.textContent = isAdmin ? "Admin" : "Usuario";
    userRoleBadge.className = `badge ${isAdmin ? "text-bg-warning" : "text-bg-light"}`;
    usersNavLink.textContent = isAdmin ? "Usuarios" : "Mi perfil";
}

async function refreshAccounts() {
    if (currentUser?.role !== "admin") {
        accounts = currentUser ? [currentUser] : [];
        return;
    }
    try {
        accounts = await getUsers();
    } catch {
        accounts = [];
    }
}

/* ========================= Socket.io · tiempo real ========================= */

function connectSocket() {
    disconnectSocket();
    const token = getToken();
    if (!token || typeof io !== "function") return;

    socket = io({
        auth: { token },
        transports: ["websocket", "polling"]
    });

    socket.on("connect", () => {
        setRealtimeStatus("connected", "En tiempo real");
        scheduleRefresh("Conectado. Datos actualizados.");
    });

    socket.on("disconnect", async (reason) => {
        if (reason === "io client disconnect") return;
        if (reason === "io server disconnect") {
            setRealtimeStatus("disconnected", "Verificando sesión…");
            try {
                const session = await comprobarSesion();
                currentUser = await getMe().catch(() => ({ ...currentUser, ...session.user }));
                renderHeader();
                await refreshAccounts();
                connectSocket();
                await showView(currentView);
            } catch {
                // comprobarSesion dispara onUnauthorized en 401 y vuelve al login.
            }
            return;
        }
        setRealtimeStatus("disconnected", "Reconectando…");
    });

    socket.on("connect_error", async (error) => {
        if (error?.message === "UNAUTHENTICATED") {
            disconnectSocket();
            currentUser = null;
            accounts = [];
            dashboard.reset();
            exchanges.reset();
            users.reset();
            renderHeader();
            showView("login");
            showLoginNotice("Tu sesión ya no es válida. Vuelve a iniciar sesión.", false);
            return;
        }
        setRealtimeStatus("disconnected", "Sin conexión");
    });

    socket.on("exchanges:changed", () => {
        scheduleRefresh("Se ha actualizado un intercambio.");
    });

    socket.on("selection:changed", () => {
        scheduleRefresh("Se ha actualizado la selección.");
    });
}

function disconnectSocket() {
    clearTimeout(refreshTimer);
    refreshTimer = null;
    if (socket) {
        socket.removeAllListeners();
        socket.close();
        socket = null;
    }
    setRealtimeStatus("disconnected", currentUser ? "Sin conexión" : "Sin sesión");
}

/**
 * Agrupa los avisos seguidos de Socket.io para no lanzar consultas duplicadas
 * cuando llegan varios eventos casi a la vez.
 */
function scheduleRefresh(message) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
        refreshTimer = null;
        if (!currentUser) return;

        try {
            const session = await comprobarSesion();
            if (session.user.role !== currentUser.role) {
                currentUser = session.user;
                renderHeader();
                disconnectSocket();
                connectSocket();
            }
        } catch {
            return;
        }

        await Promise.all([
            dashboard.refreshFromRealtime(dashboard.isActive() ? message : null),
            currentView === "exchanges" ? exchanges.refresh() : Promise.resolve(),
            currentView === "users" && currentUser.role === "admin" ? users.show() : Promise.resolve()
        ]);
    }, 250);
}

function setRealtimeStatus(state, text) {
    realtimeBadge.classList.remove("connected", "disconnected");
    if (state === "connected") realtimeBadge.classList.add("connected");
    if (state === "disconnected") realtimeBadge.classList.add("disconnected");
    realtimeText.textContent = text;
}

async function logout() {
    if (loggingOut) return;
    loggingOut = true;
    logoutButton.disabled = true;

    try {
        await cerrarSesion();
    } catch {
        // Aunque falle la petición, se limpia el estado local.
    } finally {
        disconnectSocket();
        currentUser = null;
        accounts = [];
        dashboard.reset();
        exchanges.reset();
        users.reset();
        resetLoginForm();
        renderHeader();
        loggingOut = false;
        logoutButton.disabled = false;
        showView("login");
        showLoginNotice("Has cerrado la sesión.", true);
    }
}

bootstrap();
