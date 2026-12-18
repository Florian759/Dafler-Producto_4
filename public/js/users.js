import { createUser, getMe, getUsers, removeUser, updateUser } from "./almacenaje.js";
import { langs, roles } from "./data.js";
import { clearMessage, escapeHTML, populateSelect, showMessage } from "./common.js";

const profileForm = document.getElementById("form-profile");
const profileName = document.getElementById("profile-name");
const profileEmail = document.getElementById("profile-email");
const profileNativeLang = document.getElementById("profile-native-lang");
const profileCity = document.getElementById("profile-city");
const profilePassword = document.getElementById("profile-password");
const profileRoleBadge = document.getElementById("profile-role-badge");
const profileMessage = document.getElementById("profile-msg");

const adminSection = document.getElementById("admin-users-section");
const viewTitle = document.getElementById("users-view-title");
const adminForm = document.getElementById("form-admin-user");
const adminFormTitle = document.getElementById("admin-user-form-title");
const adminName = document.getElementById("user-name-input");
const adminEmail = document.getElementById("user-email-input");
const adminPassword = document.getElementById("user-password-input");
const adminPasswordLabel = document.getElementById("user-password-label");
const adminNativeLang = document.getElementById("user-native-lang-input");
const adminCity = document.getElementById("user-city-input");
const adminRole = document.getElementById("user-role-input");
const adminSubmit = document.getElementById("btn-admin-user-submit");
const adminCancel = document.getElementById("btn-cancel-user-edit");
const adminMessage = document.getElementById("admin-user-msg");
const usersTable = document.getElementById("users-table");
const usersCount = document.getElementById("users-count");

let currentUser = null;
let editingId = null;
let users = [];
let notifyAccountsChanged = null;

export function initUsers({ getUser, onProfileUpdated, onAccountsChanged }) {
    notifyAccountsChanged = onAccountsChanged;
    populateSelect(profileNativeLang, langs);
    populateSelect(adminNativeLang, langs);

    profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        profileForm.classList.add("was-validated");

        if (!profileForm.checkValidity()) {
            showMessage(profileMessage, "Revisa los campos marcados en rojo.", false);
            return;
        }

        const input = {
            name: profileName.value.trim(),
            nativeLang: profileNativeLang.value,
            city: profileCity.value.trim()
        };
        if (profilePassword.value) {
            input.password = profilePassword.value;
        }

        try {
            const updated = await updateUser(currentUser.id, input);
            clearMessage(profileMessage);
            profilePassword.value = "";
            profileForm.classList.remove("was-validated");
            showMessage(profileMessage, "Tu perfil se ha guardado correctamente.", true);
            await onProfileUpdated(updated);
        } catch (error) {
            showMessage(profileMessage, error.message, false);
        }
    });

    adminForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        adminForm.classList.add("was-validated");

        if (!adminForm.checkValidity()) {
            showMessage(adminMessage, "Revisa los campos marcados en rojo.", false);
            return;
        }

        try {
            if (editingId) {
                const input = {
                    name: adminName.value.trim(),
                    nativeLang: adminNativeLang.value,
                    city: adminCity.value.trim()
                };
                if (adminPassword.value) {
                    input.password = adminPassword.value;
                }
                if (editingId !== currentUser.id) {
                    input.role = adminRole.value;
                }
                await updateUser(editingId, input);
                showMessage(adminMessage, `Usuario ${input.name} actualizado.`, true);
            } else {
                const created = await createUser({
                    name: adminName.value.trim(),
                    email: adminEmail.value.trim(),
                    password: adminPassword.value,
                    nativeLang: adminNativeLang.value,
                    city: adminCity.value.trim(),
                    role: adminRole.value
                });
                showMessage(adminMessage, `Usuario ${created.name} creado.`, true);
            }

            resetAdminForm();
            await refreshUsers();
            await onAccountsChanged();
        } catch (error) {
            showMessage(adminMessage, error.message, false);
        }
    });

    adminCancel.addEventListener("click", () => {
        resetAdminForm();
        clearMessage(adminMessage);
    });

    return {
        async show() {
            currentUser = getUser();
            if (currentUser) {
                try {
                    currentUser = await getMe();
                } catch {
                    // Si falla, mantiene los datos actuales en memoria.
                }
            }
            renderProfile();
            if (currentUser?.role === "admin") {
                adminSection.hidden = false;
                viewTitle.textContent = "Usuarios";
                await refreshUsers();
            } else {
                adminSection.hidden = true;
                viewTitle.textContent = "Mi perfil";
                users = [];
            }
        },
        hide() {
            adminSection.hidden = true;
        },
        reset() {
            resetAdminForm();
            clearMessage(profileMessage);
            clearMessage(adminMessage);
            usersTable.replaceChildren();
            usersCount.textContent = "0";
        }
    };
}

