
import FighterFactory from "../fighters/FighterFactory.js";
import timMaia from "../fighters/characters/timMaia.js";
import sidneyMagal from "../fighters/characters/sidneyMagal.js";

import InputController from "../input/InputController.js";
import DebugOverlay from "../debug/DebugOverlay.js";

import CollisionSystem from "../combat/CollisionSystem.js";
import AttackSystem from "../combat/AttackSystem.js";

import CameraController from "../camera/CameraController.js";

import FighterVisualConfig from "../fighters/configs/FighterVisualConfig.js";
import FighterEvents from "../fighters/FighterEvents.js";

import { readOnlineConfig, buildJoinLink } from "../net/OnlineConfig.js";
import LockstepSession, { hashString } from "../net/LockstepSession.js";
import PeerTransport from "../net/PeerTransport.js";
import LocalTransport from "../net/LocalTransport.js";
import OnlineStatusPanel from "../net/OnlineStatusPanel.js";

// A simulação da luta avança em passos fixos de 1/60 s,
// independente da taxa de quadros do monitor. É a base do
// online: as duas máquinas precisam calcular a mesma luta.
const SIMULATION_STEP_MS = 1000 / 60;

// Folga para o jitter do relógio do navegador: um quadro de
// 16,4 ms ainda conta como um passo, em vez de alternar
// entre 0 e 2 passos.
const STEP_TOLERANCE_MS = 0.5;

// Depois de uma travada longa (aba em segundo plano, etc.),
// não tenta recuperar mais que isso de uma vez.
const MAX_STEPS_PER_FRAME = 4;

// Online: depois desse tempo travado esperando o adversário,
// avisa na tela.
const ONLINE_WAIT_NOTICE_MS = 1000;

export default class FightScene extends Phaser.Scene {
    constructor() {
        super("FightScene");
    }

