
const FighterAnimationConfig = {
    tim_maia: {
        animations: [
            {
                key: "tim-walk",
                texture: "tim-walk",
                start: 1,
                end: 19,
                frameRate: 20,
                repeat: -1
            },
            {
                key: "tim-idle",
                texture: "tim-idle",
                start: 0,
                end: 12,
                frameRate: 8,
                repeat: -1
            },
            {
                key: "tim-walk-to-idle",
                texture: "tim-walk-to-idle",
                start: 0,
                end: 4,
                frameRate: 12,
                repeat: 0
            },
            {
                key: "tim-jump-start",
                texture: "tim-jump-start",
                start: 0,
                end: 20,
                frameRate: 30,
                repeat: 0
            },
            {
                key: "tim-jump-airborne",
                texture: "tim-jump-airborne",
                start: 0,
                end: 8,
                frameRate: 6,
                repeat: -1
            },
            {
                key: "tim-jump-landing",
                texture: "tim-jump-landing",
                start: 0,
                end: 16,
                frameRate: 40,
                repeat: 0
            },
            {
                key: "tim-crouch-start",
                texture: "tim-crouch-start",
                start: 0,
                end: 8,
                frameRate: 24,
                repeat: 0
            },
            {
                key: "tim-crouch-end",
                texture: "tim-crouch-end",
                start: 0,
                end: 8,
                frameRate: 24,
                repeat: 0
            },

            {
            key: "tim-punch",
            texture: "tim-punch",
            start: 0,
            end: 12,
            frameRate: 24,
            repeat: 0
            },

            {
            key: "tim-kick",
            texture: "tim-kick",
            start: 0,
            end: 12,
            frameRate: 24,
            repeat: 0
            },

            {
            key: "tim-air-kick",
            texture: "tim-air-kick",
            start: 0,
            end: 12,
            frameRate: 20,
            repeat: 0
            },
            {
            key: "tim-air-punch",
            texture: "tim-air-punch",
            start: 0,
            end: 12,
            frameRate: 24,
            repeat: 0
            },
            {
            key: "tim-crouch-punch",
            texture: "tim-crouch-punch",
            start: 0,
            end: 12,
            frameRate: 24,
            repeat: 0
            },
            {
            key: "tim-crouch-kick",
            texture: "tim-crouch-kick",
            start: 0,
            end: 12,
            frameRate: 24,
            repeat: 0
            },

            // Defesa (arte do PixelLab, 5 frames cada).
            // O frame 0 é a pose neutra e fica de fora:
            // a guarda aparece já no primeiro frame tocado.
            // Em pé, a saída toca o mesmo trecho ao contrário.
            {
                key: "tim-block-high",
                texture: "tim-block-high",
                start: 1,
                end: 4,
                frameRate: 30,
                repeat: 0
            },
            {
                key: "tim-block-low",
                texture: "tim-block-low",
                start: 1,
                end: 4,
                frameRate: 30,
                repeat: 0
            },

            // Reações ao golpe (hitstun): ainda sem arte.
            // Para ativar, carregue a textura no BootScene,
            // descomente a animação e a sequência
            // correspondente abaixo. Use repeat: 0: o último
            // frame fica parado até o fim do hitstun.
            // {
            //     key: "tim-hit-stand-light",
            //     texture: "tim-hit-stand-light",
            //     start: 0,
            //     end: 3,
            //     frameRate: 24,
            //     repeat: 0
            // },
            // (mesmo formato para tim-hit-stand-heavy,
            // tim-hit-crouch-light, tim-hit-crouch-heavy
            // e tim-hit-air)

        ],
        

        
        sequences: {
            idle: "tim-idle",
            walk: "tim-walk",
            walkToIdle: "tim-walk-to-idle",
            jumpStart: "tim-jump-start",
            jumpAirborne: "tim-jump-airborne",
            jumpLanding: "tim-jump-landing",
            crouchStart: "tim-crouch-start",
            crouchEnd: "tim-crouch-end",
            punch: "tim-punch",
            kick: "tim-kick",
            airKick: "tim-air-kick",
            airPunch: "tim-air-punch",
            crouchPunch: "tim-crouch-punch",
            crouchKick: "tim-crouch-kick",
            blockHigh: "tim-block-high",
            blockLow: "tim-block-low",

            // Reações ao golpe. Todas opcionais e independentes:
            // a que faltar cai na mais próxima (leve <-> pesada;
            // aérea -> em pé). Golpe médio usa a reação pesada.
            // hitStandLight: "tim-hit-stand-light",
            // hitStandHeavy: "tim-hit-stand-heavy",
            // hitCrouchLight: "tim-hit-crouch-light",
            // hitCrouchHeavy: "tim-hit-crouch-heavy",
            // hitAir: "tim-hit-air",
        },

        behavior: {
            jumpLaunchFrame: 10,
            landingStartRatio: 0.5,
            landingTimeScale: 0.75
        }
    },

    sidney_magal: {
        animations: [
            {
                key: "sidney-idle",
                texture: "sidney-idle",
                start: 0,
                end: 11,
                frameRate: 9,
                repeat: -1
            },
            {
                key: "sidney-walk",
                texture: "sidney-walk",
                start: 0,
                end: 20,
                frameRate: 12,
                repeat: -1
            },
            {
                key: "sidney-walk-to-idle",
                texture: "sidney-walk-to-idle",
                start: 5,
                end: 11,
                frameRate: 20,
                repeat: 0
            },

            // Reação ao golpe (arte do PixelLab, 5 frames).
            // O frame 0 é a pose neutra e fica de fora. O último
            // frame fica parado até o fim do hitstun.
            {
                key: "sidney-hit",
                texture: "sidney-hit",
                start: 1,
                end: 4,
                frameRate: 20,
                repeat: 0
            }
        ],

        sequences: {
            idle: "sidney-idle",
            walk: "sidney-walk",
            walkToIdle: "sidney-walk-to-idle",

            // Única reação por enquanto: serve de fallback para
            // golpes leves, médios, pesados, aéreos e agachados.
            hitStandHeavy: "sidney-hit"
        },

        behavior: {}
    }
};

export default FighterAnimationConfig;
