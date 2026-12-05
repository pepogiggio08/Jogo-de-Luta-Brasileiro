
import FighterState from "./FighterState.js";

// Campos que mudam durante a luta.
const MOVEMENT_STATE_FIELDS = Object.freeze([
    "velocityX",
    "forcedVelocityX",
    "velocityY",
    "pendingDeltaX",
    "pendingDeltaY",
    "isPreparingJump",
    "jumpPreparationTimer",
    "landingTimer",
    "isCrouching",
    "isCrouchTransitioning",
    "crouchRequested",
    "crouchTransitionTimer",
    "crouchTransitionType",
    "isGrounded",
    "isJumping"
]);

export default class FighterMovement {
    constructor(fighter, arena) {
        this.fighter = fighter;
        this.arena = arena;

        this.velocityX = 0;
        this.forcedVelocityX = 0;
        this.forcedDeceleration = 1800;
        this.velocityY = 0;

        this.pendingDeltaX = 0;
        this.pendingDeltaY = 0;

        this.acceleration = 900;
        this.deceleration = 1200;
        this.gravity = 900;

        this.isPreparingJump = false;
        this.jumpPreparationTimer = 0;

        this.landingTimer = 0;
        this.landingDuration = 17 / 30;

        // Agachamento.
        this.isCrouching = false;
        this.isCrouchTransitioning = false;
        this.crouchRequested = false;
        this.crouchTransitionTimer = 0;
        this.crouchTransitionType = null;

        this.groundLevel = arena.groundLevel;

        this.isGrounded = true;
        this.isJumping = false;
    }

    getHorizontalVelocity() {
        return this.velocityX + this.forcedVelocityX;
    }

    setForcedVelocityX(velocity) {
        if (!Number.isFinite(velocity)) {
            throw new Error("Velocidade horizontal forçada inválida.");
        }

        this.forcedVelocityX = velocity;
    }

    clearForcedVelocityX() {
        this.forcedVelocityX = 0;
    }

    updateForcedVelocity(delta) {
        if (this.forcedVelocityX === 0) return;

        const reduction = this.forcedDeceleration * delta;

        if (this.forcedVelocityX > 0) {
            this.forcedVelocityX = Math.max(
                0,
                this.forcedVelocityX - reduction
            );
        } else {
            this.forcedVelocityX = Math.min(
                0,
                this.forcedVelocityX + reduction
            );
        }
    }

    stopHorizontalVelocity(direction) {
        if (direction !== -1 && direction !== 1) return;

        if (this.velocityX * direction > 0) {
            this.velocityX = 0;
        }

        if (this.forcedVelocityX * direction > 0) {
            this.forcedVelocityX = 0;
        }
    }

    move(direction, deltaTime) {
        if (direction !== -1 && direction !== 1) return;

        if (!this.fighter.stateMachine.canMoveHorizontally()) {
            this.stopMovement();
            return;
        }

        if (this.isCrouching || this.isCrouchTransitioning) return;

        const delta = deltaTime / 1000;
        const targetVelocity = direction * this.fighter.movementSpeed;

        const rate = this.velocityX * direction < 0
            ? this.deceleration
            : this.acceleration;

        const change = rate * delta;

        if (direction > 0) {
            this.velocityX = Math.min(
                this.velocityX + change,
                targetVelocity
            );
        } else {
            this.velocityX = Math.max(
                this.velocityX - change,
                targetVelocity
            );
        }
    }

    stop(deltaTime) {
        if (
            this.isCrouching ||
            this.isCrouchTransitioning ||
            !this.fighter.stateMachine.canMoveHorizontally()
        ) {
            this.stopMovement();
            return;
        }

        const delta = deltaTime / 1000;
        const reduction = this.deceleration * delta;

        if (this.velocityX > 0) {
            this.velocityX = Math.max(0, this.velocityX - reduction);
        } else if (this.velocityX < 0) {
            this.velocityX = Math.min(0, this.velocityX + reduction);
        }
    }

    stopMovement() {
        this.velocityX = 0;
    }

    setCrouch(isDown) {
        this.crouchRequested = isDown;

        if (
            !this.isGrounded ||
            this.isPreparingJump ||
            this.fighter.state === FighterState.LANDING
        ) return;

        // Durante um golpe a postura fica travada: soltar ↓ no
        // meio de um ataque agachado não encerra o agachamento.
        // Ao fim do golpe, o finishAttack volta para CROUCH e a
        // saída acontece normalmente no quadro seguinte.
        // O mesmo vale para o hitstun (HitstunController.finish).
        const state = this.fighter.state;

        if (
            state === FighterState.ATTACK ||
            state === FighterState.RECOVERY ||
            state === FighterState.HIT
        ) return;

        if (!isDown) {
            if (this.isCrouching && !this.isCrouchTransitioning) {
                this.endCrouch();
            }

            return;
        }

        if (!this.fighter.stateMachine.canCrouch()) return;

        if (!this.isCrouching && !this.isCrouchTransitioning) {
            this.startCrouch();
        }
    }

    startCrouch() {
        if (!this.fighter.stateMachine.canCrouch()) return false;

        const transitioned = this.fighter.stateMachine.transition(
            FighterState.CROUCH
        );

        if (!transitioned) return false;

        this.isCrouchTransitioning = true;
        this.crouchTransitionType = "enter";
        this.crouchTransitionTimer =
            this.fighter.crouchTransitionDuration;

        this.stopMovement();

        return true;
    }

