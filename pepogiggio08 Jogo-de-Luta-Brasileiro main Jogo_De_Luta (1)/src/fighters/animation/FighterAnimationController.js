
import FighterState from "../FighterState.js";

const AIR_PUNCH_ANIMATION_SPEEDS = {
    air_light_punch: 32.5,
    air_medium_punch: 22.3,
    air_punch: 16.6
};

const PUNCH_ANIMATION_SPEEDS = {
    light_punch: 32.5,
    medium_punch: 22.3,
    heavy_punch: 16.6
};

const KICK_ANIMATION_SPEEDS = {
    light_kick: 32.5,
    medium_kick: 22.3,
    heavy_kick: 16.6
};

const CROUCH_KICK_ANIMATION_SPEEDS = {
    light_kick: 32.5,
    medium_kick: 22.3,
    heavy_kick: 16.6
};

// Reações ao golpe (hitstun). Todas são opcionais e
// independentes: a escolha cai para a próxima da lista
// quando a arte ainda não existe. Golpe leve usa a reação
// leve; médio e pesado usam a pesada. Sem nenhuma arte, o
// sprite não é alterado durante o hitstun.
const HIT_SEQUENCE_FALLBACKS = {
    standing: {
        light: ["hitStandLight", "hitStandHeavy"],
        heavy: ["hitStandHeavy", "hitStandLight"]
    },
    crouching: {
        light: ["hitCrouchLight", "hitCrouchHeavy"],
        heavy: ["hitCrouchHeavy", "hitCrouchLight"]
    },
    air: {
        light: ["hitAir", "hitStandHeavy", "hitStandLight"],
        heavy: ["hitAir", "hitStandHeavy", "hitStandLight"]
    }
};

const AIR_KICK_ANIMATION_SPEEDS = {
    air_light_kick: 32.5,
    air_medium_kick: 22.3,
    air_kick: 16.6
};

function validateConfig(config) {
    if (!config || typeof config !== "object") {
        throw new Error("Configuração de animação ausente ou inválida.");
    }

    const { animations, sequences, behavior } = config;

    if (!Array.isArray(animations) || animations.length === 0) {
        throw new Error("A configuração precisa possuir animações.");
    }

    if (!sequences || typeof sequences !== "object") {
        throw new Error("Sequências de animação ausentes.");
    }

    if (!behavior || typeof behavior !== "object") {
        throw new Error("Configuração de comportamento ausente.");
    }

    const requiredSequences = ["idle", "walk", "walkToIdle"];

    const optionalSequenceGroups = [
        ["jumpStart", "jumpAirborne", "jumpLanding"],
        ["crouchStart", "crouchEnd"],
        ["blockHigh", "blockLow"]
    ];

    const animationKeys = new Set();

    for (const animation of animations) {
        if (!animation.key || typeof animation.key !== "string") {
            throw new Error("Animação com chave inválida.");
        }

        if (animationKeys.has(animation.key)) {
            throw new Error(`Chave de animação duplicada: ${animation.key}`);
        }

        animationKeys.add(animation.key);

        if (
            !animation.texture ||
            !Number.isInteger(animation.start) ||
            !Number.isInteger(animation.end) ||
            animation.start < 0 ||
            animation.end < animation.start ||
            !Number.isFinite(animation.frameRate) ||
            animation.frameRate <= 0 ||
            !Number.isInteger(animation.repeat) ||
            animation.repeat < -1
        ) {
            throw new Error(`Parâmetros inválidos na animação: ${animation.key}`);
        }
    }

    for (const sequence of requiredSequences) {
        const animationKey = sequences[sequence];

        if (!animationKey || !animationKeys.has(animationKey)) {
            throw new Error(
                `Sequência obrigatória "${sequence}" aponta para uma animação inexistente.`
            );
        }
    }

    for (const group of optionalSequenceGroups) {
        const configuredSequences = group.filter(
            sequence => sequences[sequence] !== undefined
        );

        if (
            configuredSequences.length > 0 &&
            configuredSequences.length !== group.length
        ) {
            throw new Error(
                `Grupo de animações incompleto: ${group.join(", ")}.`
            );
        }
    }

    for (const [sequence, animationKey] of Object.entries(sequences)) {
        if (!animationKeys.has(animationKey)) {
            throw new Error(
                `Sequência "${sequence}" aponta para uma animação inexistente.`
            );
        }
    }

    if (sequences.jumpStart) {
        if (
            !Number.isFinite(behavior.landingStartRatio) ||
            behavior.landingStartRatio <= 0 ||
            behavior.landingStartRatio >= 1
        ) {
            throw new Error("Proporção de início da aterrissagem inválida.");
        }

        if (
            !Number.isFinite(behavior.landingTimeScale) ||
            behavior.landingTimeScale <= 0
        ) {
            throw new Error("Velocidade da animação de aterrissagem inválida.");
        }
    }
}

