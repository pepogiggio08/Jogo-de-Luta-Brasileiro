
import FighterState from "../FighterState.js";

const ATTACK_PRIORITY = [
    ["heavyPunchPressed", "heavyPunch"],
    ["heavyKickPressed", "heavyKick"],
    ["mediumPunchPressed", "mediumPunch"],
    ["mediumKickPressed", "mediumKick"],
    ["lightPunchPressed", "lightPunch"],
    ["lightKickPressed", "lightKick"]
];

export default class FighterController {
    constructor(
        fighter,
        view,
        animationController = null
    ) {
        this.fighter = fighter;
        this.movement = fighter.movement;
        this.attackController = fighter.attackController;
        this.hitstunController = fighter.hitstunController;
        this.blockController = fighter.blockController;
        this.view = view;
        this.animationController = animationController;

        if (!this.movement) {
            throw new Error(
                "FighterController exige movimentação inicializada."
            );
        }

        if (!this.attackController) {
            throw new Error(
                "FighterController exige controlador de ataques inicializado."
            );
        }

        if (!this.hitstunController) {
            throw new Error(
                "FighterController exige controlador de hitstun inicializado."
            );
        }

        if (!this.blockController) {
            throw new Error(
                "FighterController exige controlador de defesa inicializado."
            );
        }

        if (
            !this.view ||
            typeof this.view.update !== "function"
        ) {
            throw new Error(
                "FighterController exige um FighterView válido."
            );
        }
    }

    handleCommands(commands, delta) {
        if (this.fighter.isDefeated()) return;

        // Segurar para trás é a intenção de defesa.
        this.blockController.setGuardInput(commands.horizontal);

        // Durante o blockstun o lutador não age e mantém
        // a postura em que defendeu.
        if (this.blockController.isBlocking()) return;

        const isAirborne =
            this.fighter.state === FighterState.JUMP;

        const attackCategory = isAirborne
            ? this.fighter.attacks.air
            : this.fighter.attacks.ground;

        for (const [command, attackName] of ATTACK_PRIORITY) {
            if (!commands[command]) continue;

            const attack = attackCategory[attackName];

            if (!attack) continue;

            const started =
                this.attackController.startAttack(attack);

            if (started) return;

            break;
        }

        this.movement.setCrouch(commands.crouchDown);

        if (commands.horizontal !== 0) {
            this.movement.move(commands.horizontal, delta);
        } else {
            this.movement.stop(delta);
        }

        if (commands.jumpPressed) {
            const started = this.movement.jump();

            if (started && this.animationController) {
                this.animationController.startJump();
            }
        }
    }

    updateAttack(delta) {
        if (this.fighter.isDefeated()) return;

        this.attackController.update(delta);
    }

    updateHitstun(delta) {
        if (this.fighter.isDefeated()) return;

        this.hitstunController.update(delta);
    }

    updateBlock(delta) {
        if (this.fighter.isDefeated()) return;

        this.blockController.update(delta);
    }
    
    updateAnimation(delta) {
        if (!this.animationController) return;

        const currentState = this.fighter.state;

        const animationStates = [
            FighterState.IDLE,
            FighterState.WALK,
            FighterState.CROUCH,
            FighterState.JUMP,
            FighterState.LANDING,
            FighterState.ATTACK,
            FighterState.RECOVERY,
            FighterState.BLOCK,
            FighterState.HIT
        ];

        if (!animationStates.includes(currentState)) return;

        let horizontalInput = 0;

        if (
            currentState === FighterState.IDLE ||
            currentState === FighterState.WALK
        ) {
            horizontalInput =
                Math.abs(this.movement.velocityX) > 1
                    ? Math.sign(this.movement.velocityX)
                    : 0;
        }

        this.animationController.update(
            horizontalInput,
            delta
        );
    }

    updateVisuals() {
        this.view.update();
    }
}