    finishCrouch() {
        if (
            !this.isCrouchTransitioning ||
            this.crouchTransitionType !== "enter"
        ) return false;

        this.isCrouchTransitioning = false;
        this.crouchTransitionType = null;
        this.crouchTransitionTimer = 0;
        this.isCrouching = true;

        return true;
    }

    endCrouch() {
        if (
            !this.isCrouching ||
            this.isCrouchTransitioning
        ) return false;

        this.isCrouching = false;
        this.isCrouchTransitioning = true;
        this.crouchTransitionType = "exit";
        this.crouchTransitionTimer =
            this.fighter.crouchTransitionDuration;

        return true;
    }

    finishCrouchEnd() {
        if (
            !this.isCrouchTransitioning ||
            this.crouchTransitionType !== "exit"
        ) return false;

        this.isCrouching = false;
        this.isCrouchTransitioning = false;
        this.crouchTransitionType = null;
        this.crouchTransitionTimer = 0;

        this.updateGroundState();

        return true;
    }

    updateCrouchTransition(delta) {
        if (!this.isCrouchTransitioning) return;

        this.crouchTransitionTimer -= delta;

        if (this.crouchTransitionTimer > 0) return;

        this.crouchTransitionTimer = 0;

        if (this.crouchTransitionType === "enter") {
            this.finishCrouch();

            if (!this.crouchRequested) {
                this.endCrouch();
            }

            return;
        }

        if (this.crouchTransitionType === "exit") {
            this.finishCrouchEnd();
        }
    }

    jump() {
        if (
            !this.fighter.stateMachine.canJump() ||
            !this.isGrounded ||
            this.isPreparingJump ||
            this.isCrouching ||
            this.isCrouchTransitioning
        ) return false;

        const transitioned = this.fighter.stateMachine.transition(
            FighterState.JUMP
        );

        if (!transitioned) return false;

        this.isPreparingJump = true;
        this.jumpPreparationTimer =
            this.fighter.jumpPreparationDuration;

        return true;
    }

    launchJump() {
        if (
            !this.isPreparingJump ||
            !this.isGrounded ||
            this.jumpPreparationTimer > 0
        ) return false;

        this.isPreparingJump = false;
        this.velocityY = -this.fighter.jumpForce;
        this.isGrounded = false;
        this.isJumping = true;

        return true;
    }

    update(deltaTime) {
        const delta = deltaTime / 1000;

        this.updateForcedVelocity(delta);
        this.updateCrouchTransition(delta);

        this.pendingDeltaX = this.getHorizontalVelocity() * delta;
        this.pendingDeltaY = 0;

        if (this.isPreparingJump) {
            this.jumpPreparationTimer -= delta;

            if (this.jumpPreparationTimer <= 0) {
                this.jumpPreparationTimer = 0;
                this.launchJump();
            }
        }

        if (!this.isGrounded) {
            this.velocityY += this.gravity * delta;
            this.pendingDeltaY = this.velocityY * delta;
        }

        const currentState = this.fighter.stateMachine.getState();

        if (
            this.isGrounded &&
            currentState === FighterState.LANDING
        ) {
            this.landingTimer -= delta;

            if (this.landingTimer <= 0) {
                this.updateGroundState();
            }
        } else if (
            this.isGrounded &&
            !this.isPreparingJump &&
            !this.isCrouching &&
            !this.isCrouchTransitioning
        ) {
            this.updateGroundState();
        }
    }

    applyMovement(deltaX, deltaY) {
        this.fighter.x += deltaX;
        this.fighter.y += deltaY;

        if (this.fighter.y >= this.groundLevel) {
            this.fighter.y = this.groundLevel;

            if (!this.isGrounded) {
                this.velocityY = 0;
                this.isGrounded = true;
                this.isJumping = false;

                if (this.fighter.state !== FighterState.HIT) {
                    this.landingTimer = this.landingDuration;

                    this.fighter.stateMachine.transition(
                        FighterState.LANDING
                    );
                }
            }
        }

        this.pendingDeltaX = 0;
        this.pendingDeltaY = 0;
    }

    updateGroundState() {
        const currentState = this.fighter.stateMachine.getState();

        if (
            currentState !== FighterState.IDLE &&
            currentState !== FighterState.WALK &&
            currentState !== FighterState.LANDING &&
            currentState !== FighterState.CROUCH
        ) return;

        if (
            this.isCrouching ||
            this.isCrouchTransitioning ||
            this.isPreparingJump
        ) return;

        if (
            currentState === FighterState.LANDING &&
            this.landingTimer > 0
        ) return;

        const isMoving = Math.abs(this.getHorizontalVelocity()) > 1;
        const nextState = isMoving
            ? FighterState.WALK
            : FighterState.IDLE;

        if (currentState !== nextState) {
            this.fighter.stateMachine.transition(nextState);
        }
    }

    // Estado da simulação (para salvar/restaurar a luta).
    // Só valores primitivos; constantes e referências ficam
    // de fora.
    getState() {
        const state = {};

        for (const field of MOVEMENT_STATE_FIELDS) {
            state[field] = this[field];
        }

        return state;
    }

    setState(state) {
        for (const field of MOVEMENT_STATE_FIELDS) {
            this[field] = state[field];
        }
    }
}