export default class FighterAnimationController {
    constructor(fighter, sprite, config) {
        validateConfig(config);

        this.fighter = fighter;
        this.sprite = sprite;
        this.sequences = config.sequences;

        this.animationFrameRates = new Map(
            config.animations.map(animation => [
                animation.key,
                animation.frameRate
            ])
        );

        this.behavior = config.behavior;
        this.currentAttackId = null;
        this.attackAnimationPendingExit = false;

        this.hasJumpAnimations = Boolean(this.sequences.jumpStart);
        this.hasCrouchAnimations = Boolean(this.sequences.crouchStart);
        this.hasBlockAnimations = Boolean(this.sequences.blockHigh);

        // Postura visual da defesa em curso ("high" ou "low"),
        // ou null fora da defesa.
        this.blockVisual = null;

        // Reação ao golpe: último hitCount do HitstunController
        // já mostrado e se uma animação de hit está no sprite.
        this.lastHitCount = fighter.hitstunController?.hitCount ?? 0;
        this.hitVisualActive = false;

        this.landingAnimationStarted = false;
        this.landingAnimationFinished = false;
        this.jumpAirborneStarted = false;

        this.crouchAnimationStarted = false;
        this.crouchEndAnimationStarted = false;
        this.crouchVisualActive = false;

        this.crouchStartAnimationFinished = false;
        this.crouchEndAnimationFinished = false;

        this.walkTransitionDirection = null;

        this.walkStopDelay = 100;
        this.walkStopTimer = 0;

        this.registerAnimationEvents();
    }

