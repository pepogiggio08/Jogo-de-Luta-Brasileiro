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
            heavyKick: "L",

            switchFighter: "TAB"
        });

        this.previousJumpDown = false;
        this.previousSwitchDown = false;

        this.previousAttackStates = {
            lightPunch: false,
            mediumPunch: false,
            heavyPunch: false,
            lightKick: false,
            mediumKick: false,
            heavyKick: false
        };
    }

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

        const switchDown = this.keys.switchFighter.isDown;

        const input = {
            horizontal: Number(right) - Number(left),
            jumpPressed: jumpDown && !this.previousJumpDown,
            crouchDown,

            lightPunchPressed: this.readAttack("lightPunch"),
            mediumPunchPressed: this.readAttack("mediumPunch"),
            heavyPunchPressed: this.readAttack("heavyPunch"),

            lightKickPressed: this.readAttack("lightKick"),
            mediumKickPressed: this.readAttack("mediumKick"),
            heavyKickPressed: this.readAttack("heavyKick"),

            switchFighterPressed:
                switchDown && !this.previousSwitchDown
        };

        this.previousJumpDown = jumpDown;
        this.previousSwitchDown = switchDown;

        return input;
    }

    readAttack(attackName) {
        const isDown = this.keys[attackName].isDown;

        const pressed =
            isDown && !this.previousAttackStates[attackName];

        this.previousAttackStates[attackName] = isDown;

        return pressed;
    }
}