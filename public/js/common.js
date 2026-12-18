/** Utilidades compartidas entre las vistas de la aplicación. */

export function escapeHTML(value) {
    const span = document.createElement("span");
    span.textContent = value ?? "";
    return span.innerHTML;
}

export function getServiceKey(service) {
    return String(service ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

/** Formatea una fecha ISO (YYYY-MM-DD...) como DD/MM/YYYY sin desfase de zona horaria. */
export function formatDate(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    const day = String(date.getUTCDate()).padStart(2, "0");
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const year = date.getUTCFullYear();
    return `${day}/${month}/${year}`;
}

/** Convierte una fecha ISO al formato YYYY-MM-DD para <input type="date">. */
export function toInputDate(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const day = String(date.getUTCDate()).padStart(2, "0");
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const year = date.getUTCFullYear();
    return `${year}-${month}-${day}`;
}

export function todayInputDate() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = now.getFullYear();
    return `${year}-${month}-${day}`;
}

export function showMessage(element, text, ok = false) {
    if (!element) return;
    element.textContent = text;
    element.className = `alert ${ok ? "alert-success" : "alert-danger"} mt-3 mb-0`;
    element.hidden = false;
}

export function clearMessage(element) {
    if (!element) return;
    element.textContent = "";
    element.hidden = true;
}

export function populateSelect(select, values, { includeEmptyLabel } = {}) {
    if (!select) return;
    const previous = select.value;
    select.replaceChildren();
    if (includeEmptyLabel !== undefined) {
        select.add(new Option(includeEmptyLabel, ""));
    }
    values.forEach((item) => {
        if (typeof item === "string") {
            select.add(new Option(item, item));
        } else {
            select.add(new Option(item.label, item.value));
        }
    });
    if (previous && [...select.options].some((opt) => opt.value === previous)) {
        select.value = previous;
    }
}

/**
 * Dibuja el gráfico de barras de ofertas y peticiones por idioma
 * usando el resultado de la consulta GraphQL `stats { lang offers petitions }`.
 */
export function drawStatsChart(canvas, stats = []) {
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (!width) return;

    const ctx = canvas.getContext("2d");
    const css = getComputedStyle(document.documentElement);
    const offerColor = css.getPropertyValue("--offer-color").trim() || "#13cd13";
    const petitionColor = css.getPropertyValue("--petition-color").trim() || "#ff7f50";

    canvas.width = width;
    canvas.height = 260;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = "12px Inter, sans-serif";
    ctx.textAlign = "center";

    if (!stats.length) {
        ctx.fillStyle = "#888";
        ctx.fillText("No hay intercambios que mostrar", canvas.width / 2, canvas.height / 2);
        return;
    }

    const margin = { up: 36, down: 42, left: 24, right: 24 };
    const utilHeight = canvas.height - margin.up - margin.down;
    const utilWidth = canvas.width - margin.left - margin.right;
    const groupWidth = utilWidth / stats.length;
    const barWidth = Math.max(10, Math.min(32, groupWidth / 3));
    const max = Math.max(1, ...stats.flatMap((row) => [row.offers, row.petitions]));
    const yAxis = canvas.height - margin.down;

    ctx.strokeStyle = "#d0d5dd";
    ctx.beginPath();
    ctx.moveTo(margin.left, yAxis);
    ctx.lineTo(canvas.width - margin.right, yAxis);
    ctx.stroke();

    stats.forEach((row, index) => {
        const center = margin.left + groupWidth * index + groupWidth / 2;

        [
            [row.offers, offerColor, -barWidth - 2],
            [row.petitions, petitionColor, 2]
        ].forEach(([value, color, offset]) => {
            const height = (value / max) * utilHeight;
            const x = center + offset;

            ctx.fillStyle = color;
            ctx.fillRect(x, yAxis - height, barWidth, height);

            if (value > 0) {
                ctx.fillStyle = "#222";
                ctx.fillText(String(value), x + barWidth / 2, yAxis - height - 6);
            }
        });

        ctx.fillStyle = "#222";
        ctx.fillText(row.lang, center, yAxis + 20);
    });

    ctx.textAlign = "left";
    [
        ["Ofertas", offerColor],
        ["Peticiones", petitionColor]
    ].forEach(([label, color], index) => {
        const x = margin.left + index * 105;
        ctx.fillStyle = color;
        ctx.fillRect(x, 8, 12, 12);
        ctx.fillStyle = "#222";
        ctx.fillText(label, x + 18, 18);
    });
}

export function clearCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
}

/** Muestra una notificación discreta en la esquina inferior derecha. */
export function showToast(text) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "realtime-toast";
    toast.textContent = text;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3500);
}
