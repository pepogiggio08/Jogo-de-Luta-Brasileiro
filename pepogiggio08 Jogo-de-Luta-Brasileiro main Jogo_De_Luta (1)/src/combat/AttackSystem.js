import { getDefaultHitstun } from "../fighters/controllers/HitstunController.js";


export default class AttackSystem {
    constructor() {
        this.debugInfo = [];
    }

    update(fighters) {
        this.debugInfo = [];

        if (!Array.isArray(fighters) || fighters.length !== 2) {
            throw new Error(
                "AttackSystem exige exatamente dois lutadores."
            );
        }

        const confirmedHits = [];

        // Etapa 1: detecção e registro dos acertos.
        for (let i = 0; i < fighters.length; i++) {
            const attacker = fighters[i];
            const defender = fighters[1 - i];

            if (
                !attacker.attackController ||
                attacker.isDefeated() ||
                defender.isDefeated()
            ) {
                continue;
            }

            const attackController =
                attacker.attackController;

            const hitbox =
                attackController.getActiveHitbox();

            if (!hitbox) continue;

            const hitboxBounds =
                hitbox.getBounds(attacker);

            const hurtboxBounds =
                defender.hurtbox.getBounds(defender);

            const overlapping = this.intersects(
                hitboxBounds,
                hurtboxBounds
            );

            this.debugInfo.push({
                attacker: attacker.id,
                defender: defender.id,
                hitbox: hitboxBounds,
                hurtbox: hurtboxBounds,
                overlapping
            });

            if (!overlapping) continue;

            if (!attackController.registerHit()) continue;

            confirmedHits.push({
                attacker,
                defender,
                baseDamage: attackController.getCurrentDamage(),
                knockback: attackController.getCurrentKnockback(),
                level: attackController.getCurrentLevel(),
                blockstun: attackController.getCurrentBlockstun(),
                strength: attackController.getCurrentStrength(),
                hitstun: attackController.getCurrentHitstun()
            });
        }

        // Etapa 2: aplicação dos efeitos dos acertos.
        for (const hit of confirmedHits) {
            const {
                attacker,
                defender,
                baseDamage,
                knockback,
                level,
                blockstun,
                strength,
                hitstun
            } = hit;

            // Defesa: o golpe defendido não causa dano nem
            // hitstun, mas mantém o empurrão.
            if (defender.blockController.tryBlock(level, blockstun)) {
                this.applyKnockback(attacker, defender, knockback);

                console.log("[DEFESA]", {
                    attacker: attacker.name,
                    defender: defender.name,
                    level,
                    posture: defender.posture
                });

                continue;
            }

            const damage =
                baseDamage * attacker.damageMultiplier;

            defender.takeDamage(damage);

            // Personagens derrotados não recebem novos efeitos.
            if (defender.isDefeated()) continue;

            this.applyKnockback(attacker, defender, knockback);

            defender.hitstunController.start(
                hitstun ?? getDefaultHitstun(strength),
                strength
            );
        }
    }

    // O empurrão dos dados do ataque vale para um lutador de
    // peso 1. Lutadores mais pesados são empurrados menos e
    // os mais leves, mais (velocidade = knockback / peso).
    applyKnockback(attacker, defender, baseKnockback) {
        if (baseKnockback <= 0) return;

        const weight =
            Number.isFinite(defender.weight) && defender.weight > 0
                ? defender.weight
                : 1;

        const knockback = baseKnockback / weight;

        // Direção do impulso: para longe do atacante.
        const direction =
            Math.sign(defender.x - attacker.x) ||
            attacker.facing;

        defender.movement.setForcedVelocityX(
            direction * knockback
        );

        console.log("[KNOCKBACK APLICADO]", {
            attacker: attacker.name,
            defender: defender.name,
            direction,
            baseKnockback,
            knockback,
            forcedVelocityX:
                defender.movement.forcedVelocityX
        });
    }

    intersects(a, b) {
        return (
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top
        );
    }
}
