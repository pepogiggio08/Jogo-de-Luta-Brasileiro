// HUD da luta. Roda numa cena própria, por cima da
// FightScene, e só reage aos eventos que ela emite:
// "fighter-health-changed", "fight-over". Não altera
// nenhum estado do combate.

import FighterVisualConfig from "../fighters/configs/FighterVisualConfig.js";

const LAYOUT = Object.freeze({
    margin: 8,
    centerGap: 36,
    barY: 10,
    barHeight: 8,
    border: 1,
    portraitSize: 32,
    portraitY: 4,
    portraitGap: 4
});

const COLORS = Object.freeze({
    border: 0xf0e6c8,
    background: 0x20182c,
    health: 0xf8c830,
    healthLow: 0xf86830,
    recentDamage: 0xd02838
});

// Abaixo desta fração a barra muda de cor.
const LOW_HEALTH_RATIO = 0.25;

// "Dano recente": espera um pouco e depois desce até
// a vida atual nesta velocidade (fração da barra por s).
const RECENT_DAMAGE_DELAY = 0.6;
const RECENT_DAMAGE_SPEED = 0.5;

export default class HudScene extends Phaser.Scene {
    constructor() {
        super("HudScene");
    }

    // data.fightScene: a cena da luta que emite os eventos.
    init(data) {
        this.fightScene = data.fightScene;
    }

    create() {
        const fighters = this.fightScene.fighters;
        const width = this.scale.width;

        // Retrato no canto externo; a barra começa depois dele.
        const portraitSpace = LAYOUT.portraitSize + LAYOUT.portraitGap;

        const barWidth =
            (width - LAYOUT.margin * 2 - LAYOUT.centerGap) / 2 -
            portraitSpace;

        this.graphics = this.add.graphics();

        // Barra 0 à esquerda e barra 1 à direita. A vida
        // fica presa à borda externa e esvazia a partir do
        // centro da tela, como nos jogos de luta clássicos.
        this.bars = fighters.map((fighter, index) => ({
            fighter,
            side: index === 0 ? "left" : "right",
            x: index === 0
                ? LAYOUT.margin + portraitSpace
                : width - LAYOUT.margin - portraitSpace - barWidth,
            width: barWidth,
            health: fighter.health,
            maxHealth: fighter.maxHealth,
            recentHealth: fighter.health,
            recentDelay: 0
        }));

        for (const bar of this.bars) {
            this.createPortrait(bar);
        }

        const textStyle = {
            fontSize: "8px",
            fontFamily: "monospace",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 2
        };

        for (const bar of this.bars) {
            const nameY = LAYOUT.barY + LAYOUT.barHeight + 3;

            if (bar.side === "left") {
                this.add.text(bar.x, nameY, bar.fighter.name, textStyle);
            } else {
                this.add
                    .text(bar.x + bar.width, nameY, bar.fighter.name, textStyle)
                    .setOrigin(1, 0);
            }
        }

        // Selo central: "KO" fixo, como nos clássicos.
        // Pisca quando a luta termina.
        this.koText = this.add
            .text(width / 2, LAYOUT.barY + LAYOUT.barHeight / 2, "KO", {
                ...textStyle,
                fontSize: "10px",
                color: "#f8c830"
            })
            .setOrigin(0.5);

        const events = this.fightScene.events;

        const onHealthChanged = payload => this.onHealthChanged(payload);
        const onFightOver = () => this.onFightOver();

        events.on("fighter-health-changed", onHealthChanged);
        events.on("fight-over", onFightOver);

        this.events.once("shutdown", () => {
            events.off("fighter-health-changed", onHealthChanged);
            events.off("fight-over", onFightOver);
        });

        this.draw();
    }

    // O retrato vem dos dados visuais de cada personagem,
    // então trocar o lutador troca o retrato. O da direita
    // é espelhado para olhar para o centro, como no SF II.
    createPortrait(bar) {
        const key = FighterVisualConfig[bar.fighter.id]?.portrait;
        const size = LAYOUT.portraitSize;
        const y = LAYOUT.portraitY;

        const x = bar.side === "left"
            ? LAYOUT.margin
            : this.scale.width - LAYOUT.margin - size;

        // Moldura igual à da barra.
        this.add
            .rectangle(x - 1, y - 1, size + 2, size + 2, COLORS.border)
            .setOrigin(0);

        if (!key || !this.textures.exists(key)) {
            // Personagem sem retrato: só o fundo.
            this.add
                .rectangle(x, y, size, size, COLORS.background)
                .setOrigin(0);
            return;
        }

        this.add
            .image(x, y, key)
            .setOrigin(0)
            .setDisplaySize(size, size)
            .setFlipX(bar.side === "right");
    }

    onHealthChanged({ fighter, health, maxHealth }) {
        const bar = this.bars.find(b => b.fighter === fighter);

        if (!bar) return;

        bar.health = health;
        bar.maxHealth = maxHealth;

        if (health >= bar.recentHealth) {
            // Cura: sem rastro de dano.
            bar.recentHealth = health;
            bar.recentDelay = 0;
        } else {
            // Golpes seguidos reiniciam a espera, então o
            // rastro mostra o dano do combo inteiro.
            bar.recentDelay = RECENT_DAMAGE_DELAY;
        }
    }

    onFightOver() {
        this.tweens.add({
            targets: this.koText,
            alpha: 0,
            duration: 150,
            yoyo: true,
            repeat: -1
        });
    }

    update(time, delta) {
        const seconds = delta / 1000;

        for (const bar of this.bars) {
            if (bar.recentHealth <= bar.health) continue;

            if (bar.recentDelay > 0) {
                bar.recentDelay -= seconds;
                continue;
            }

            bar.recentHealth = Math.max(
                bar.health,
                bar.recentHealth -
                    bar.maxHealth * RECENT_DAMAGE_SPEED * seconds
            );
        }

        this.draw();
    }

    draw() {
        const g = this.graphics;
        const { barY, barHeight, border } = LAYOUT;

        g.clear();

        for (const bar of this.bars) {
            // Moldura e fundo.
            g.fillStyle(COLORS.border, 1);
            g.fillRect(
                bar.x - border,
                barY - border,
                bar.width + border * 2,
                barHeight + border * 2
            );

            g.fillStyle(COLORS.background, 1);
            g.fillRect(bar.x, barY, bar.width, barHeight);

            const healthRatio = bar.health / bar.maxHealth;

            // Dano recente por baixo, vida atual por cima.
            this.fillFromOuterEdge(
                bar,
                bar.recentHealth / bar.maxHealth,
                COLORS.recentDamage
            );

            this.fillFromOuterEdge(
                bar,
                healthRatio,
                healthRatio <= LOW_HEALTH_RATIO
                    ? COLORS.healthLow
                    : COLORS.health
            );
        }
    }

    fillFromOuterEdge(bar, ratio, color) {
        const width = Math.round(
            bar.width * Phaser.Math.Clamp(ratio, 0, 1)
        );

        if (width <= 0) return;

        const x = bar.side === "left"
            ? bar.x
            : bar.x + bar.width - width;

        this.graphics.fillStyle(color, 1);
        this.graphics.fillRect(x, LAYOUT.barY, width, LAYOUT.barHeight);
    }
}
