import {
    encodeCommands,
    decodeCommands,
    NEUTRAL_COMMANDS
} from "./PlayerCommands.js";

// Online com atraso fixo de input (delay-based).
//
// O comando apertado agora vale "inputDelay" frames depois.
// Esse atraso dá tempo de ele chegar à outra máquina. A luta
// só avança um frame quando os comandos dos DOIS jogadores
// para esse frame estão disponíveis; se o do adversário não
// chegou, a luta espera (trava) em vez de adivinhar. O
// rollback, mais tarde, troca essa espera por uma previsão.
//
// A cada CHECKSUM_INTERVAL frames as duas máquinas trocam um
// resumo do estado para detectar dessincronia.
const PROTOCOL_VERSION = 1;
const CHECKSUM_INTERVAL = 30;

export default class LockstepSession extends Phaser.Events.EventEmitter {
    constructor({ transport, localIndex, inputDelay }) {
        super();

        this.transport = transport;
        this.localIndex = localIndex;
        this.remoteIndex = 1 - localIndex;
        this.inputDelay = inputDelay;

        // Próximo frame a simular (começa em 0).
        this.nextFrame = 0;

        // frame -> [comandos do jogador 0, comandos do jogador 1]
        this.inputs = new Map();

        // Os primeiros frames não têm input de ninguém.
        for (let frame = 0; frame < inputDelay; frame++) {
            this.inputs.set(frame, [
                NEUTRAL_COMMANDS,
                NEUTRAL_COMMANDS
            ]);
        }

        this.localChecksums = new Map();
        this.remoteChecksums = new Map();

        this.isStarted = false;
        this.helloReceived = false;
        this.desyncFrame = null;

        transport.on("open", () => {
            transport.send({
                type: "hello",
                version: PROTOCOL_VERSION,
                inputDelay
            });
        });

        transport.on("message", message =>
            this.handleMessage(message)
        );

        transport.on("close", () => this.emit("disconnected"));
        transport.on("error", text => this.emit("error", text));
    }

    handleMessage(message) {
        switch (message?.type) {
            case "hello":
                if (message.version !== PROTOCOL_VERSION) {
                    this.emit(
                        "error",
                        "O adversário está com outra versão do jogo. Recarreguem a página."
                    );
                    return;
                }

                // Os frames iniciais vazios dependem do atraso,
                // então os dois lados precisam usar o mesmo.
                if (message.inputDelay !== this.inputDelay) {
                    this.emit(
                        "error",
                        "Os dois jogadores precisam usar o mesmo atraso. Usem o link da sala."
                    );
                    return;
                }

                this.helloReceived = true;
                this.isStarted = true;
                this.emit("started");
                return;

            case "input":
                this.storeInput(
                    message.frame,
                    this.remoteIndex,
                    decodeCommands(message.commands)
                );
                return;

            case "checksum":
                this.remoteChecksums.set(
                    message.frame,
                    message.value
                );
                this.compareChecksum(message.frame);
                return;
        }
    }

    storeInput(frame, playerIndex, commands) {
        let entry = this.inputs.get(frame);

        if (!entry) {
            entry = [null, null];
            this.inputs.set(frame, entry);
        }

        entry[playerIndex] = commands;
    }

    // Lê o teclado (via readLocalCommands) uma única vez para
    // o frame que vai valer daqui a inputDelay frames e envia.
    sampleLocalInput(readLocalCommands) {
        const targetFrame = this.nextFrame + this.inputDelay;

        if (this.inputs.get(targetFrame)?.[this.localIndex]) {
            return;
        }

        const commands = readLocalCommands();
        const encoded = encodeCommands(commands);

        this.storeInput(
            targetFrame,
            this.localIndex,
            decodeCommands(encoded)
        );

        this.transport.send({
            type: "input",
            frame: targetFrame,
            commands: encoded
        });
    }

    // Comandos dos dois jogadores para o próximo frame, ou
    // null se o do adversário ainda não chegou.
    takeFrameCommands() {
        const entry = this.inputs.get(this.nextFrame);

        if (!entry || !entry[0] || !entry[1]) return null;

        this.inputs.delete(this.nextFrame);

        return entry;
    }

    // Chamado depois de simular o frame.
    finishFrame(stateHash) {
        const frame = this.nextFrame;

        this.nextFrame++;

        if (frame % CHECKSUM_INTERVAL !== 0) return;

        this.localChecksums.set(frame, stateHash());
        this.transport.send({
            type: "checksum",
            frame,
            value: this.localChecksums.get(frame)
        });
        this.compareChecksum(frame);
    }

    compareChecksum(frame) {
        if (
            !this.localChecksums.has(frame) ||
            !this.remoteChecksums.has(frame)
        ) return;

        const same =
            this.localChecksums.get(frame) ===
            this.remoteChecksums.get(frame);

        this.localChecksums.delete(frame);
        this.remoteChecksums.delete(frame);

        if (!same && this.desyncFrame === null) {
            this.desyncFrame = frame;
            console.warn(`[ONLINE] Dessincronia no frame ${frame}.`);
            this.emit("desync", frame);
        }
    }

    destroy() {
        this.transport.destroy();
        this.removeAllListeners();
    }
}

// Resumo (FNV-1a de 32 bits) de um texto.
export function hashString(text) {
    let hash = 0x811c9dc5;

    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }

    return hash >>> 0;
}
