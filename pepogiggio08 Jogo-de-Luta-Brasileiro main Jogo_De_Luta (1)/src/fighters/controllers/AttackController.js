
import FighterState from "../FighterState.js";
import Hitbox from "../../combat/Hitbox.js";

const FRAME_DURATION = 1000 / 60;

export default class AttackController {
    constructor(fighter) {
        this.fighter = fighter;

        this.currentAttack = null;
        this.currentHitbox = null;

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

        if (
            !this.fighter.stateMachine.transition(
                FighterState.ATTACK
            )
        ) {
            return false;
        }

        this.currentAttack = attackData;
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

    getCurrentKnockback() {
        if (this.currentAttack === null) return 0;

        return this.currentAttack.knockback ?? 0;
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
}
