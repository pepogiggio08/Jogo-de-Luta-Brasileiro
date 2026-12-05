import FighterState from "../FighterState.js";

const FRAME_DURATION = 1000 / 60;
const DEFAULT_BLOCKSTUN_FRAMES = 10;

// Estados em que o lutador pode defender um golpe.
const GUARD_STATES = new Set([
    FighterState.IDLE,
    FighterState.WALK,
    FighterState.CROUCH,
    FighterState.BLOCK
]);

// Controla a defesa do lutador: intenção de defesa (segurar
// para trás), decisão de bloqueio por altura do golpe e
// duração do blockstun. Não aplica dano nem empurrão: isso
// continua com o AttackSystem.
export default class BlockController {
    constructor(fighter) {
        this.fighter = fighter;

        this.isHoldingBack = false;
        this.remainingTime = 0;
    }

    // Recebe a direção horizontal do comando (-1, 0 ou 1).
    // "Para trás" é a direção oposta a facing.
    setGuardInput(horizontal) {
        this.isHoldingBack =
            horizontal !== 0 &&
            horizontal === -this.fighter.facing;
    }

    // Altura da defesa atual: "high" em pé, "low" agachado,
    // null quando o lutador não pode defender agora.
    getGuardLevel() {
        const fighter = this.fighter;
        const movement = fighter.movement;

        if (!this.isHoldingBack) return null;
        if (!movement.isGrounded) return null;
        if (movement.isPreparingJump) return null;
        if (!GUARD_STATES.has(fighter.state)) return null;

        return fighter.posture === "crouching" ? "low" : "high";
    }

    // Golpes "mid" são defendidos em pé ou agachado.
    // "high" só em pé e "low" só agachado.
    canBlock(attackLevel) {
        const guard = this.getGuardLevel();

        if (guard === null) return false;
        if (attackLevel === "mid") return true;

        return attackLevel === guard;
    }

    // Tenta defender o golpe. Retorna true se defendeu.
    tryBlock(attackLevel, blockstunFrames = DEFAULT_BLOCKSTUN_FRAMES) {
        if (!this.canBlock(attackLevel)) return false;

        return this.start(blockstunFrames);
    }

    start(durationFrames = DEFAULT_BLOCKSTUN_FRAMES) {
        if (
            !Number.isInteger(durationFrames) ||
            durationFrames < 1
        ) {
            throw new Error("Duração de blockstun inválida.");
        }

        if (
            !this.fighter.stateMachine.transition(
                FighterState.BLOCK
            )
        ) {
            return false;
        }

        // A postura fica congelada durante o blockstun:
        // as flags de agachamento não são alteradas aqui.
        this.fighter.movement.stopMovement();

        this.remainingTime =
            durationFrames * FRAME_DURATION;

        return true;
    }

    isBlocking() {
        return this.fighter.state === FighterState.BLOCK;
    }

    update(delta) {
        if (this.remainingTime <= 0) return;

        if (!Number.isFinite(delta) || delta < 0) {
            return;
        }

        // Interrompido por outro sistema (ex.: hitstun).
        if (!this.isBlocking()) {
            this.remainingTime = 0;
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

        const nextState =
            movement.isCrouching || movement.isCrouchTransitioning
                ? FighterState.CROUCH
                : FighterState.IDLE;

        this.fighter.stateMachine.transition(nextState);
    }

    getState() {
        return {
            isHoldingBack: this.isHoldingBack,
            remainingTime: this.remainingTime
        };
    }

    setState(state) {
        this.isHoldingBack = state.isHoldingBack;
        this.remainingTime = state.remainingTime;
    }
}
