// Lê da URL se a partida é online.
//   ?sala=nova           cria uma sala (jogador 1, Tim)
//   ?sala=ABCD           entra na sala ABCD (jogador 2, Sidney)
//   &rede=local          teste com duas abas, sem internet
//   &atraso=N            frames de atraso de input (padrão 4)
const DEFAULT_INPUT_DELAY = 4;
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 5;

export function readOnlineConfig(location = window.location) {
    const params = new URLSearchParams(location.search);
    const room = params.get("sala");

    if (!room) return null;

    const isHost = room.toLowerCase() === "nova";

    const delay = Number.parseInt(params.get("atraso"), 10);

    return {
        isHost,
        roomCode: isHost
            ? createRoomCode()
            : room.toUpperCase().replace(/[^A-Z0-9]/g, ""),
        useLocalNetwork: params.get("rede") === "local",
        inputDelay:
            Number.isInteger(delay) && delay >= 1 && delay <= 15
                ? delay
                : DEFAULT_INPUT_DELAY
    };
}

// Link que o anfitrião manda para o adversário.
export function buildJoinLink(config, location = window.location) {
    const url = new URL(location.href);

    url.search = "";
    url.searchParams.set("sala", config.roomCode);

    if (config.useLocalNetwork) url.searchParams.set("rede", "local");

    if (config.inputDelay !== DEFAULT_INPUT_DELAY) {
        url.searchParams.set("atraso", String(config.inputDelay));
    }

    return url.toString();
}

function createRoomCode() {
    const values = crypto.getRandomValues(
        new Uint32Array(ROOM_CODE_LENGTH)
    );

    return Array.from(
        values,
        value => ROOM_ALPHABET[value % ROOM_ALPHABET.length]
    ).join("");
}
