
import FighterState from "../FighterState.js";
import Hitbox from "../../combat/AttackBox.js";
import { HIT_STRENGTHS } from "./HitstunController.js";

const FRAME_DURATION = 1000 / 60;

export default class AttackController {
    constructor(fighter) {
        this.fighter = fighter;

        this.currentAttack = null;
        this.currentHitbox = null;
        this.currentLevel = null;

        this.phase = null;
        this.elapsedTime = 0;

        this.hasHit = false;
    }

    startAttack(attackData) {

        if (this.currentAttack !== null) {
            return false;
        }

        const movement = this.fighter.movement;

        // Impede ataques durante transições de agachamento.
        if (movement.isCrouchTransitioning) {
            return false;
        }

        // Impede ataques durante a preparação do salto.
        if (movement.isPreparingJump) {
            return false;
        }

        if (
            this.fighter.state === FighterState.JUMP &&
            !this.canStartAirAttack()
        ) {
            return false;
        }
        
        const currentState = this.fighter.state;

       if (
            currentState !== FighterState.IDLE &&
            currentState !== FighterState.WALK &&
            currentState !== FighterState.JUMP &&
            currentState !== FighterState.CROUCH
        ) {
            return false;
        }
        if (!this.validateAttackData(attackData)) {
            throw new Error(
                `Configuração de ataque inválida: ${this.fighter.id}`
            );
        }

        // A altura depende da postura no início do golpe,
        // então é calculada antes da troca para ATTACK.
        const level = this.resolveAttackLevel(attackData);

        if (
            !this.fighter.stateMachine.transition(
                FighterState.ATTACK
            )
        ) {
            return false;
        }

        this.currentAttack = attackData;
        this.currentLevel = level;
        this.currentHitbox = new Hitbox(
            attackData.hitbox
        );

        this.phase = "startup";
        this.elapsedTime = 0;
        this.hasHit = false;

        this.fighter.movement.stopMovement();

        return true;
    }

    update(delta) {
        if (this.currentAttack === null) return;

        if (!Number.isFinite(delta) || delta < 0) {
            return;
        }

        this.elapsedTime += delta;

        const phaseDuration =
            this.currentAttack[this.phase] * FRAME_DURATION;

        if (this.elapsedTime < phaseDuration) {
            return;
        }

        this.elapsedTime -= phaseDuration;

        if (this.phase === "startup") {
            this.phase = "active";
            return;
        }

        if (this.phase === "active") {
            this.currentHitbox = null;

            this.fighter.stateMachine.transition(
                FighterState.RECOVERY
            );

            this.phase = "recovery";
            return;
        }

        if (this.phase === "recovery") {
            this.finishAttack();
        }
    }

    finishAttack() {
        this.currentAttack = null;
        this.currentHitbox = null;
        this.currentLevel = null;

        this.phase = null;
        this.elapsedTime = 0;
        this.hasHit = false;

        let nextState;

        if (!this.fighter.movement.isGrounded) {
            nextState = FighterState.JUMP;

        } else if (
            this.fighter.movement.isCrouching ||
            this.fighter.movement.isCrouchTransitioning
        ) {
            nextState = FighterState.CROUCH;

        } else {
            nextState =
                Math.abs(this.fighter.movement.velocityX) > 1
                    ? FighterState.WALK
                    : FighterState.IDLE;
        }

        this.fighter.stateMachine.transition(nextState);
    }

    cancelAttack() {
        if (this.currentAttack === null) return false;

        this.currentAttack = null;
        this.currentHitbox = null;
        this.currentLevel = null;

        this.phase = null;
        this.elapsedTime = 0;
        this.hasHit = false;

        return true;
    }

    getActiveHitbox() {
        if (this.phase !== "active") return null;
        if (this.hasHit) return null;

        return this.currentHitbox;
    }

    getCurrentDamage() {
        if (this.currentAttack === null) return 0;

        return this.currentAttack.damage;
    }

    getCurrentLevel() {
        return this.currentLevel;
    }

    getCurrentBlockstun() {
        if (this.currentAttack === null) return undefined;

        return this.currentAttack.blockstun;
    }

