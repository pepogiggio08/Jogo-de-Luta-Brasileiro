// HUD da luta. Roda numa cena própria, por cima da
// FightScene, e só reage aos eventos que ela emite:
// "fighter-health-changed", "fight-over". Não altera
// nenhum estado do combate.

import FighterVisualConfig from "../fighters/configs/FighterVisualConfig.js";

const LAYOUT = Object.freeze({
    margin: 8,
    centerGap: 36,
    // barY/barHeight: área interna onde a vida é desenhada.
    // A moldura (3 aros de 1px) fica em volta dela.
    barY: 11,
    barHeight: 6,
    frame: 3,
    portraitSize: 32,
    portraitY: 4,
    portraitGap: 4
});

const COLORS = Object.freeze({
    // Moldura: aro vermelho, aro escuro e aro prateado
    // (branco em cima, prata no resto), cantos cortados.
    frameRed: 0xf80818,
    frameDark: 0x3c0204,
    frameSilver: 0xdce2ea,
    frameShine: 0xffffff,
    background: 0x3c0204
});

// Degradês linha a linha (de cima para baixo), com uma
// linha de brilho perto do topo. Um item por pixel de
// altura de LAYOUT.barHeight.
const GRADIENTS = Object.freeze({
    health: [0x00b002, 0x3cfd0a, 0x08f706, 0x03d404, 0x01b104, 0x017a06],
    healthLow: [0xc89000, 0xfff050, 0xf8e010, 0xe0b800, 0xc89800, 0x8a6400],
    recentDamage: [0xa00810, 0xff7060, 0xf83828, 0xd81c18, 0xb01010, 0x780808]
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
            const nameY =
                LAYOUT.barY + LAYOUT.barHeight + LAYOUT.frame + 2;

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

        // Moldura nas cores da barra: vermelho por fora,
        // prata por dentro.
        this.add
            .rectangle(x - 2, y - 2, size + 4, size + 4, COLORS.frameRed)
            .setOrigin(0);

        this.add
            .rectangle(x - 1, y - 1, size + 2, size + 2, COLORS.frameSilver)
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
        const { barY, barHeight } = LAYOUT;

        g.clear();

        for (const bar of this.bars) {
            this.drawFrame(bar);

            g.fillStyle(COLORS.background, 1);
            g.fillRect(bar.x, barY, bar.width, barHeight);

            const healthRatio = bar.health / bar.maxHealth;

            // Dano recente por baixo, vida atual por cima.
            this.fillFromOuterEdge(
                bar,
                bar.recentHealth / bar.maxHealth,
                GRADIENTS.recentDamage
            );

            this.fillFromOuterEdge(
                bar,
                healthRatio,
                healthRatio <= LOW_HEALTH_RATIO
                    ? GRADIENTS.healthLow
                    : GRADIENTS.health
            );
        }
    }

    // Três aros de 1px em volta da área da vida, cada um
    // com os cantos cortados para parecer arredondado.
    drawFrame(bar) {
        const g = this.graphics;
        const f = LAYOUT.frame;

        const x = bar.x - f;
        const y = LAYOUT.barY - f;
        const w = bar.width + f * 2;
        const h = LAYOUT.barHeight + f * 2;

        this.fillCutRect(x, y, w, h, COLORS.frameRed);
        this.fillCutRect(x + 1, y + 1, w - 2, h - 2, COLORS.frameDark);
        this.fillCutRect(x + 2, y + 2, w - 4, h - 4, COLORS.frameSilver);

        // Brilho branco no topo do aro prateado.
        g.fillStyle(COLORS.frameShine, 1);
        g.fillRect(x + 3, y + 2, w - 6, 1);
    }

    // Retângulo sem os 4 pixels dos cantos.
    fillCutRect(x, y, w, h, color) {
        const g = this.graphics;

        g.fillStyle(color, 1);
        g.fillRect(x + 1, y, w - 2, h);
        g.fillRect(x, y + 1, w, h - 2);
    }

    fillFromOuterEdge(bar, ratio, gradient) {
        const width = Math.round(
            bar.width * Phaser.Math.Clamp(ratio, 0, 1)
        );

        if (width <= 0) return;

        const x = bar.side === "left"
            ? bar.x
            : bar.x + bar.width - width;

        for (let row = 0; row < LAYOUT.barHeight; row++) {
            const color = gradient[Math.min(row, gradient.length - 1)];

            this.graphics.fillStyle(color, 1);
            this.graphics.fillRect(x, LAYOUT.barY + row, width, 1);
        }
    }
}