    registerAnimationEvents() {
        this.sprite.on("animationcomplete", animation => {
            this.handleAnimationComplete(animation);
        });
    }

    
    handleAnimationComplete(animation) {
        const sequences = this.sequences;
        const movement = this.fighter.movement;
        const currentState = this.fighter.state;

        const attackSequences = [
            sequences.punch,
            sequences.kick,
            sequences.crouchPunch,
            sequences.crouchKick,
            sequences.airPunch,
            sequences.airKick
        ].filter(Boolean);

        if (attackSequences.includes(animation.key)) {
            if (!this.attackAnimationPendingExit) return;

            this.currentAttackId = null;
            this.attackAnimationPendingExit = false;
            this.sprite.anims.timeScale = 1;

            const isCrouching =
                currentState === FighterState.CROUCH ||
                movement.isCrouching ||
                movement.isCrouchTransitioning;

            if (isCrouching) {
                this.holdCrouchPose();
                return;
            }

            if (
                currentState === FighterState.IDLE ||
                currentState === FighterState.WALK
            ) {
                const isMoving =
                    Math.abs(movement.velocityX) > 1;

                if (isMoving) {
                    this.sprite.play(sequences.walk);
                } else {
                    this.walkTransitionDirection = "toIdle";
                    this.sprite.play(sequences.walkToIdle);
                }
            }

            return;
        }

        if (animation.key === sequences.blockHigh) {
            // Só a saída (tocada ao contrário) devolve o idle.
            // A entrada para no último frame e segura a guarda.
            if (this.sprite.anims.forward) return;

            if (
                currentState === FighterState.IDLE ||
                currentState === FighterState.WALK
            ) {
                this.playGroundAnimation();
            }

            return;
        }

        if (animation.key === sequences.jumpLanding) {
            if (
                currentState !== FighterState.JUMP &&
                currentState !== FighterState.LANDING
            ) return;

            this.sprite.anims.timeScale = 1;

            if (movement.isGrounded) {
                this.landingAnimationStarted = false;
                this.landingAnimationFinished = false;
                this.playGroundAnimation();
            } else {
                this.landingAnimationFinished = true;
                this.sprite.anims.pause();
            }

            return;
        }

        if (animation.key === sequences.walkToIdle) {
            if (
                currentState !== FighterState.IDLE &&
                currentState !== FighterState.WALK
            ) return;

            const direction = this.walkTransitionDirection;
            this.walkTransitionDirection = null;

            if (direction === "toWalk") {
                this.sprite.anims.stop();
                this.sprite.play(sequences.walk);
            } else if (direction === "toIdle") {
                this.sprite.anims.stop();
                this.sprite.play(sequences.idle);
            }

            return;
        }

        if (animation.key === sequences.crouchStart) {
            this.crouchStartAnimationFinished = true;

            if (
                movement.isCrouching &&
                this.sprite.anims.currentAnim?.key === sequences.crouchStart
            ) {
                this.sprite.anims.pause();
            }

            return;
        }

        if (animation.key === sequences.crouchEnd) {
            this.crouchEndAnimationFinished = true;

            if (
                movement.isCrouchTransitioning &&
                movement.crouchTransitionType === "exit" &&
                this.sprite.anims.currentAnim?.key === sequences.crouchEnd
            ) {
                this.sprite.anims.pause();
            }
        }
    }


   
    updateAttackAnimation() {
        const currentState = this.fighter.state;

        const isAttackState =
            currentState === FighterState.ATTACK ||
            currentState === FighterState.RECOVERY;

            
        if (!isAttackState) {
            if (this.currentAttackId !== null) {
                this.attackAnimationPendingExit = true;

                if (this.sprite.anims.isPlaying) {
                    return true;
                }

                this.currentAttackId = null;
                this.attackAnimationPendingExit = false;
                this.sprite.anims.timeScale = 1;

                const movement = this.fighter.movement;

                const isCrouching =
                    currentState === FighterState.CROUCH ||
                    movement.isCrouching ||
                    movement.isCrouchTransitioning;

                if (isCrouching) {
                    this.holdCrouchPose();
                    return true;
                }

                if (
                    currentState === FighterState.IDLE ||
                    currentState === FighterState.WALK
                ) {
                    this.walkTransitionDirection = "toIdle";
                    this.sprite.play(this.sequences.walkToIdle);
                    return true;
                }
            }

            return false;
        }


        const attack = this.fighter.attackController?.currentAttack;

        if (!attack) return false;

        const isCrouching = this.fighter.movement.isCrouching;

        let sequence = null;
        let frameRate;

        if (
            isCrouching &&
            this.sequences.crouchKick &&
            CROUCH_KICK_ANIMATION_SPEEDS[attack.id] !== undefined
        ) {
            sequence = this.sequences.crouchKick;
            frameRate = CROUCH_KICK_ANIMATION_SPEEDS[attack.id];

        } else if (
            isCrouching &&
            this.sequences.crouchPunch &&
            PUNCH_ANIMATION_SPEEDS[attack.id] !== undefined
        ) {
            sequence = this.sequences.crouchPunch;
            frameRate = PUNCH_ANIMATION_SPEEDS[attack.id];

        } else if (AIR_PUNCH_ANIMATION_SPEEDS[attack.id] !== undefined) {
            sequence = this.sequences.airPunch;
            frameRate = AIR_PUNCH_ANIMATION_SPEEDS[attack.id];

        } else if (AIR_KICK_ANIMATION_SPEEDS[attack.id] !== undefined) {
            sequence = this.sequences.airKick;
            frameRate = AIR_KICK_ANIMATION_SPEEDS[attack.id];

        } else if (KICK_ANIMATION_SPEEDS[attack.id] !== undefined) {
            sequence = this.sequences.kick;
            frameRate = KICK_ANIMATION_SPEEDS[attack.id];

        } else if (PUNCH_ANIMATION_SPEEDS[attack.id] !== undefined) {
            sequence = this.sequences.punch;
            frameRate = PUNCH_ANIMATION_SPEEDS[attack.id];
        }

        if (!sequence || frameRate === undefined) {
            return false;
        }

        if (this.currentAttackId === attack.id) {
            return true;
        }

        const baseFrameRate = this.animationFrameRates.get(sequence);

        if (!baseFrameRate) return false;

        this.currentAttackId = attack.id;
        this.attackAnimationPendingExit = false;

        this.sprite.anims.timeScale = frameRate / baseFrameRate;
        this.sprite.play(sequence);

        return true;
    }


