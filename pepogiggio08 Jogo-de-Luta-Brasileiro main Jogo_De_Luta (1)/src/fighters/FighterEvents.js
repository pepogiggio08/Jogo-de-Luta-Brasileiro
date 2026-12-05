
// Eventos emitidos por cada lutador em fighter.events.
// HEALTH_CHANGED: { fighter, health, maxHealth, amount }
//   (amount < 0 para dano, > 0 para cura)
// KO: { fighter }
const FighterEvents = Object.freeze({
    HEALTH_CHANGED: "health-changed",
    KO: "ko"
});

export default FighterEvents;
