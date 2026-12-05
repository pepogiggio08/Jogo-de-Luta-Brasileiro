import GameConfig from "./config/GameConfig.js";
import BootScene from "./scenes/BootScene.js";
import FightScene from "./scenes/FightScene.js";
import HudScene from "./scenes/HudScene.js";

if (typeof Phaser === "undefined") {
    throw new Error("Phaser não foi carregado corretamente.");
}

const gameConfig = {
    ...GameConfig,
    scene: [
        BootScene,
        FightScene,
        HudScene
    ]
};

const game = new Phaser.Game(gameConfig);

export default game;
