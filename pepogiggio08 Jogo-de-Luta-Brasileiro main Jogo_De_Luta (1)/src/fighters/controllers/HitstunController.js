import FighterState from "../FighterState.js";

const FRAME_DURATION = 1000 / 60;
const DEFAULT_HITSTUN_FRAMES = 12;

// Forças de golpe aceitas nos dados dos ataques.
export const HIT_STRENGTHS = Object.freeze([
    "light",
    "medium",
    "heavy"
]);

// Hitstun padrão por força, em frames (60 fps). Usado só
// quando o ataque não define "hitstun" nos dados do personagem.
const HITSTUN_BY_STRENGTH = Object.freeze({
    light: 14,
    medium: 18,
    heavy: 22
});

export function getDefaultHitstun(strength) {
    return HITSTUN_BY_STRENGTH[strength] ?? DEFAULT_HITSTUN_FRAMES;
}

// Controla o atordoamento após um golpe recebido: duração,
// postura em que o golpe foi recebido e o gatilho visual da
// reação. Não aplica dano nem empurrão: isso continua com o
// AttackSystem.
export default class HitstunController {
    constructor(fighter) {
        this.fighter = fighter;

        this.remainingTime = 0;

        // Dados da reação ao golpe atual, lidos pela animação.
        // hitCount aumenta a cada golpe recebido: é o gatilho
        // para reiniciar a animação mesmo num acerto seguido.
        this.strength = null;
        this.reactionPosture = null;
        this.hitCount = 0;
    }

    start(durationFrames = DEFAULT_HITSTUN_FRAMES, strength = "medium") {
        if (
            !Number.isInteger(durationFrames) ||
            durationFrames < 1
        ) {
            throw new Error("Duração de hitstun inválida.");
        }

        if (!HIT_STRENGTHS.includes(strength)) {
            throw new Error("Força de golpe inválida.");
        }

        const movement = this.fighter.movement;

        // A postura é lida antes da troca de estado: agachado,
        // em pé ou no ar no momento do impacto.
        const reactionPosture = !movement.isGrounded
            ? "air"
            : this.fighter.posture;

        if (
            !this.fighter.stateMachine.transition(
                FighterState.HIT
            )
        ) {
            return false;
        }

        this.fighter.attackController.cancelAttack();

        movement.stopMovement();

        // A postura fica congelada durante o hitstun: quem
        // apanha agachado continua agachado (hurtbox baixa).
        // As flags de agachamento não são alteradas aqui.
        movement.isPreparingJump = false;
        movement.jumpPreparationTimer = 0;

        this.remainingTime =
            durationFrames * FRAME_DURATION;

        this.strength = strength;
        this.reactionPosture = reactionPosture;
        this.hitCount++;

        return true;
    }

    update(delta) {
        if (this.remainingTime <= 0) return;

        if (!Number.isFinite(delta) || delta < 0) {
            return;
        }

        this.remainingTime -= delta;

        if (this.remainingTime <= 0) {
            this.finish();
        }
    }

    finish() {
        this.remainingTime = 0;

        const movement = this.fighter.movement;

        let nextState;

        if (!movement.isGrounded) {
            nextState = FighterState.JUMP;
        } else if (
            movement.isCrouching ||
            movement.isCrouchTransitioning
        ) {
            nextState = FighterState.CROUCH;
        } else if (
            Math.abs(movement.velocityX) > 1
        ) {
            nextState = FighterState.WALK;
        } else {
            nextState = FighterState.IDLE;
        }

        this.fighter.stateMachine.transition(nextState);
    }

    isInHitstun() {
        return this.fighter.state === FighterState.HIT;
    }

    getState() {
        return {
            remainingTime: this.remainingTime,
            strength: this.strength,
            reactionPosture: this.reactionPosture,
            hitCount: this.hitCount
        };
    }

    setState(state) {
        this.remainingTime = state.remainingTime;
        this.strength = state.strength;
        this.reactionPosture = state.reactionPosture;
        this.hitCount = state.hitCount;
    }
}
