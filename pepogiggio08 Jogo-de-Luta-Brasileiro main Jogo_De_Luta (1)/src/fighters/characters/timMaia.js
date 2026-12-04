
const timMaia = {
    id: "tim_maia",
    name: "Tim Maia",

    stats: {
        maxHealth: 1200,
        movementSpeed: 145,
        jumpForce: 530,
        jumpPreparationDuration: 10 / 30,
        weight: 1.3
        
    },

    combat: {
        damageMultiplier: 1.2,
        defenseMultiplier: 0.9
    },

        movement: {
        crouchTransitionDuration: 8 / 24
    },

    attacks: {
        ground: {
            lightPunch: {
                id: "light_punch",
                name: "Soco Leve",
                startup: 5,
                active: 5,
                recovery: 14,
                damage: 45,
                knockback: 100,
                hitbox: {
                    width: 38,
                    height: 22,
                    offsetX: 30,
                    offsetY: -60
                }
            },

            mediumPunch: {
                id: "medium_punch",
                name: "Soco Médio",
                startup: 7,
                active: 7,
                recovery: 21,
                damage: 70,
                knockback: 180,
                hitbox: {
                    width: 43,
                    height: 24,
                    offsetX: 33,
                    offsetY: -60
                }
            },

            heavyPunch: {
                id: "heavy_punch",
                name: "Soco Pesado",
                startup: 9,
                active: 10,
                recovery: 28,
                damage: 100,
                knockback: 300,
                hitbox: {
                    width: 48,
                    height: 24,
                    offsetX: 35,
                    offsetY: -60
                }
            },

            lightKick: {
                id: "light_kick",
                name: "Chute Leve",
                startup: 7,
                active: 5,
                recovery: 20,
                damage: 50,
                knockback: 130,
                hitbox: {
                    width: 32,
                    height: 28,
                    offsetX: 34,
                    offsetY: -30
                }
            },

            mediumKick: {
                id: "medium_kick",
                name: "Chute Médio",
                startup: 9,
                active: 7,
                recovery: 27,
                damage: 80,
                knockback: 240,
                hitbox: {
                    width: 36,
                    height: 32,
                    offsetX: 38,
                    offsetY: -30
                }
            },

            heavyKick: {
                id: "heavy_kick",
                name: "Chute Pesado",
                startup: 12,
                active: 8,
                recovery: 34,
                damage: 110,
                knockback: 360,
                hitbox: {
                    width: 36,
                    height: 36,
                    offsetX: 38,
                    offsetY: -30
                }
            }
        },

        air: {
            lightPunch: {
                id: "air_light_punch",
                name: "Soco Aéreo Leve",
                startup: 5,
                active: 5,
                recovery: 12,
                damage: 35,
                knockback: 90,
                hitbox: {
                    width: 36,
                    height: 22,
                    offsetX: 30,
                    offsetY: -55
                }
            },

            mediumPunch: {
                id: "air_medium_punch",
                name: "Soco Aéreo Médio",
                startup: 6,
                active: 7,
                recovery: 15,
                damage: 55,
                knockback: 160,
                hitbox: {
                    width: 40,
                    height: 24,
                    offsetX: 34,
                    offsetY: -55
                }
            },

            heavyPunch: {
                id: "air_punch",
                name: "Soco Aéreo Pesado",
                startup: 7,
                active: 8,
                recovery: 18,
                damage: 75,
                knockback: 220,
                hitbox: {
                    width: 44,
                    height: 26,
                    offsetX: 36,
                    offsetY: -55
                }
            },

            lightKick: {
                id: "air_light_kick",
                name: "Chute Aéreo Leve",
                startup: 6,
                active: 5,
                recovery: 14,
                damage: 40,
                knockback: 110,
                hitbox: {
                    width: 36,
                    height: 26,
                    offsetX: 34,
                    offsetY: -38
                }
            },

            mediumKick: {
                id: "air_medium_kick",
                name: "Chute Aéreo Médio",
                startup: 8,
                active: 6,
                recovery: 18,
                damage: 65,
                knockback: 190,
                hitbox: {
                    width: 40,
                    height: 30,
                    offsetX: 38,
                    offsetY: -38
                }
            },

            heavyKick: {
                id: "air_kick",
                name: "Chute Aéreo Pesado",
                startup: 9,
                active: 7,
                recovery: 22,
                damage: 85,
                knockback: 260,
                hitbox: {
                    width: 44,
                    height: 32,
                    offsetX: 40,
                    offsetY: -38
                }
            }
        }
    },

    // Caixas por postura. "crouching" vale desde o início da
    // transição de entrada até o fim da transição de saída.
    // A Pushbox agachada muda só a altura, para não gerar
    // empurrões laterais ao agachar encostado no adversário.
    pushbox: {
        standing: {
            width: 40,
            height: 100,
            offsetX: 0,
            offsetY: 0
        },

        crouching: {
            width: 40,
            height: 70,
            offsetX: 0,
            offsetY: 0
        }
    },

    hurtbox: {
        standing: {
            width: 40,
            height: 100,
            offsetX: 0,
            offsetY: 0
        },

        crouching: {
            width: 40,
            height: 70,
            offsetX: 0,
            offsetY: 0
        }
    },

    archetype: "heavy"
};

export default timMaia;
