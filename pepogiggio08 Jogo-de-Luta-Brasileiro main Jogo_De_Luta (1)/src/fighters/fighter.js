
import FighterState from "./FighterState.js";
import FighterEvents from "./FighterEvents.js";
import FighterStateMachine from "./FighterStateMachine.js";
import FighterMovement from "./FighterMovement.js";
import AttackController from "./controllers/AttackController.js";
import HitstunController from "./controllers/HitstunController.js";
import BlockController from "./controllers/BlockController.js";
import Pushbox from "../combat/Pushbox.js";
import Hurtbox from "../combat/Hurtbox.js";

const POSTURES = Object.freeze(["standing", "crouching"]);

// Cria uma caixa por postura a partir dos dados do personagem.
// Posturas sem dados próprios reutilizam a caixa "standing".
function createPostureBoxes(BoxClass, config, label, fighterId) {
    if (!config?.standing) {
        throw new Error(
            `${label} sem postura "standing": ${fighterId}`
        );
    }

    const boxes = {};

    for (const posture of POSTURES) {
        boxes[posture] = config[posture]
            ? new BoxClass(config[posture])
            : null;
    }

    for (const posture of POSTURES) {
        boxes[posture] ??= boxes.standing;
    }

    return Object.freeze(boxes);
}

export default class Fighter {
    constructor(config) {
        const character = config.data;

        // Identificação.
        this.id = character.id;
        this.name = character.name;
        this.archetype = character.archetype;

        // Atributos.
        this.maxHealth = character.stats.maxHealth;

        if (!Number.isFinite(this.maxHealth) || this.maxHealth <= 0) {
            throw new Error(`Vida máxima inválida: ${this.id}`);
        }

        this.health = this.maxHealth;

        // Notifica mudanças de vida e o KO para quem não
        // faz parte do combate (sistema de partida, HUD).
        this.events = new Phaser.Events.EventEmitter();

        this.movementSpeed = character.stats.movementSpeed;
        this.jumpForce = character.stats.jumpForce;
        this.weight = character.stats.weight;

        this.jumpPreparationDuration =
            character.stats.jumpPreparationDuration ?? 10 / 30;

        if (
            !Number.isFinite(this.jumpPreparationDuration) ||
            this.jumpPreparationDuration < 0
        ) {
            throw new Error(
                `Duração de preparação do salto inválida: ${this.id}`
            );
        }

        // Configurações de movimentação.
        this.crouchTransitionDuration =
            character.movement?.crouchTransitionDuration ?? 8 / 24;

        if (
            !Number.isFinite(this.crouchTransitionDuration) ||
            this.crouchTransitionDuration < 0
        ) {
            throw new Error(
                `Duração de transição do agachamento inválida: ${this.id}`
            );
        }

        // Dados de combate.
        this.damageMultiplier =
            character.combat.damageMultiplier;

        this.defenseMultiplier =
            character.combat.defenseMultiplier;

        this.attacks = character.attacks ?? {};

        // Caixas por postura. Os sistemas acessam a caixa
        // atual pelos getters "pushbox" e "hurtbox".
        this.pushboxes = createPostureBoxes(
            Pushbox,
            character.pushbox,
            "Pushbox",
            this.id
        );

        this.hurtboxes = createPostureBoxes(
            Hurtbox,
            character.hurtbox,
            "Hurtbox",
            this.id
        );

        // Posição.
        this.x = config.x;
        this.y = config.y;

        this.facing = config.facing ?? 1;

        // Estado inicial.
        this.stateMachine = new FighterStateMachine(
            FighterState.IDLE
        );

        // Sistemas.
        this.movement = null;
        this.attackController = null;
        this.hitstunController = null;
        this.blockController = null;
    }

    initializeMovement(arena) {
        if (this.movement !== null) {
            throw new Error("Movimentação já inicializada.");
        }

        this.movement = new FighterMovement(this, arena);
    }

    initializeAttackController() {
        if (this.attackController !== null) {
            throw new Error(
                "Controlador de ataques já inicializado."
            );
        }

        this.attackController = new AttackController(this);
    }