    // Sequência de reação para o golpe atual, ou null se o
    // personagem ainda não tem arte para essa reação.
    resolveHitSequence(hitstun) {
        // Sem arte de agachamento, o personagem aparece em pé
        // mesmo agachado: usa as reações em pé.
        const posture =
            hitstun.reactionPosture === "crouching" &&
            !this.hasCrouchAnimations
                ? "standing"
                : hitstun.reactionPosture;

        const postureGroup =
            HIT_SEQUENCE_FALLBACKS[posture] ??
            HIT_SEQUENCE_FALLBACKS.standing;

        const candidates =
            hitstun.strength === "light"
                ? postureGroup.light
                : postureGroup.heavy;

        for (const name of candidates) {
            const key = this.sequences[name];

            if (key && this.isAnimationPlayable(key)) return key;
        }

        return null;
    }

    // Uma animação sem frames (textura que não carregou, por
    // exemplo barrada por um bloqueador) quebraria o play.
    isAnimationPlayable(key) {
        const animation = this.sprite.anims.animationManager.get(key);

        return Boolean(animation && animation.frames.length > 0);
    }

    // Gatilho visual do hitstun. A cada golpe recebido
    // (hitCount novo) toca a reação desde o primeiro frame;
    // a animação (repeat 0) segura o último frame até o fim
    // do hitstun. Ao sair, devolve a postura atual.
    // Retorna true enquanto controla o sprite.
    updateHitAnimation() {
        const fighter = this.fighter;
        const hitstun = fighter.hitstunController;

        if (!hitstun) return false;

        if (fighter.state === FighterState.HIT) {
            if (hitstun.hitCount !== this.lastHitCount) {
                this.lastHitCount = hitstun.hitCount;

                const sequence = this.resolveHitSequence(hitstun);

                if (sequence) {
                    this.startHitAnimation(sequence);
                }
            }

            // Sem arte de hit: mantém o comportamento anterior
            // (o sprite não é alterado no HIT).
            return true;
        }

        this.lastHitCount = hitstun.hitCount;

        if (!this.hitVisualActive) return false;

        this.hitVisualActive = false;
        this.sprite.anims.timeScale = 1;

        const movement = fighter.movement;

        if (
            this.hasCrouchAnimations &&
            (movement.isCrouching || movement.isCrouchTransitioning)
        ) {
            this.crouchEndAnimationStarted = false;
            this.holdCrouchPose();
            return true;
        }

        if (!movement.isGrounded) {
            if (this.hasJumpAnimations) {
                this.landingAnimationStarted = false;
                this.landingAnimationFinished = false;
                this.jumpAirborneStarted = true;
                this.sprite.play(this.sequences.jumpAirborne);
            } else {
                this.playGroundAnimation();
            }

            return true;
        }

        this.playGroundAnimation();
        return true;
    }