    // Altura do golpe para a defesa: "high", "mid" ou "low".
    // Um campo "level" nos dados do ataque tem prioridade.
    // Padrão: golpe aéreo é alto (defesa em pé), chute
    // agachado é baixo (defesa agachada), o resto é médio.
    resolveAttackLevel(attackData) {
        if (attackData.level) return attackData.level;

        const movement = this.fighter.movement;

        if (this.fighter.state === FighterState.JUMP) {
            return "high";
        }

        const isCrouching =
            movement.isCrouching || movement.isCrouchTransitioning;

        if (isCrouching && attackData.id?.endsWith("kick")) {
            return "low";
        }

        return "mid";
    }

    getCurrentKnockback() {
        if (this.currentAttack === null) return 0;

        return this.currentAttack.knockback ?? 0;
    }

    // Força do golpe ("light", "medium" ou "heavy"). Define a
    // reação visual de quem apanha e o hitstun padrão.
    getCurrentStrength() {
        if (this.currentAttack === null) return undefined;

        return this.currentAttack.strength ?? "medium";
    }

    // Hitstun em frames definido nos dados do ataque, ou
    // undefined para usar o padrão da força do golpe.
    getCurrentHitstun() {
        if (this.currentAttack === null) return undefined;

        return this.currentAttack.hitstun;
    }

    registerHit() {
        if (this.phase !== "active") return false;
        if (this.hasHit) return false;

        this.hasHit = true;
        return true;
    }


    canStartAirAttack() {
        const movement = this.fighter.movement;

        if (movement.isGrounded) {
            return true;
        }

        // Não permite iniciar ataques durante a descida
        // quando a aterrissagem está próxima.
        if (movement.velocityY > 0) {
            const distanceToGround =
                movement.groundLevel - this.fighter.y;

            const timeToGround =
                distanceToGround / movement.velocityY;

            return timeToGround > 0.18;
        }

        return true;
    }

    validateAttackData(data) {
        if (!data || typeof data !== "object") {
            return false;
        }

        for (const phase of [
            "startup",
            "active",
            "recovery"
        ]) {
            if (
                !Number.isInteger(data[phase]) ||
                data[phase] < 1
            ) {
                return false;
            }
        }

        if (
            !Number.isFinite(data.damage) ||
            data.damage <= 0
        ) {
            return false;
        }

        if (
            data.level !== undefined &&
            !["high", "mid", "low"].includes(data.level)
        ) {
            return false;
        }

        if (
            data.blockstun !== undefined &&
            (!Number.isInteger(data.blockstun) || data.blockstun < 1)
        ) {
            return false;
        }

        if (
            data.strength !== undefined &&
            !HIT_STRENGTHS.includes(data.strength)
        ) {
            return false;
        }

        if (
            data.hitstun !== undefined &&
            (!Number.isInteger(data.hitstun) || data.hitstun < 1)
        ) {
            return false;
        }

        if (
            !Number.isFinite(data.knockback ?? 0) ||
            (data.knockback ?? 0) < 0
        ) {
            return false;
        }

        const hitbox = data.hitbox;

        if (!hitbox || typeof hitbox !== "object") {
            return false;
        }

        return (
            Number.isFinite(hitbox.width) &&
            hitbox.width > 0 &&
            Number.isFinite(hitbox.height) &&
            hitbox.height > 0 &&
            Number.isFinite(hitbox.offsetX ?? 0) &&
            Number.isFinite(hitbox.offsetY ?? 0)
        );
    }

    // currentAttack e currentHitbox são referências a dados
    // que não mudam depois de criados, então podem ser
    // guardadas como estão.
    getState() {
        return {
            currentAttack: this.currentAttack,
            currentHitbox: this.currentHitbox,
            currentLevel: this.currentLevel,
            phase: this.phase,
            elapsedTime: this.elapsedTime,
            hasHit: this.hasHit
        };
    }

    setState(state) {
        this.currentAttack = state.currentAttack;
        this.currentHitbox = state.currentHitbox;
        this.currentLevel = state.currentLevel;
        this.phase = state.phase;
        this.elapsedTime = state.elapsedTime;
        this.hasHit = state.hasHit;
    }
}
