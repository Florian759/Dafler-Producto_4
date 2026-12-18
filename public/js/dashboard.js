import { getDashboardData, getUsers, saveSelection } from "./almacenaje.js";
import { langs } from "./data.js";
import { drawStatsChart, escapeHTML, formatDate, getServiceKey, populateSelect, showToast } from "./common.js";

const subtitle = document.getElementById("dashboard-subtitle");
const errorBox = document.getElementById("dashboard-error");
const offersContainer = document.getElementById("offers-cards");
const petitionsContainer = document.getElementById("petitions-cards");
const offersCount = document.getElementById("offers-count");
const petitionsCount = document.getElementById("petitions-count");
const selectionContainer = document.getElementById("selection-cards");
const selectionEmpty = document.getElementById("selection-empty");
const selectionTitle = document.getElementById("selection-title");
const clearSelectionBtn = document.getElementById("btn-clear-selection");
const accountBox = document.getElementById("selection-account-box");
const accountSelect = document.getElementById("selection-account");
const langFilter = document.getElementById("dashboard-filter-lang");
const zoneAvailable = document.getElementById("zone-available");
const zoneSelection = document.getElementById("zone-selection");
const canvas = document.getElementById("graphic-dashboard");

let currentUser = null;
let accounts = [];
let exchanges = [];
let selectionIds = [];
let selectionEmail = null;
let stats = [];
let draggedId = null;
let updating = false;
let pendingReload = false;
let notifyAccounts = null;

export function initDashboard({ getUser, onAccountsLoaded }) {
    notifyAccounts = onAccountsLoaded;
    populateSelect(langFilter, langs, { includeEmptyLabel: "Todos los idiomas" });

    langFilter.addEventListener("change", render);
    accountSelect.addEventListener("change", () => {
        selectionEmail = accountSelect.value;
        load();
    });
    clearSelectionBtn.addEventListener("click", () => persistSelection([]));

    setupDropZone(zoneAvailable, false);
    setupDropZone(zoneSelection, true);

    window.addEventListener("resize", () => {
        if (!document.getElementById("view-dashboard").hidden) {
            drawStatsChart(canvas, stats);
        }
    });

    return {
        async show() {
            currentUser = getUser();
            applyRole();
            await load();
        },
        hide() {},
        reset() {
            exchanges = [];
            selectionIds = [];
            selectionEmail = null;
            stats = [];
            accounts = [];
            draggedId = null;
            pendingReload = false;
            langFilter.value = "";
            errorBox.hidden = true;
            offersContainer.replaceChildren();
            petitionsContainer.replaceChildren();
            selectionContainer.replaceChildren();
            drawStatsChart(canvas, []);
        },
        async refreshFromRealtime(message) {
            if (document.getElementById("view-dashboard").hidden) return;
            await load(true);
            if (message) showToast(message);
        },
        isActive() {
            return !document.getElementById("view-dashboard").hidden;
        }
    };
}

function applyRole() {
    const isAdmin = currentUser?.role === "admin";
    accountBox.hidden = !isAdmin;
    selectionTitle.textContent = isAdmin ? "Selección" : "Mi selección";
    subtitle.textContent = isAdmin
        ? "Ves todos los intercambios y puedes gestionar la selección de cualquier cuenta."
        : "Encuentra con quién practicar el idioma que estás aprendiendo u ofrece el tuyo. Arrastra cualquier tarjeta para guardarla en tu selección.";
}

async function load(silent = false) {
    if (!currentUser) return;
    if (updating) {
        pendingReload = true;
        return;
    }
    updating = true;

    try {
        if (currentUser.role === "admin") {
            accounts = await getUsers();
            notifyAccounts?.(accounts);
            syncAccountSelect();
        } else {
            accounts = [currentUser];
            selectionEmail = currentUser.email;
        }

        const data = await getDashboardData(selectionEmail);
        exchanges = data.exchanges ?? [];
        selectionIds = (data.selection?.exchanges ?? []).map((item) => item.id);
        stats = data.stats ?? [];
        errorBox.hidden = true;
        render();
        drawStatsChart(canvas, stats);
    } catch (error) {
        if (!silent) {
            errorBox.textContent = error.message || "No se ha podido cargar el dashboard.";
            errorBox.hidden = false;
        }
    } finally {
        updating = false;
        if (pendingReload) {
            pendingReload = false;
            load(true);
        }
    }
}

function syncAccountSelect() {
    const previous = selectionEmail;
    populateSelect(
        accountSelect,
        accounts.map((account) => ({
            label: `${account.name} (${account.email})`,
            value: account.email
        }))
    );
    const fallback = accounts.some((account) => account.email === previous) ? previous : currentUser.email;
    selectionEmail = fallback;
    accountSelect.value = fallback;
}

function filteredExchanges() {
    const lang = langFilter.value;
    return lang ? exchanges.filter((item) => item.lang === lang) : exchanges;
}