    startHitAnimation(sequence) {
        // Golpe interrompido ou defesa desfeita pelo acerto:
        // a reação assume o sprite sem saída visual pendente.
        this.currentAttackId = null;
        this.attackAnimationPendingExit = false;
        this.blockVisual = null;
        this.walkTransitionDirection = null;
        this.walkStopTimer = 0;

        this.hitVisualActive = true;

        this.sprite.anims.timeScale = 1;
        this.sprite.anims.stop();
        this.sprite.play(sequence);
    }

    // Entrada e saída visual da defesa. Durante o BLOCK
    // segura a guarda; ao sair, devolve a postura de origem.
    // Retorna true enquanto controla o sprite.
    updateBlockAnimation() {
        const fighter = this.fighter;
        const movement = fighter.movement;
        const sequences = this.sequences;

        if (fighter.state === FighterState.BLOCK) {
            // Sem arte de defesa: mantém o comportamento
            // anterior (o sprite não é alterado no BLOCK).
            if (!this.hasBlockAnimations) return true;

            if (this.blockVisual === null) {
                this.blockVisual =
                    fighter.posture === "crouching" ? "low" : "high";

                this.walkTransitionDirection = null;
                this.walkStopTimer = 0;
                this.sprite.anims.timeScale = 1;

                this.sprite.play(
                    this.blockVisual === "low"
                        ? sequences.blockLow
                        : sequences.blockHigh
                );
            }

            return true;
        }

        if (this.blockVisual === null) return false;

        const visual = this.blockVisual;
        this.blockVisual = null;

        const isCrouching =
            movement.isCrouching || movement.isCrouchTransitioning;

        if (isCrouching) {
            this.holdCrouchPose();
            return true;
        }

        if (
            visual === "high" &&
            (fighter.state === FighterState.IDLE ||
                fighter.state === FighterState.WALK)
        ) {
            // Desfaz a guarda tocando a entrada ao contrário.
            this.sprite.playReverse(sequences.blockHigh);
            return true;
        }

        this.playGroundAnimation();
        return true;
    }

    startJump() {
        if (!this.hasJumpAnimations) return;

        this.landingAnimationStarted = false;
        this.landingAnimationFinished = false;
        this.jumpAirborneStarted = false;

        this.sprite.play(this.sequences.jumpStart);
    }

    startCrouch() {
        if (!this.hasCrouchAnimations || this.crouchAnimationStarted) return;

        this.crouchAnimationStarted = true;
        this.crouchVisualActive = true;
        this.crouchStartAnimationFinished = false;

        this.sprite.play(this.sequences.crouchStart);
    }

    startCrouchEnd() {
        if (!this.hasCrouchAnimations || this.crouchEndAnimationStarted) return;

        this.crouchEndAnimationStarted = true;
        this.crouchEndAnimationFinished = false;

        this.sprite.play(this.sequences.crouchEnd);
    }

    updateCrouchAnimation() {
        if (!this.hasCrouchAnimations) return false;

        const movement = this.fighter.movement;
        const transitionType = movement.crouchTransitionType;

        if (movement.isCrouchTransitioning) {
            this.crouchVisualActive = true;

            if (transitionType === "enter") {
                this.startCrouch();
            } else if (transitionType === "exit") {
                this.startCrouchEnd();
            }

            return true;
        }

        if (movement.isCrouching) {
            this.crouchVisualActive = true;

            if (!this.crouchAnimationStarted) {
                this.startCrouch();
            }

            return true;
        }

        if (this.crouchVisualActive) {
            this.crouchVisualActive = false;

            this.crouchAnimationStarted = false;
            this.crouchEndAnimationStarted = false;

            this.crouchStartAnimationFinished = false;
            this.crouchEndAnimationFinished = false;

            this.playGroundAnimation();

            return true;
        }

        return false;
    }

    playGroundAnimation() {
        const isMoving =
            Math.abs(this.fighter.movement.velocityX) > 1;

        this.walkTransitionDirection = null;
        this.walkStopTimer = 0;

        this.sprite.anims.stop();

        if (isMoving) {
            this.sprite.play(this.sequences.walk);
        } else {
            this.sprite.play(this.sequences.idle);
        }
    }