function renderProfile() {
    if (!currentUser) return;
    profileName.value = currentUser.name ?? "";
    profileEmail.value = currentUser.email ?? "";
    profileNativeLang.value = currentUser.nativeLang ?? langs[0];
    profileCity.value = currentUser.city ?? "";
    profilePassword.value = "";
    profileForm.classList.remove("was-validated");

    const isAdmin = currentUser.role === "admin";
    profileRoleBadge.textContent = isAdmin ? "Administrador" : "Usuario";
    profileRoleBadge.className = `badge ${isAdmin ? "text-bg-primary" : "text-bg-secondary"}`;
}

async function refreshUsers() {
    try {
        users = await getUsers();
        clearMessage(adminMessage);
    } catch (error) {
        users = [];
        showMessage(adminMessage, error.message, false);
    }
    drawTable();
}

function drawTable() {
    const rows = users.map((item) => {
        const row = document.createElement("tr");
        const isSelf = item.id === currentUser.id;
        const roleLabel = item.role === "admin" ? "Administrador" : "Usuario";

        row.innerHTML = `
            <td>${escapeHTML(item.name)}</td>
            <td>${escapeHTML(item.email)}</td>
            <td>
                <span class="badge ${item.role === "admin" ? "text-bg-primary" : "text-bg-secondary"}">
                    ${escapeHTML(roleLabel)}
                </span>
            </td>
            <td>${escapeHTML(item.nativeLang)}</td>
            <td>${escapeHTML(item.city ?? "—")}</td>
            <td class="text-nowrap">
                <button type="button" class="btn btn-outline-primary btn-sm" data-action="edit">Editar</button>
                ${isSelf ? "" : `<button type="button" class="btn btn-danger btn-sm ms-1" data-action="delete">Eliminar</button>`}
            </td>
        `;

        row.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(item));
        row.querySelector('[data-action="delete"]')?.addEventListener("click", () => deleteUser(item));
        return row;
    });

    usersTable.replaceChildren(...rows);
    usersCount.textContent = String(users.length);
}

function startEdit(user) {
    editingId = user.id;
    adminFormTitle.textContent = `Editar usuario: ${user.name}`;
    adminName.value = user.name ?? "";
    adminEmail.value = user.email ?? "";
    adminEmail.disabled = true;
    adminPassword.value = "";
    adminPassword.required = false;
    adminPasswordLabel.textContent = "Nueva contraseña (opcional)";
    adminNativeLang.value = user.nativeLang ?? langs[0];
    adminCity.value = user.city ?? "";
    adminRole.value = roles.includes(user.role) ? user.role : "user";
    adminRole.disabled = user.id === currentUser.id;
    adminSubmit.textContent = "Guardar cambios";
    adminCancel.hidden = false;
    adminForm.classList.remove("was-validated");
    clearMessage(adminMessage);
    adminForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deleteUser(user) {
    if (!confirm(`¿Seguro que deseas eliminar la cuenta de "${user.name}"? Se borrarán también sus intercambios y su selección.`)) {
        return;
    }

    try {
        await removeUser(user.id);
        if (editingId === user.id) resetAdminForm();
        showMessage(adminMessage, `Usuario ${user.name} eliminado.`, true);
        await refreshUsers();
        await notifyAccountsChanged?.();
    } catch (error) {
        showMessage(adminMessage, error.message, false);
    }
}

function resetAdminForm() {
    editingId = null;
    adminForm.reset();
    adminForm.classList.remove("was-validated");
    adminFormTitle.textContent = "Nuevo usuario";
    adminEmail.disabled = false;
    adminPassword.required = true;
    adminPasswordLabel.textContent = "Contraseña";
    adminRole.disabled = false;
    adminRole.value = "user";
    adminSubmit.textContent = "Añadir";
    adminCancel.hidden = true;
}