    initializeHitstunController() {
        if (this.hitstunController !== null) {
            throw new Error(
                "Controlador de hitstun já inicializado."
            );
        }

        this.hitstunController = new HitstunController(this);
    }

    initializeBlockController() {
        if (this.blockController !== null) {
            throw new Error(
                "Controlador de defesa já inicializado."
            );
        }

        this.blockController = new BlockController(this);
    }

    get state() {
        return this.stateMachine.getState();
    }

    // Agachado desde o início da transição de entrada
    // até o fim da transição de saída.
    get posture() {
        const movement = this.movement;

        if (
            movement &&
            (movement.isCrouching || movement.isCrouchTransitioning)
        ) {
            return "crouching";
        }

        return "standing";
    }

    get pushbox() {
        return this.pushboxes[this.posture];
    }

    get hurtbox() {
        return this.hurtboxes[this.posture];
    }

    setFacing(direction) {
        if (direction !== 1 && direction !== -1) {
            throw new Error("Direção inválida.");
        }

        this.facing = direction;
    }

    // Aplica o dano já multiplicado pelo atacante.
    // Retorna o dano efetivamente aplicado.
    takeDamage(amount) {
        if (!Number.isFinite(amount) || amount <= 0) return 0;

        if (this.isDefeated()) return 0;

        // Vida sempre inteira: facilita HUD e balanceamento.
        const finalDamage = Math.max(
            1,
            Math.round(amount * this.defenseMultiplier)
        );

        const previousHealth = this.health;

        this.health = Math.max(
            0,
            this.health - finalDamage
        );

        const applied = previousHealth - this.health;

        this.emitHealthChanged(-applied);

        if (this.isDefeated()) {
            this.defeat();

            this.events.emit(FighterEvents.KO, {
                fighter: this
            });
        }

        return applied;
    }

    emitHealthChanged(amount) {
        this.events.emit(FighterEvents.HEALTH_CHANGED, {
            fighter: this,
            health: this.health,
            maxHealth: this.maxHealth,
            amount
        });
    }

    defeat() {
        if (this.isDefeated() === false) return false;

        const transitioned = this.stateMachine.transition(
            FighterState.DEFEAT
        );

        if (!transitioned) return false;

        this.attackController?.cancelAttack();

        this.movement?.stopMovement();
        this.movement?.clearForcedVelocityX();

        return true;
    }

    heal(amount) {
        if (!Number.isFinite(amount) || amount <= 0) return;

        if (this.isDefeated()) return;

        const previousHealth = this.health;

        this.health = Math.min(
            this.maxHealth,
            this.health + Math.round(amount)
        );

        if (this.health !== previousHealth) {
            this.emitHealthChanged(this.health - previousHealth);
        }
    }

    isDefeated() {
        return this.health <= 0;
    }

    // Estado completo do lutador na simulação. Usado para
    // salvar e restaurar a luta (base do rollback online).
    // A parte visual (sprite, animação) não entra: ela se
    // ajusta sozinha ao estado restaurado.
    getState() {
        return {
            x: this.x,
            y: this.y,
            facing: this.facing,
            health: this.health,
            stateMachine: this.stateMachine.getSnapshot(),
            movement: this.movement.getState(),
            attack: this.attackController.getState(),
            hitstun: this.hitstunController.getState(),
            block: this.blockController.getState()
        };
    }

    setState(state) {
        const previousHealth = this.health;

        this.x = state.x;
        this.y = state.y;
        this.facing = state.facing;
        this.health = state.health;

        this.stateMachine.restoreSnapshot(state.stateMachine);
        this.movement.setState(state.movement);
        this.attackController.setState(state.attack);
        this.hitstunController.setState(state.hitstun);
        this.blockController.setState(state.block);

        // O HUD só conhece a vida pelos eventos.
        if (this.health !== previousHealth) {
            this.emitHealthChanged(this.health - previousHealth);
        }
    }
}
