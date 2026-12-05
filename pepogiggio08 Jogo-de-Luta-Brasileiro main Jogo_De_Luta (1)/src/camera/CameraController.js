// A câmera faz parte da simulação (limita onde os lutadores
// podem ficar). Math.exp pode variar no último bit entre
// navegadores, o que dessincronizaria o online; então, no
// passo fixo de 60 Hz, a suavização usa valores fixos:
// 1 - exp(-velocidade / 60).
const FIXED_STEP_MS = 1000 / 60;

const FIXED_STEP_SMOOTHING = Object.freeze({
    5: 0.07995558537067671,
    3: 0.048770575499285984
});

function getSmoothing(speed, delta) {
    if (delta === FIXED_STEP_MS && FIXED_STEP_SMOOTHING[speed]) {
        return FIXED_STEP_SMOOTHING[speed];
    }

    return 1 - Math.exp(-speed * delta / 1000);
}

export default class CameraController {

    constructor(scene, fighterA, fighterB, arena) {
        this.scene = scene;
        this.fighterA = fighterA;
        this.fighterB = fighterB;
        this.arena = arena;
        this.deadZone = 80;
        this.followSpeed = 5;

        this.camera = scene.cameras.main;
        this.screenMargin = 0;
        // Controle vertical da câmera
        this.verticalFollowSpeed = 3;
        this.maxVerticalOffset = 35;
        this.currentVerticalOffset = 0;
    }
    
    
    getCameraMovement(delta, movementA, movementB) { 
        const nextPositionA =
            this.fighterA.x + movementA;

        const nextPositionB =
            this.fighterB.x + movementB;

        const midpoint = (
            nextPositionA + nextPositionB
        ) / 2;

        const cameraCenter =
            this.camera.scrollX + this.camera.width / 2;

        const offset = midpoint - cameraCenter;

        if (Math.abs(offset) <= this.deadZone) {
            return 0;
        }

        const direction = Math.sign(offset);

        const targetScrollX =
            midpoint -
            this.camera.width / 2 -
            direction * this.deadZone;

        const maxScrollX = Math.max(
            0,
            this.arena.right - this.camera.width
        );

        const clampedTarget = Phaser.Math.Clamp(
            targetScrollX,
            0,
            maxScrollX
        );

        const smoothing = getSmoothing(
            this.followSpeed,
            delta
        );

        return (
            clampedTarget - this.camera.scrollX
        ) * smoothing;
    }

    getVerticalCameraMovement(delta) {
    const movement = this.fighterA.movement;

    let targetOffset = 0;

    if (!movement.isGrounded) {
        const jumpHeight = Math.max(
            0,
            movement.groundLevel - this.fighterA.y
        );

        targetOffset = Math.min(
            jumpHeight * 0.35,
            this.maxVerticalOffset
        );
    }

    const smoothing = getSmoothing(
        this.verticalFollowSpeed,
        delta
    );

    this.currentVerticalOffset += (
        targetOffset - this.currentVerticalOffset
    ) * smoothing;

    return this.currentVerticalOffset;
    }


    // A posição da câmera limita onde os lutadores podem
    // ficar, então faz parte do estado da luta.
    getState() {
        return {
            scrollX: this.camera.scrollX,
            scrollY: this.camera.scrollY,
            currentVerticalOffset: this.currentVerticalOffset
        };
    }

    setState(state) {
        this.camera.scrollX = state.scrollX;
        this.camera.scrollY = state.scrollY;
        this.currentVerticalOffset = state.currentVerticalOffset;
    }

    applyCameraMovement(movement) {
        this.camera.scrollX += movement;
    }


    getVisibleBounds(cameraMovement = 0) {
    const nextScrollX =
        this.camera.scrollX + cameraMovement;

    const left = nextScrollX + this.screenMargin;

    const right =
        nextScrollX +
        this.camera.width -
        this.screenMargin;

    return {
        left,
        right
    };
    }
}
