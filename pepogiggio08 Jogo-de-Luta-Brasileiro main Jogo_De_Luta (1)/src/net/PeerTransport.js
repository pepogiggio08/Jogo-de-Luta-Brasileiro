// Conexão direta entre os dois navegadores (WebRTC) usando
// o PeerJS. O servidor público do PeerJS só apresenta os
// dois jogadores; depois, os dados vão direto de um para o
// outro.
//
// Eventos: "open" (conectado), "message" (objeto recebido),
// "close" (adversário saiu), "error" (texto para o jogador).
const PEER_ID_PREFIX = "jogo-de-luta-br-";

export default class PeerTransport extends Phaser.Events.EventEmitter {
    constructor() {
        super();

        if (typeof Peer === "undefined") {
            throw new Error("PeerJS não foi carregado.");
        }

        this.peer = null;
        this.connection = null;
    }

    host(roomCode) {
        this.peer = new Peer(PEER_ID_PREFIX + roomCode);

        this.peer.on("connection", connection => {
            // Só um adversário por sala.
            if (this.connection) {
                connection.close();
                return;
            }

            this.attach(connection);
        });

        this.peer.on("error", error => {
            this.emit("error", describePeerError(error));
        });
    }

    join(roomCode) {
        this.peer = new Peer();

        this.peer.on("open", () => {
            const connection = this.peer.connect(
                PEER_ID_PREFIX + roomCode,
                { reliable: true, serialization: "json" }
            );

            this.attach(connection);
        });

        this.peer.on("error", error => {
            this.emit("error", describePeerError(error));
        });
    }

    attach(connection) {
        this.connection = connection;

        connection.on("open", () => this.emit("open"));
        connection.on("data", data => this.emit("message", data));
        connection.on("close", () => this.emit("close"));
        connection.on("error", () => this.emit("close"));
    }

    send(message) {
        if (this.connection?.open) {
            this.connection.send(message);
        }
    }

    destroy() {
        this.connection?.close();
        this.peer?.destroy();
        this.removeAllListeners();
    }
}

function describePeerError(error) {
    switch (error?.type) {
        case "peer-unavailable":
            return "Sala não encontrada. Confira o código.";
        case "unavailable-id":
            return "Esse código de sala já está em uso.";
        case "network":
        case "server-error":
        case "socket-error":
        case "socket-closed":
            return "Sem conexão com o servidor de salas.";
        case "browser-incompatible":
            return "Este navegador não suporta jogo online.";
        default:
            return `Erro de conexão (${error?.type ?? "desconhecido"}).`;
    }
}
