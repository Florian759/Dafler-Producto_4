import { iniciarSesion } from "./almacenaje.js";
import { clearMessage, showMessage } from "./common.js";

const form = document.getElementById("login-user");
const emailInput = document.getElementById("login-email");
const passwordInput = document.getElementById("login-password");
const submitBtn = document.getElementById("btn-login-submit");
const message = document.getElementById("login-msg");

export function initLogin({ onSuccess }) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        form.classList.add("was-validated");

        if (!form.checkValidity()) {
            showMessage(message, "Revisa los campos marcados en rojo.", false);
            return;
        }

        clearMessage(message);
        submitBtn.disabled = true;

        try {
            const user = await iniciarSesion(emailInput.value.trim(), passwordInput.value);
            form.reset();
            form.classList.remove("was-validated");
            await onSuccess(user);
        } catch (error) {
            showMessage(message, error.message || "Correo o contraseña incorrectos.", false);
        } finally {
            submitBtn.disabled = false;
        }
    });
}

export function showLoginNotice(text, ok = false) {
    if (text) {
        showMessage(message, text, ok);
    } else {
        clearMessage(message);
    }
}

export function resetLoginForm() {
    form.reset();
    form.classList.remove("was-validated");
}
