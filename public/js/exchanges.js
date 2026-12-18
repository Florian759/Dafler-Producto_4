import {
    createExchange,
    getStats,
    obtainExchanges,
    removeExchange,
    updateExchange
} from "./almacenaje.js";
import { langs, levels, services, types } from "./data.js";
import {
    clearMessage,
    drawStatsChart,
    escapeHTML,
    formatDate,
    populateSelect,
    showMessage,
    todayInputDate,
    toInputDate
} from "./common.js";

const form = document.getElementById("form-add-exchange");
const formTitle = document.getElementById("exchange-form-title");
const serviceSelect = document.getElementById("service");
const titleInput = document.getElementById("title");
const languageSelect = document.getElementById("language");
const levelSelect = document.getElementById("level");
const modalitySelect = document.getElementById("modality");
const ownerGroup = document.getElementById("exchange-owner-group");
const ownerSelect = document.getElementById("exchange-owner");
const descriptionInput = document.getElementById("description");
const dateInput = document.getElementById("date");
const submitBtn = document.getElementById("btn-exchange-submit");
const cancelBtn = document.getElementById("btn-cancel-exchange-edit");
const message = document.getElementById("exchange-msg");
const table = document.getElementById("exchange-table");
const listTitle = document.getElementById("exchanges-list-title");
const count = document.getElementById("count");
const canvas = document.getElementById("graphic-exchanges");

const filterService = document.getElementById("filter-service");
const filterLang = document.getElementById("filter-lang");
const filterLevel = document.getElementById("filter-level");
const filterType = document.getElementById("filter-type");
const filterOwnerGroup = document.getElementById("filter-owner-group");
const filterEmail = document.getElementById("filter-email");
const resetFiltersBtn = document.getElementById("btn-reset-filters");

let currentUser = null;
let accounts = [];
let exchanges = [];
let editingId = null;
let loading = false;
let notifyChanged = null;

export function initExchanges({ getUser, getAccounts, onChanged }) {
    notifyChanged = onChanged;
    populateSelect(serviceSelect, services);
    populateSelect(languageSelect, langs);
    populateSelect(levelSelect, levels);
    populateSelect(modalitySelect, types);
    populateSelect(filterService, services, { includeEmptyLabel: "Todos" });
    populateSelect(filterLang, langs, { includeEmptyLabel: "Todos" });
    populateSelect(filterLevel, levels, { includeEmptyLabel: "Todos" });
    populateSelect(filterType, types, { includeEmptyLabel: "Todas" });
    dateInput.value = todayInputDate();

    form.addEventListener("submit", (event) => addOrUpdateExchange(event, onChanged));
    cancelBtn.addEventListener("click", () => {
        resetForm();
        clearMessage(message);
    });

    [filterService, filterLang, filterLevel, filterType, filterEmail].forEach((select) => {
        select.addEventListener("change", () => refresh());
    });
    resetFiltersBtn.addEventListener("click", () => {
        [filterService, filterLang, filterLevel, filterType, filterEmail].forEach((select) => {
            select.value = "";
        });
        refresh();
    });

    window.addEventListener("resize", () => {
        if (!document.getElementById("view-exchanges").hidden) {
            refreshChart();
        }
    });

    return {
        async show() {
            currentUser = getUser();
            accounts = getAccounts();
            applyRole();
            if (!editingId && !dateInput.value) {
                dateInput.value = todayInputDate();
            }
            await refresh();
        },
        async refresh() {
            currentUser = getUser();
            accounts = getAccounts();
            await refresh();
        },
        hide() {},
        reset() {
            resetForm();
            clearMessage(message);
            table.replaceChildren();
            count.textContent = "0";
            exchanges = [];
        }
    };
}

function applyRole() {
    const isAdmin = currentUser?.role === "admin";
    ownerGroup.hidden = !isAdmin;
    filterOwnerGroup.hidden = !isAdmin;
    if (listTitle) {
        listTitle.textContent = isAdmin ? "Intercambios publicados" : "Mis intercambios publicados";
    }

    if (isAdmin) {
        populateSelect(
            ownerSelect,
            accounts.map((account) => ({
                label: `${account.name} (${account.email})`,
                value: account.email
            }))
        );
        ownerSelect.value = currentUser.email;
        populateSelect(
            filterEmail,
            accounts.map((account) => ({
                label: `${account.name} (${account.email})`,
                value: account.email
            })),
            { includeEmptyLabel: "Todas" }
        );
    }
}

