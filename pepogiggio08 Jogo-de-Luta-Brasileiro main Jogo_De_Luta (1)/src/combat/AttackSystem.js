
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
                knockback: attackController.getCurrentKnockback()
            });
        }

        // Etapa 2: aplicação dos efeitos dos acertos.
        for (const hit of confirmedHits) {
            const {
                attacker,
                defender,
                baseDamage,
                knockback
            } = hit;

            const damage =
                baseDamage * attacker.damageMultiplier;

            defender.takeDamage(damage);

            // Personagens derrotados não recebem novos efeitos.
            if (defender.isDefeated()) continue;

            // Direção do impulso: para longe do atacante.
            const direction =
                Math.sign(defender.x - attacker.x) ||
                attacker.facing;

            if (knockback > 0) {
                defender.movement.setForcedVelocityX(
                    direction * knockback
                );

                console.log("[KNOCKBACK APLICADO]", {
                    attacker: attacker.name,
                    defender: defender.name,
                    direction,
                    knockback,
                    forcedVelocityX:
                        defender.movement.forcedVelocityX
                });
            }

            defender.hitstunController.start();
        }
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
