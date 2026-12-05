// Comandos de um jogador num frame, compactados num número
// para trafegar pela rede. A ordem dos bits não pode mudar
// enquanto houver versões diferentes do jogo jogando juntas.
const BUTTONS = Object.freeze([
    "jumpPressed",
    "crouchDown",
    "lightPunchPressed",
    "mediumPunchPressed",
    "heavyPunchPressed",
    "lightKickPressed",
    "mediumKickPressed",
    "heavyKickPressed"
]);

// Bits 0-1: horizontal (0 = parado, 1 = direita, 2 = esquerda).
const HORIZONTAL_BITS = 2;

export const NEUTRAL_COMMANDS = Object.freeze(decodeCommands(0));

export function encodeCommands(commands) {
    let value = 0;

    if (commands.horizontal > 0) value |= 1;
    if (commands.horizontal < 0) value |= 2;

    BUTTONS.forEach((button, index) => {
        if (commands[button]) {
            value |= 1 << (index + HORIZONTAL_BITS);
        }
    });

    return value;
}

export function decodeCommands(value) {
    const commands = {
        horizontal: (value & 1) ? 1 : (value & 2) ? -1 : 0
    };

    BUTTONS.forEach((button, index) => {
        commands[button] =
            (value & (1 << (index + HORIZONTAL_BITS))) !== 0;
    });

    return commands;
}
