// Lê o teclado e devolve os comandos de UM jogador.
//
// Os comandos são dados simples (sem referência ao teclado)
// para que a cena possa tratá-los igual, venham do teclado
// local ou, no online, da rede. Teclas de debug (TAB, F6-F9)
// não passam por aqui: ficam na FightScene.
export default class InputController {
    constructor(scene) {
        if (!scene.input.keyboard) {
            throw new Error("Sistema de teclado indisponível.");
        }

        this.keys = scene.input.keyboard.addKeys({
            left: "LEFT",
            right: "RIGHT",
            leftA: "A",
            rightD: "D",

            jump: "SPACE",
            jumpW: "W",
            jumpUp: "UP",

            crouch: "DOWN",
            crouchS: "S",

            lightPunch: "U",
            mediumPunch: "I",
            heavyPunch: "O",

            lightKick: "J",
            mediumKick: "K",
            heavyKick: "L"
        });

        this.previousJumpDown = false;

        this.previousAttackStates = {
            lightPunch: false,
            mediumPunch: false,
            heavyPunch: false,
            lightKick: false,
            mediumKick: false,
            heavyKick: false
        };
    }

    // Deve ser chamado uma vez por frame de simulação:
    // os "Pressed" valem só no frame em que a tecla desceu.
    read() {
        const left =
            this.keys.left.isDown || this.keys.leftA.isDown;

        const right =
            this.keys.right.isDown || this.keys.rightD.isDown;

        const jumpDown =
            this.keys.jump.isDown ||
            this.keys.jumpW.isDown ||
            this.keys.jumpUp.isDown;

        const crouchDown =
            this.keys.crouch.isDown ||
            this.keys.crouchS.isDown;

        const commands = {
            horizontal: Number(right) - Number(left),
            jumpPressed: jumpDown && !this.previousJumpDown,
            crouchDown,

            lightPunchPressed: this.readAttack("lightPunch"),
            mediumPunchPressed: this.readAttack("mediumPunch"),
            heavyPunchPressed: this.readAttack("heavyPunch"),

            lightKickPressed: this.readAttack("lightKick"),
            mediumKickPressed: this.readAttack("mediumKick"),
            heavyKickPressed: this.readAttack("heavyKick")
        };

        this.previousJumpDown = jumpDown;

        return commands;
    }

    readAttack(attackName) {
        const isDown = this.keys[attackName].isDown;

        const pressed =
            isDown && !this.previousAttackStates[attackName];

        this.previousAttackStates[attackName] = isDown;

        return pressed;
    }
}