    create() {
        this.events.once("shutdown", () => {
            if (this.stageMusic) {
                this.stageMusic.stop();
                this.stageMusic.destroy();
                this.stageMusic = null;
            }

            if (this.stageVideo) {
                this.stageVideo.stop();
                this.stageVideo.destroy();
                this.stageVideo = null;
            }
        });

        const height = this.scale.height;

        this.stageMusic = this.sound.add("stage-rio-de-janeiro", {
            loop: true,
            volume: 0.5
        });

        this.stageMusic.play();

        this.stageVideo = this.add.video(
            400,
            90,
            "rio-stage-video"
        );

            this.stageVideo
            .setOrigin(0.5)
            .setDepth(-10);

                this.stageVideo.once("metadata", () => {
            this.stageVideo.setDisplaySize(160, 130);
        });

        this.stageVideo.play(true);

        console.log("VIDEO ELEMENT:", {
            videoWidth: this.stageVideo.video.videoWidth,
            videoHeight: this.stageVideo.video.videoHeight,
            readyState: this.stageVideo.video.readyState,
            duration: this.stageVideo.video.duration
        });

        console.log("VIDEO:", {
            width: this.stageVideo.width,
            height: this.stageVideo.height,
            displayWidth: this.stageVideo.displayWidth,
            displayHeight: this.stageVideo.displayHeight,
            scaleX: this.stageVideo.scaleX,
            scaleY: this.stageVideo.scaleY
        });

        console.log("CAMERA:", {
            width: this.cameras.main.width,
            height: this.cameras.main.height,
            zoom: this.cameras.main.zoom,
            scrollX: this.cameras.main.scrollX,
            scrollY: this.cameras.main.scrollY
        });

        // Arena.
        this.arena = {
            left: 0,
            right: 800,
            groundLevel: height * 0.88
        };

        this.cameras.main.setBounds(
            this.arena.left,
            -35,
            this.arena.right - this.arena.left,
            height + 35
        );

        // Sistemas da luta.
        this.collisionSystem = new CollisionSystem(this.arena);
        this.attackSystem = new AttackSystem();

        this.inputController = new InputController(this);

        // Teclas de debug.
        this.debugKeys = this.input.keyboard.addKeys({
            applyHitstun: Phaser.Input.Keyboard.KeyCodes.F6,
            attackTim: Phaser.Input.Keyboard.KeyCodes.F7,
            simultaneousAttack: Phaser.Input.Keyboard.KeyCodes.F8,
            dummyGuard: Phaser.Input.Keyboard.KeyCodes.F9,
            switchFighter: Phaser.Input.Keyboard.KeyCodes.TAB,
            saveState: Phaser.Input.Keyboard.KeyCodes.F2,
            loadState: Phaser.Input.Keyboard.KeyCodes.F10
        });

        this.stepAccumulator = 0;

        // Número do passo de simulação atual. No online, os
        // inputs são trocados e conferidos por frame.
        this.frame = 0;

        // TESTE: estado salvo com F2 e restaurado com F10.
        this.debugSavedState = null;

        // TESTE: defesa do lutador não controlado (F9).
        // "off" | "high" (em pé) | "low" (agachado).
        this.dummyGuardMode = "off";
        // Dados dos personagens.
        const fighterData = [
            timMaia,
            sidneyMagal
        ];

        const startingPositions = [
            { x: 150, facing: 1 },
            { x: 330, facing: -1 }
        ];

        // Criação dos lutadores.
        const fighterInstances = fighterData.map((data, index) => {
            const visualConfig = FighterVisualConfig[data.id];

            return FighterFactory.create({
                scene: this,
                data,
                x: startingPositions[index].x,
                y: this.arena.groundLevel,
                facing: startingPositions[index].facing,
                arena: this.arena,
                visualConfig
            });
        });

        // Separação dos componentes.
        this.fighters = fighterInstances.map(
            instance => instance.fighter
        );

        this.fighterViews = fighterInstances.map(
            instance => instance.view
        );

        this.fighterControllers = fighterInstances.map(
            instance => instance.controller
        );

        this.playerIndex = 1;

        // Controle do encerramento da partida.
        this.isFightOver = false;
        this.winner = null;
        this.loser = null;

        // Repassa os eventos de vida dos lutadores para a
        // cena, onde o HUD e o sistema de partida escutam
        // sem conhecer os lutadores por dentro.
        for (const fighter of this.fighters) {
            fighter.events.on(
                FighterEvents.HEALTH_CHANGED,
                payload => this.events.emit(
                    "fighter-health-changed",
                    payload
                )
            );

            fighter.events.on(
                FighterEvents.KO,
                payload => {
                    console.log(`[KO] ${payload.fighter.name}`);
                    this.events.emit("fighter-ko", payload);
                }
            );
        }

        this.events.once("shutdown", () => {
            for (const fighter of this.fighters) {
                fighter.events.removeAllListeners();
            }

            this.scene.stop("HudScene");
        });

        // HUD numa cena separada, desenhada por cima.
        this.scene.launch("HudScene", { fightScene: this });

        // Controlador da câmera.
        this.cameraController = new CameraController(
            this,
            this.fighters[0],
            this.fighters[1],
            this.arena
        );

        // Debug.
        this.debugOverlay = new DebugOverlay(
            this,
            this.fighters
        );

        // Partida online, se a URL pedir (?sala=...).
        this.onlineSession = null;

        const onlineConfig = readOnlineConfig();

        if (onlineConfig) {
            this.setupOnline(onlineConfig);
        }

        console.log("Arena carregada com dois lutadores!");
    }