    holdCrouchPose() {
        if (!this.hasCrouchAnimations) return;

        this.sprite.play(this.sequences.crouchStart);

        const frames = this.sprite.anims.currentAnim.frames;
        const finalFrame = frames[frames.length - 1];

        this.sprite.anims.setCurrentFrame(finalFrame);
        this.sprite.anims.pause();

        this.crouchAnimationStarted = true;
        this.crouchVisualActive = true;
        this.crouchStartAnimationFinished = true;
    }

    update(horizontalInput, delta) {
        const movement = this.fighter.movement;
        const sequences = this.sequences;
        const currentState = this.fighter.state;

        let currentAnimation = this.sprite.anims.currentAnim?.key;

        // Reação ao golpe (hitstun).
        if (this.updateHitAnimation()) return;

        // Defesa.
        if (this.updateBlockAnimation()) return;

        // Ataques.
        if (this.updateAttackAnimation()) return;

        // Agachamento.
        if (this.updateCrouchAnimation()) return;

        // Animações de salto e aterrissagem.
        if (this.hasJumpAnimations) {
            const behavior = this.behavior;

            if (movement.isJumping && !this.jumpAirborneStarted) {
                this.jumpAirborneStarted = true;
                this.sprite.play(sequences.jumpAirborne);
            }

            const distanceToGround =
                movement.groundLevel - this.fighter.y;

            const gravity = movement.gravity;

            const totalDescentTime =
                this.fighter.jumpForce / gravity;

            const landingStartTime =
                totalDescentTime * behavior.landingStartRatio;

            let timeToGround = Infinity;

            if (!movement.isGrounded && movement.velocityY > 0) {
                const velocityY = movement.velocityY;

                timeToGround = (
                    -velocityY +
                    Math.sqrt(
                        velocityY * velocityY +
                        2 * gravity * distanceToGround
                    )
                ) / gravity;
            }

            if (
                !movement.isGrounded &&
                movement.velocityY > 0 &&
                !this.landingAnimationStarted &&
                timeToGround <= landingStartTime
            ) {
                this.landingAnimationStarted = true;

                this.sprite.play(sequences.jumpLanding);
                this.sprite.anims.timeScale =
                    behavior.landingTimeScale;
            }

            if (
                movement.isGrounded &&
                currentState === FighterState.LANDING &&
                this.landingAnimationFinished
            ) {
                this.landingAnimationStarted = false;
                this.landingAnimationFinished = false;

                this.playGroundAnimation();
            }
        }

        // Animações básicas de chão.
        if (
            currentState !== FighterState.JUMP &&
            currentState !== FighterState.LANDING &&
            currentState !== FighterState.ATTACK &&
            currentState !== FighterState.RECOVERY &&
            currentState !== FighterState.HIT &&
            currentState !== FighterState.KNOCKDOWN &&
            currentState !== FighterState.BLOCK &&
            currentState !== FighterState.VICTORY &&
            currentState !== FighterState.DEFEAT
        ) {
            currentAnimation = this.sprite.anims.currentAnim?.key;

            if (horizontalInput !== 0) {
                this.walkStopTimer = 0;

                if (
                    currentAnimation === sequences.walkToIdle &&
                    this.walkTransitionDirection === "toIdle"
                ) {
                    this.walkTransitionDirection = "toWalk";
                    this.sprite.playReverse(sequences.walkToIdle);

                } else if (
                    currentAnimation !== sequences.walk &&
                    currentAnimation !== sequences.walkToIdle
                ) {
                    this.walkTransitionDirection = "toWalk";
                    this.sprite.playReverse(sequences.walkToIdle);
                }

            } else if (currentAnimation === sequences.walk) {
                this.walkStopTimer += delta;

                if (this.walkStopTimer >= this.walkStopDelay) {
                    this.walkStopTimer = 0;

                    this.walkTransitionDirection = "toIdle";
                    this.sprite.play(sequences.walkToIdle);
                }
            }
        }
    }
}