function render() {
    const visible = filteredExchanges();
    const selectedSet = new Set(selectionIds);
    const available = visible.filter((item) => !selectedSet.has(item.id));
    const selected = selectionIds
        .map((id) => exchanges.find((item) => item.id === id))
        .filter(Boolean);

    const offers = available.filter((item) => getServiceKey(item.service) === "oferta");
    const petitions = available.filter((item) => getServiceKey(item.service) === "peticion");

    offersContainer.replaceChildren(...offers.map((item) => createCard(item, false)));
    petitionsContainer.replaceChildren(...petitions.map((item) => createCard(item, false)));
    selectionContainer.replaceChildren(...selected.map((item, index) => createCard(item, true, index)));

    offersCount.textContent = String(offers.length);
    petitionsCount.textContent = String(petitions.length);
    selectionEmpty.hidden = selected.length > 0;
    clearSelectionBtn.hidden = selected.length === 0;
}

function createCard(item, selected, index = 0) {
    const card = document.createElement("div");
    card.className = selected ? "col-12" : "col-12 col-md-6 col-xl-4";
    card.dataset.exchangeId = item.id;

    const serviceKey = getServiceKey(item.service);
    const actionLabel = selected ? "Quitar" : "Añadir a selección";
    const isOwn = currentUser && item.email === currentUser.email;

    card.innerHTML = `
        <div class="exchange-card ${serviceKey === "oferta" ? "offer" : "petition"}" draggable="true">
            <div class="card-header">
                <h3>${escapeHTML(item.title)}</h3>
                <div class="card-date">${escapeHTML(formatDate(item.date))}</div>
            </div>
            <div class="card-description">
                <p>${escapeHTML(item.description)}</p>
            </div>
            <div class="card-meta">
                <span class="card-pill">${escapeHTML(item.lang)}</span>
                <span class="card-pill">${escapeHTML(item.level)}</span>
                <span class="card-pill">${escapeHTML(item.type)}</span>
            </div>
            <div class="card-footer-row">
                <span>Publicado por: ${escapeHTML(item.user ?? item.email)}${isOwn ? " (tuyo)" : ""}</span>
                <button type="button" class="card-action-btn" data-action="toggle">${actionLabel}</button>
            </div>
        </div>
    `;

    const draggable = card.querySelector(".exchange-card");

    draggable.addEventListener("dragstart", (event) => {
        draggedId = item.id;
        event.dataTransfer.setData("text/plain", String(item.id));
        event.dataTransfer.effectAllowed = "move";
        draggable.classList.add("dragging");
    });

    draggable.addEventListener("dragend", () => {
        draggedId = null;
        draggable.classList.remove("dragging");
        draggable.classList.remove("drop-card-over");
    });

    card.querySelector('[data-action="toggle"]').addEventListener("click", (event) => {
        event.stopPropagation();
        toggleSelection(item);
    });

    if (selected) {
        draggable.addEventListener("dragover", (event) => {
            if (!draggedId || draggedId === item.id || !selectionIds.includes(draggedId)) return;
            event.preventDefault();
            event.stopPropagation();
            draggable.classList.add("drop-card-over");
        });
        draggable.addEventListener("dragleave", () => draggable.classList.remove("drop-card-over"));
        draggable.addEventListener("drop", (event) => {
            if (!draggedId || draggedId === item.id || !selectionIds.includes(draggedId)) return;
            event.preventDefault();
            event.stopPropagation();
            draggable.classList.remove("drop-card-over");
            reorderSelection(draggedId, index);
        });
    }

    return card;
}

function selectionOwnerEmail() {
    return currentUser?.role === "admin" ? selectionEmail : currentUser?.email;
}

function toggleSelection(item) {
    if (selectionIds.includes(item.id)) {
        persistSelection(selectionIds.filter((id) => id !== item.id));
        return;
    }
    persistSelection([...selectionIds, item.id]);
}

async function persistSelection(ids) {
    if (updating) return;
    updating = true;
    errorBox.hidden = true;

    try {
        const result = await saveSelection(ids, selectionOwnerEmail());
        selectionIds = (result?.exchanges ?? []).map((item) => item.id);
        render();
    } catch (error) {
        errorBox.textContent = error.message || "No se ha podido guardar la selección.";
        errorBox.hidden = false;
    } finally {
        updating = false;
    }
}

function reorderSelection(sourceId, targetIndex) {
    const currentIndex = selectionIds.indexOf(sourceId);
    if (currentIndex === -1 || currentIndex === targetIndex) return;

    const next = [...selectionIds];
    next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, sourceId);
    persistSelection(next);
}

function setupDropZone(zone, toSelection) {
    zone.addEventListener("dragover", (event) => {
        if (!draggedId || updating) return;
        const alreadySelected = selectionIds.includes(draggedId);
        if (alreadySelected === toSelection) return;
        event.preventDefault();
        zone.classList.add("drop-active");
    });

    zone.addEventListener("dragleave", (event) => {
        if (!zone.contains(event.relatedTarget)) {
            zone.classList.remove("drop-active");
        }
    });

    zone.addEventListener("drop", (event) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        zone.classList.remove("drop-active");

        const id = draggedId;
        draggedId = null;
        if (!id) return;

        const item = exchanges.find((exchange) => exchange.id === id);
        if (!item) return;

        if (toSelection) {
            if (!selectionIds.includes(id)) toggleSelection(item);
        } else if (selectionIds.includes(id)) {
            persistSelection(selectionIds.filter((itemId) => itemId !== id));
        }
    });
}
