// Transporte de teste: liga duas abas do MESMO navegador
// (BroadcastChannel), sem internet. Mesmos eventos do
// PeerTransport. Uso: ?sala=nova&rede=local numa aba e o
// link mostrado na outra.
export default class LocalTransport extends Phaser.Events.EventEmitter {
    constructor() {
        super();

        this.channel = null;
        this.isOpen = false;
    }

    host(roomCode) {
        this.open(roomCode, "host");
    }

    join(roomCode) {
        this.open(roomCode, "guest");
        this.channel.postMessage({ kind: "join" });
    }

    open(roomCode, role) {
        this.role = role;
        this.channel = new BroadcastChannel(`jogo-de-luta-${roomCode}`);

        this.channel.onmessage = event => {
            const packet = event.data;

            if (packet.kind === "join" && role === "host") {
                if (this.isOpen) return;

                this.channel.postMessage({ kind: "accept" });
                this.markOpen();
                return;
            }

            if (packet.kind === "accept" && role === "guest") {
                this.markOpen();
                return;
            }

            if (packet.kind === "data") {
                this.emit("message", packet.message);
            }

            if (packet.kind === "close") {
                this.emit("close");
            }
        };
    }

    markOpen() {
        if (this.isOpen) return;

        this.isOpen = true;
        this.emit("open");
    }

    send(message) {
        if (this.isOpen) {
            this.channel.postMessage({ kind: "data", message });
        }
    }

    destroy() {
        this.channel?.postMessage({ kind: "close" });
        this.channel?.close();
        this.removeAllListeners();
    }
}