async function refresh() {
    if (loading) return;
    loading = true;
    try {
        exchanges = await obtainExchanges(currentFilter());
        clearMessage(message);
        drawTable();
        await refreshChart();
    } catch (error) {
        exchanges = [];
        drawTable();
        showMessage(message, error.message, false);
    } finally {
        loading = false;
    }
}

function currentFilter() {
    const isAdmin = currentUser?.role === "admin";
    return {
        service: filterService.value,
        lang: filterLang.value,
        level: filterLevel.value,
        type: filterType.value,
        email: isAdmin ? filterEmail.value : currentUser?.email
    };
}

function drawTable() {
    const rows = exchanges.map((item) => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${escapeHTML(item.service)}</td>
            <td>${escapeHTML(item.title)}</td>
            <td>${escapeHTML(item.lang)}</td>
            <td>${escapeHTML(item.level)}</td>
            <td>${escapeHTML(item.type)}</td>
            <td>${escapeHTML(item.user)}</td>
            <td class="description-cell">${escapeHTML(item.description)}</td>
            <td class="text-nowrap">${escapeHTML(formatDate(item.date))}</td>
            <td class="text-nowrap">
                <button type="button" class="btn btn-outline-primary btn-sm" data-action="edit">Editar</button>
                <button type="button" class="btn btn-danger btn-sm ms-1" data-action="delete">Eliminar</button>
            </td>
        `;
        row.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(item));
        row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteExchange(item));
        return row;
    });

    table.replaceChildren(...rows);
    count.textContent = String(exchanges.length);
}

async function refreshChart() {
    try {
        const isAdmin = currentUser?.role === "admin";
        const email = isAdmin ? filterEmail.value || undefined : currentUser?.email;
        const stats = await getStats(email);
        drawStatsChart(canvas, stats);
    } catch {
        drawStatsChart(canvas, []);
    }
}

function startEdit(item) {
    editingId = item.id;
    formTitle.textContent = `Editar intercambio: ${item.title}`;
    serviceSelect.value = item.service;
    titleInput.value = item.title ?? "";
    languageSelect.value = item.lang;
    levelSelect.value = item.level;
    modalitySelect.value = item.type;
    descriptionInput.value = item.description ?? "";
    dateInput.value = toInputDate(item.date);
    ownerGroup.hidden = true;
    submitBtn.textContent = "Guardar cambios";
    cancelBtn.hidden = false;
    form.classList.remove("was-validated");
    clearMessage(message);
    form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetForm() {
    editingId = null;
    form.reset();
    form.classList.remove("was-validated");
    formTitle.textContent = "Nuevo intercambio";
    submitBtn.textContent = "Añadir";
    cancelBtn.hidden = true;
    dateInput.value = todayInputDate();
    applyRole();
}

async function addOrUpdateExchange(event, onChanged) {
    event.preventDefault();
    form.classList.add("was-validated");

    if (!form.checkValidity()) {
        showMessage(message, "Revisa los campos marcados en rojo.", false);
        return;
    }

    const input = {
        service: serviceSelect.value,
        lang: languageSelect.value,
        level: levelSelect.value,
        type: modalitySelect.value,
        title: titleInput.value.trim(),
        description: descriptionInput.value.trim(),
        date: dateInput.value
    };

    try {
        if (editingId) {
            await updateExchange(editingId, input);
            showMessage(message, "Intercambio actualizado.", true);
        } else {
            if (currentUser?.role === "admin" && ownerSelect.value) {
                input.email = ownerSelect.value;
            }
            await createExchange(input);
            showMessage(message, "Intercambio publicado.", true);
        }
        resetForm();
        await refresh();
        await onChanged?.();
    } catch (error) {
        showMessage(message, error.message, false);
    }
}

async function deleteExchange(item) {
    if (!confirm(`¿Seguro que deseas eliminar el intercambio "${item.title}"?`)) return;

    try {
        await removeExchange(item.id);
        if (editingId === item.id) resetForm();
        showMessage(message, "Intercambio eliminado.", true);
        await refresh();
        await notifyChanged?.();
    } catch (error) {
        showMessage(message, error.message, false);
    }
}
