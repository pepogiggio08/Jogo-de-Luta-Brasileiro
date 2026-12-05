
export default class BootScene extends Phaser.Scene {
    constructor() {
        super("BootScene");
    }

    preload() {
        // Cenário do Rio de Janeiro.
        // Mantido temporariamente como fallback.
        this.load.image(
            "rio-stage",
            "assets/stages/rio.png"
        );

        this.load.video(
            "rio-stage-video",
            "assets/stages/rio.mp4",
            "loadeddata",
            false,
            true
        );

        // Música do cenário do Rio de Janeiro.
        this.load.audio(
            "stage-rio-de-janeiro",
            "assets/audio/stages/rio-de-janeiro-8bit.wav"
        );

        // Sidney Magal.
        this.load.spritesheet(
            "sidney-idle",
            "assets/fighters/sidney_magal/sidney-idle.png",
            { frameWidth: 239, frameHeight: 256 }
        );

        this.load.spritesheet(
            "sidney-walk",
            "assets/fighters/sidney_magal/sidney-walk.png",
            { frameWidth: 239, frameHeight: 256 }
        );

        this.load.spritesheet(
            "sidney-walk-to-idle",
            "assets/fighters/sidney_magal/sidney-walk-to-idle.png",
            { frameWidth: 239, frameHeight: 256 }
        );

        // Reação ao golpe (PixelLab, 5 frames em grade 3x2).
        // O arquivo não leva "hit" no nome: bloqueadores como
        // o Brave Shields barram URLs que parecem rastreadores.
        this.load.spritesheet(
            "sidney-hit",
            "assets/fighters/sidney_magal/sidney-recoil.png",
            { frameWidth: 239, frameHeight: 256 }
        );

        // Tim Maia.
        this.load.spritesheet(
            "tim-walk",
            "assets/fighters/tim_maia/tim-walk.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        // Retratos do HUD.
        this.load.image(
            "tim-portrait",
            "assets/fighters/tim_maia/tim-portrait.png"
        );

        this.load.image(
            "sidney-portrait",
            "assets/fighters/sidney_magal/sidney-portrait.png"
        );

        this.load.spritesheet(
            "tim-idle",
            "assets/fighters/tim_maia/tim-idle.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-walk-to-idle",
            "assets/fighters/tim_maia/tim-walk-to-idle.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-jump-start",
            "assets/fighters/tim_maia/tim-jump-start.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-jump-airborne",
            "assets/fighters/tim_maia/tim-jump-airborne.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-jump-landing",
            "assets/fighters/tim_maia/tim-jump-landing.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-crouch-start",
            "assets/fighters/tim_maia/tim-crouch-start.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-crouch-end",
            "assets/fighters/tim_maia/tim-crouch-end.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-punch",
            "assets/fighters/tim_maia/tim-punch.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-kick",
            "assets/fighters/tim_maia/tim-kick.png",
            { frameWidth: 116, frameHeight: 104 }
        );

       this.load.spritesheet(
            "tim-air-kick",
            "assets/fighters/tim_maia/tim-air-kick.png",
            { frameWidth: 100, frameHeight: 104 }
        );
        this.load.spritesheet(
            "tim-air-punch",
            "assets/fighters/tim_maia/tim-air-punch.png",
            { frameWidth: 100, frameHeight: 104 }
        );

        this.load.spritesheet(
            "tim-crouch-punch",
            "assets/fighters/tim_maia/tim-crouch-punch.png",
            { frameWidth: 116, frameHeight: 104 }
        );

        this.load.spritesheet(
            "tim-crouch-kick",
            "assets/fighters/tim_maia/tim-crouch-kick.png",
            {
                frameWidth: 116,
                frameHeight: 104
            }
        );

        this.load.spritesheet(
            "tim-block-high",
            "assets/fighters/tim_maia/tim-block-high.png",
            { frameWidth: 63, frameHeight: 105 }
        );

        this.load.spritesheet(
            "tim-block-low",
            "assets/fighters/tim_maia/tim-block-low.png",
            { frameWidth: 63, frameHeight: 105 }
        );
    }

    create() {
        console.log("Inicialização do jogo concluída!");

        this.scene.start("FightScene");
    }
}