    // Online: quem cria a sala controla o Tim (jogador 1),
    // quem entra controla o Sidney (jogador 2). As teclas de
    // teste ficam desligadas.
    setupOnline(config) {
        const transport = config.useLocalNetwork
            ? new LocalTransport()
            : new PeerTransport();

        const localIndex = config.isHost ? 0 : 1;

        this.playerIndex = localIndex;
        this.onlineStopped = false;

        this.onlineSession = new LockstepSession({
            transport,
            localIndex,
            inputDelay: config.inputDelay
        });

        const panel = new OnlineStatusPanel();
        this.onlinePanel = panel;

        const stop = message => {
            this.onlineStopped = true;
            panel.show(message);
        };

        this.onlineSession.on("started", () => panel.hide());

        // Tempo (ms) parado esperando comandos do adversário.
        this.onlineWaitTime = 0;

        this.onlineSession.on("disconnected", () =>
            stop("O adversário saiu da partida.")
        );

        this.onlineSession.on("error", stop);

        this.onlineSession.on("desync", frame =>
            stop(
                `As duas telas dessincronizaram no frame ${frame}. ` +
                "A partida foi parada."
            )
        );

        if (config.isHost) {
            panel.show(
                `Sala ${config.roomCode} criada. ` +
                "Mande este link para o adversário:",
                buildJoinLink(config)
            );
            transport.host(config.roomCode);
        } else {
            panel.show(`Entrando na sala ${config.roomCode}...`);
            transport.join(config.roomCode);
        }

        // Fechar a aba avisa o adversário na hora.
        const onPageHide = () => this.onlineSession?.destroy();
        window.addEventListener("pagehide", onPageHide);

        this.events.once("shutdown", () => {
            window.removeEventListener("pagehide", onPageHide);
            this.onlineSession.destroy();
            this.onlineSession = null;
            panel.destroy();
        });

        console.log(
            `[ONLINE] ${config.isHost ? "Anfitrião" : "Convidado"}, ` +
            `sala ${config.roomCode}, atraso ${config.inputDelay} frames.`
        );
    }

    switchPlayer() {
        if (this.isFightOver) return;

        this.playerIndex =
            (this.playerIndex + 1) % this.fighters.length;

        console.log(
            `Jogador controla: ${this.fighters[this.playerIndex].name}`
        );
    }

