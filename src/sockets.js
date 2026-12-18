import { Server } from "socket.io";
import { getSession } from "./controllers/authController.js";

/** Las salas se asignan en el servidor. El cliente solo recibe avisos de cambio. */
export function attachSockets(server) {
    const io = new Server(server);
    io.use(async (socket, next) => {
        try {
            socket.data.session = await getSession(socket.handshake.auth.token);
            next();
        } catch {
            next(new Error("UNAUTHENTICATED"));
        }
    });

    io.on("connection", (socket) => {
        const session = socket.data.session;
        socket.join(["session:" + session.id, "account:" + session.user, "owner:" + session.email]);
        if (session.role === "admin") socket.join("admins");

        function checkExpiry() {
            const remaining = session.expiresAt.getTime() - Date.now();
            if (remaining <= 0) return socket.disconnect(true);
            timer = setTimeout(checkExpiry, Math.min(remaining, 2147483647));
        }
        let timer;
        socket.once("disconnect", () => clearTimeout(timer));
        checkExpiry();
    });

    return {
        notify(email, event) {
            io.to("owner:" + email).to("admins").emit(event);
        },
        notifyAll(event) {
            io.emit(event);
        },
        disconnectSession(id) {
            io.in("session:" + id).disconnectSockets(true);
        },
        disconnectAccount(id) {
            io.in("account:" + id).disconnectSockets(true);
        },
        close() {
            return io.close();
        }
    };
}
