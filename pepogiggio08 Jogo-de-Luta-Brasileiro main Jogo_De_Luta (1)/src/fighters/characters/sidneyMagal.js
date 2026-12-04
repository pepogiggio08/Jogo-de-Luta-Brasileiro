
const sidneyMagal = {
    id: "sidney_magal",
    name: "Sidney Magal",

    stats: {
        maxHealth: 900,
        movementSpeed: 185,
        jumpForce: 500,
        weight: 0.85
    },

    combat: {
        damageMultiplier: 0.85,
        defenseMultiplier: 0.9
    },

    attacks: {
        ground: {
            lightPunch: {
                id: "light_punch",
                name: "Soco Leve",
                startup: 3,
                active: 4,
                recovery: 10,
                damage: 35,
                knockback: 70,
                hitbox: {
                    width: 32,
                    height: 20,
                    offsetX: 27,
                    offsetY: -65
                }
            },

            mediumPunch: {
                id: "medium_punch",
                name: "Soco Médio",
                startup: 5,
                active: 5,
                recovery: 15,
                damage: 50,
                knockback: 110,
                hitbox: {
                    width: 38,
                    height: 22,
                    offsetX: 30,
                    offsetY: -65
                }
            },

            heavyPunch: {
                id: "heavy_punch",
                name: "Soco Pesado",
                startup: 7,
                active: 6,
                recovery: 22,
                damage: 75,
                knockback: 190,
                hitbox: {
                    width: 43,
                    height: 24,
                    offsetX: 33,
                    offsetY: -65
                }
            },

            lightKick: {
                id: "light_kick",
                name: "Chute Leve",
                startup: 4,
                active: 4,
                recovery: 12,
                damage: 40,
                knockback: 90,
                hitbox: {
                    width: 38,
                    height: 24,
                    offsetX: 32,
                    offsetY: -35
                }
            },

            mediumKick: {
                id: "medium_kick",
                name: "Chute Médio",
                startup: 6,
                active: 6,
                recovery: 18,
                damage: 60,
                knockback: 140,
                hitbox: {
                    width: 44,
                    height: 28,
                    offsetX: 37,
                    offsetY: -35
                }
            },

            heavyKick: {
                id: "heavy_kick",
                name: "Chute Pesado",
                startup: 8,
                active: 7,
                recovery: 25,
                damage: 85,
                knockback: 230,
                hitbox: {
                    width: 48,
                    height: 30,
                    offsetX: 40,
                    offsetY: -35
                }
            }
        },

        air: {
            lightPunch: {
                id: "air_light_punch",
                name: "Soco Aéreo Leve",
                startup: 3,
                active: 4,
                recovery: 9,
                damage: 30,
                knockback: 65,
                hitbox: {
                    width: 32,
                    height: 20,
                    offsetX: 27,
                    offsetY: -55
                }
            },

            mediumPunch: {
                id: "air_medium_punch",
                name: "Soco Aéreo Médio",
                startup: 4,
                active: 5,
                recovery: 12,
                damage: 45,
                knockback: 100,
                hitbox: {
                    width: 38,
                    height: 22,
                    offsetX: 31,
                    offsetY: -55
                }
            },

            heavyPunch: {
                id: "air_heavy_punch",
                name: "Soco Aéreo Pesado",
                startup: 6,
                active: 6,
                recovery: 16,
                damage: 65,
                knockback: 160,
                hitbox: {
                    width: 42,
                    height: 24,
                    offsetX: 34,
                    offsetY: -55
                }
            },

            lightKick: {
                id: "air_light_kick",
                name: "Chute Aéreo Leve",
                startup: 4,
                active: 4,
                recovery: 10,
                damage: 35,
                knockback: 80,
                hitbox: {
                    width: 36,
                    height: 24,
                    offsetX: 31,
                    offsetY: -38
                }
            },

            mediumKick: {
                id: "air_medium_kick",
                name: "Chute Aéreo Médio",
                startup: 5,
                active: 5,
                recovery: 14,
                damage: 50,
                knockback: 120,
                hitbox: {
                    width: 42,
                    height: 28,
                    offsetX: 36,
                    offsetY: -38
                }
            },

            heavyKick: {
                id: "air_heavy_kick",
                name: "Chute Aéreo Pesado",
                startup: 7,
                active: 6,
                recovery: 18,
                damage: 70,
                knockback: 190,
                hitbox: {
                    width: 46,
                    height: 30,
                    offsetX: 39,
                    offsetY: -38
                }
            }
        }
    },

    // Sem valores "crouching": usa a caixa de pé até
    // o Sidney ganhar dimensões próprias de agachamento.
    pushbox: {
        standing: {
            width: 50,
            height: 120,
            offsetX: 0,
            offsetY: 0
        }
    },

    hurtbox: {
        standing: {
            width: 50,
            height: 120,
            offsetX: 0,
            offsetY: 0
        }
    },

    behavior: {
        idleRequestTimeScale: 3
    },

    archetype: "rushdown"
};

export default sidneyMagal;