    // TESTE: F9 alterna a defesa do lutador não controlado
    // entre desligada, em pé e agachada. Ele apenas segura
    // "para trás", sem andar.
    updateDummyGuard() {
        const modes = ["off", "high", "low"];

        const dummy = this.fighters[1 - this.playerIndex];
        const previousMode = this.dummyGuardMode;

        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.dummyGuard
            )
        ) {
            const index = modes.indexOf(this.dummyGuardMode);

            this.dummyGuardMode =
                modes[(index + 1) % modes.length];

            console.log(
                `[TESTE] Defesa do boneco: ${this.dummyGuardMode}`
            );
        }

        const mode = this.dummyGuardMode;

        dummy.blockController.setGuardInput(
            mode === "off" ? 0 : -dummy.facing
        );

        if (mode === "low") {
            dummy.movement.setCrouch(true);
        } else if (previousMode === "low") {
            dummy.movement.setCrouch(false);
        }
    }

    checkFightEnd() {
        if (this.isFightOver) return;

        const defeated = this.fighters.filter(
            fighter => fighter.isDefeated()
        );

        if (defeated.length === 0) return;

        this.isFightOver = true;

        // Os dois caíram no mesmo frame: empate (double KO).
        if (defeated.length === 2) {
            this.winner = null;
            this.loser = null;
        } else {
            this.loser = defeated[0];
            this.winner = this.fighters.find(
                fighter => fighter !== this.loser
            );
        }

        console.log("LUTA ENCERRADA!", {
            winner: this.winner?.name ?? "empate",
            loser: this.loser?.name ?? "empate"
        });

        this.events.emit("fight-over", {
            winner: this.winner,
            loser: this.loser
        });
    }

    updateFighterFacing() {
        const [fighterA, fighterB] = this.fighters;

        const distance = fighterB.x - fighterA.x;

        if (distance > 0) {
            fighterA.setFacing(1);
            fighterB.setFacing(-1);
        } else if (distance < 0) {
            fighterA.setFacing(-1);
            fighterB.setFacing(1);
        }
    }

    update(time, delta) {
        if (this.onlineSession) {
            this.updateOnline(delta);
        } else if (!this.isFightOver) {
            this.stepAccumulator = Math.min(
                this.stepAccumulator + delta,
                SIMULATION_STEP_MS * MAX_STEPS_PER_FRAME
            );

            while (
                this.stepAccumulator >=
                    SIMULATION_STEP_MS - STEP_TOLERANCE_MS &&
                !this.isFightOver
            ) {
                this.stepAccumulator -= SIMULATION_STEP_MS;
                this.simulateStep(SIMULATION_STEP_MS);
            }
        }

        // Visual: uma vez por quadro desenhado.
        for (const controller of this.fighterControllers) {
            controller.updateVisuals();
        }

        this.debugOverlay.update(
            this.collisionSystem.debugInfo,
            this.attackSystem.debugInfo
        );
    }

    // Online: só avança quando os comandos dos dois jogadores
    // para o frame chegaram. Se não chegaram, espera.
    updateOnline(delta) {
        const session = this.onlineSession;

        if (
            !session.isStarted ||
            this.onlineStopped ||
            this.isFightOver
        ) {
            this.stepAccumulator = 0;
            return;
        }

        this.stepAccumulator = Math.min(
            this.stepAccumulator + delta,
            SIMULATION_STEP_MS * MAX_STEPS_PER_FRAME
        );

        while (
            this.stepAccumulator >=
                SIMULATION_STEP_MS - STEP_TOLERANCE_MS &&
            !this.isFightOver
        ) {
            session.sampleLocalInput(
                () => this.inputController.read()
            );

            const commands = session.takeFrameCommands();

            if (!commands) {
                // Esperando o adversário: não acumula atraso.
                this.stepAccumulator = Math.min(
                    this.stepAccumulator,
                    SIMULATION_STEP_MS
                );

                const waitedBefore = this.onlineWaitTime;
                this.onlineWaitTime += delta;

                if (
                    waitedBefore < ONLINE_WAIT_NOTICE_MS &&
                    this.onlineWaitTime >= ONLINE_WAIT_NOTICE_MS
                ) {
                    this.onlinePanel.show(
                        "Esperando o adversário..."
                    );
                }

                break;
            }

            if (this.onlineWaitTime >= ONLINE_WAIT_NOTICE_MS) {
                this.onlinePanel.hide();
            }

            this.onlineWaitTime = 0;

            this.stepAccumulator -= SIMULATION_STEP_MS;
            this.advanceFrame(commands, SIMULATION_STEP_MS);

            session.finishFrame(() => this.getStateHash());
        }
    }

    // Resumo do estado, comparado entre as duas máquinas.
    getStateHash() {
        return hashString(JSON.stringify(this.saveState()));
    }

    // Estado completo da simulação: lutadores, câmera e
    // fim de luta. Não inclui o visual nem o modo de teste.
    saveState() {
        return {
            frame: this.frame,
            fighters: this.fighters.map(
                fighter => fighter.getState()
            ),
            camera: this.cameraController.getState(),
            isFightOver: this.isFightOver,
            winnerIndex: this.fighters.indexOf(this.winner),
            loserIndex: this.fighters.indexOf(this.loser)
        };
    }

    loadState(state) {
        this.frame = state.frame;

        state.fighters.forEach((fighterState, index) => {
            this.fighters[index].setState(fighterState);
        });

        this.cameraController.setState(state.camera);

        this.isFightOver = state.isFightOver;
        this.winner = this.fighters[state.winnerIndex] ?? null;
        this.loser = this.fighters[state.loserIndex] ?? null;
    }

    // Comandos que cada lutador recebe neste passo.
    // null = lutador sem controle (o boneco de teste).
    // No online, cada índice virá do teclado local ou da rede.
    getPlayerCommands(localCommands) {
        return this.fighters.map((fighter, index) =>
            index === this.playerIndex ? localCommands : null
        );
    }

    // Um passo fixo da luta. delta é sempre SIMULATION_STEP_MS.
    simulateStep(delta) {
        const localCommands = this.inputController.read();

        // TESTE: F2 salva a luta, F10 volta para o ponto salvo.
        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.saveState
            )
        ) {
            this.debugSavedState = this.saveState();

            console.log(
                `[TESTE] Luta salva no frame ${this.frame}.`
            );
        }

        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.loadState
            ) &&
            this.debugSavedState
        ) {
            this.loadState(this.debugSavedState);

            console.log(
                `[TESTE] Luta restaurada no frame ${this.frame}.`
            );
        }

        // TESTE: aplicar hitstun no lutador controlado com F6.
        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.applyHitstun
            )
        ) {
            const fighter = this.fighters[this.playerIndex];

            fighter.hitstunController.start();

            console.log(
                `[TESTE] Hitstun aplicado em ${fighter.name}`,
                {
                    state: fighter.state,
                    grounded: fighter.movement.isGrounded
                }
            );
        }

        // TESTE: F7 faz o lutador não controlado dar um soco
        // pesado no jogador (serve para testar a defesa
        // andando para trás com qualquer personagem).
        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.attackTim
            )
        ) {
            const attacker = this.fighters[1 - this.playerIndex];
            const target = this.fighters[this.playerIndex];

            const started =
                attacker.attackController.startAttack(
                    attacker.attacks.ground.heavyPunch
                );

            console.log(
                started
                    ? `[TESTE] ${attacker.name} iniciou o Soco Pesado.`
                    : `[TESTE] ${attacker.name} não pôde iniciar o ataque.`,
                {
                    state: attacker.state,
                    target: target.name
                }
            );
        }

        // TESTE: iniciar simultaneamente os socos pesados.
        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.simultaneousAttack
            )
        ) {
            const [tim, sidney] = this.fighters;

            const timStarted = tim.attackController.startAttack(
                tim.attacks.ground.heavyPunch
            );

            const sidneyStarted = sidney.attackController.startAttack(
                sidney.attacks.ground.heavyPunch
            );

            console.log("[TESTE DE TRADE]", {
                timStarted,
                sidneyStarted,
                timState: tim.state,
                sidneyState: sidney.state,
                distance: Math.abs(tim.x - sidney.x)
            });
        }

        // TESTE: TAB troca o lutador controlado.
        if (
            Phaser.Input.Keyboard.JustDown(
                this.debugKeys.switchFighter
            )
        ) {
            this.switchPlayer();
        }

        this.updateDummyGuard();

        const playerCommands = this.getPlayerCommands(
            localCommands
        );

        this.advanceFrame(playerCommands, delta);
    }

    // Avança a luta um frame a partir dos comandos de cada
    // lutador. Só depende do estado salvo por saveState()
    // e dos comandos: com os mesmos dados, o resultado é
    // sempre o mesmo. É o que o online vai repetir.
    advanceFrame(playerCommands, delta) {
        this.frame++;

        for (let i = 0; i < this.fighters.length; i++) {
            if (!playerCommands[i]) continue;

            this.fighterControllers[i].handleCommands(
                playerCommands[i],
                delta
            );
        }

        // Atualização da física.
        for (const fighter of this.fighters) {
            fighter.movement.update(delta);
        }

        // Resolução das colisões físicas.
        const movements = this.collisionSystem.resolve(
            this.fighters
        );

        const cameraMovement =
            this.cameraController.getCameraMovement(
                delta,
                movements[0].deltaX,
                movements[1].deltaX
            );

        const visibleBounds =
            this.cameraController.getVisibleBounds(
                cameraMovement
            );

        this.collisionSystem.clampToVisibleBounds(
            this.fighters,
            movements,
            visibleBounds
        );

        // Aplicação dos deslocamentos.
        for (let i = 0; i < this.fighters.length; i++) {
            this.fighters[i].movement.applyMovement(
                movements[i].deltaX,
                movements[i].deltaY
            );
        }

        // Câmera.
        this.cameraController.applyCameraMovement(
            cameraMovement
        );

        const verticalOffset =
            this.cameraController.getVerticalCameraMovement(delta);

        this.cameraController.camera.scrollY = -verticalOffset;

        // Orientação dos lutadores.
        this.updateFighterFacing();

        // Atualização dos ciclos de ataque.
        for (const controller of this.fighterControllers) {
            controller.updateAttack(delta);
        }

        // Detecção e aplicação dos golpes.
        this.attackSystem.update(this.fighters);

        // Verificação de derrota.
        this.checkFightEnd();

        // Atualização do hitstun.
        for (const controller of this.fighterControllers) {
            controller.updateHitstun(delta);
        }

        // Atualização do blockstun.
        for (const controller of this.fighterControllers) {
            controller.updateBlock(delta);
        }

        // Atualização das animações de todos os lutadores.
        for (const controller of this.fighterControllers) {
            controller.updateAnimation(delta);
        }
    }
}
