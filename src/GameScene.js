class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        const colors = ['blue', 'green', 'pink', 'purple', 'red', 'yellow'];
        const shapes = ['circle', 'rhombus', 'square'];
        colors.forEach(color => {
            shapes.forEach(shape => {
                this.load.image(`${color}_${shape}`, `assets/${color}_body_${shape}.png`);
            });
        });
        this.load.image('smile', 'assets/face_smile_open_eye.png');
        this.load.image('frown', 'assets/face_frown_open_eye.png');
        this.load.image('grimace', 'assets/face_grimace_open_eye.png');
    }

    create() {
        this.COLORS = ['blue', 'green', 'pink', 'purple', 'red', 'yellow'];
        this.SHAPES = ['circle', 'rhombus', 'square'];
        this.EXPRESSIONS = ['smile', 'frown', 'grimace'];
        this.FACE_SCALE = 0.55;
        this.MINI_SCALE = 0.3;
        this.SEQUENCE_LENGTH = 3;

        this.score = 0;
        this.sequenceIndex = 0;
        this.timeLeft = 60;
        this.isGameOver = false;
        this.isProcessing = false;
        this.scatteredFaces = [];
        this.targetSequence = [];

        this.setupUI();
        this.startNewRound();

        this.timerEvent = this.time.addEvent({
            delay: 1000,
            callback: this.tick,
            callbackScope: this,
            loop: true
        });
    }

    tick() {
        if (this.isGameOver) return;
        this.timeLeft--;
        this.timerText.setText(`Time: ${this.timeLeft}`);
        if (this.timeLeft <= 10) {
            this.timerText.setColor('#ff4444');
        }
        if (this.timeLeft <= 0) {
            this.showGameOver();
        }
    }

    setupUI() {
        this.add.rectangle(400, 55, 800, 110, 0xf5f5f5).setDepth(10);
        this.add.rectangle(400, 110, 800, 2, 0xdddddd).setDepth(10);

        this.add.text(20, 8, 'FACE CLICKER', {
            fontSize: '20px',
            fontFamily: 'Arial Black, Arial',
            color: '#555555'
        }).setDepth(11);

        this.scoreText = this.add.text(20, 36, 'Score: 0', {
            fontSize: '22px',
            fontFamily: 'Arial',
            color: '#333333'
        }).setDepth(11);

        this.timerText = this.add.text(780, 36, 'Time: 60', {
            fontSize: '22px',
            fontFamily: 'Arial',
            color: '#333333'
        }).setOrigin(1, 0).setDepth(11);

        this.add.text(400, 78, 'Click in order:', {
            fontSize: '14px',
            fontFamily: 'Arial',
            color: '#999999'
        }).setOrigin(0.5).setDepth(11);

        this.targetGroup = this.add.container(400, 48).setDepth(12);

        this.redFlash = this.add.rectangle(400, 300, 800, 600, 0xff0000, 0)
            .setDepth(50);
    }

    startNewRound() {
        this.sequenceIndex = 0;
        this.isProcessing = false;
        this.clearScatteredFaces();
        this.generateTargetSequence();
        this.spawnAllFaces();
        this.renderTargetDisplay();
    }

    generateTargetSequence() {
        this.targetSequence = [];
        const used = new Set();
        for (let i = 0; i < this.SEQUENCE_LENGTH; i++) {
            let face;
            do {
                face = {
                    color: Phaser.Utils.Array.GetRandom(this.COLORS),
                    shape: Phaser.Utils.Array.GetRandom(this.SHAPES),
                    expression: Phaser.Utils.Array.GetRandom(this.EXPRESSIONS)
                };
            } while (used.has(this.faceKey(face)));
            used.add(this.faceKey(face));
            this.targetSequence.push(face);
        }
    }

    faceKey(f) {
        return `${f.color}_${f.shape}_${f.expression}`;
    }

    clearScatteredFaces() {
        this.scatteredFaces.forEach(c => c.destroy());
        this.scatteredFaces = [];
    }

    spawnAllFaces() {
        const all = [...this.targetSequence];
        const used = new Set(this.targetSequence.map(f => this.faceKey(f)));

        const numExtra = Phaser.Math.Between(5, 8);
        for (let i = 0; i < numExtra; i++) {
            let face, tries = 0;
            do {
                face = {
                    color: Phaser.Utils.Array.GetRandom(this.COLORS),
                    shape: Phaser.Utils.Array.GetRandom(this.SHAPES),
                    expression: Phaser.Utils.Array.GetRandom(this.EXPRESSIONS)
                };
                tries++;
            } while (used.has(this.faceKey(face)) && tries < 100);
            if (tries < 100) {
                used.add(this.faceKey(face));
                all.push(face);
            }
        }

        Phaser.Utils.Array.Shuffle(all);

        const positions = this.getPositions(all.length);

        all.forEach((faceData, i) => {
            const container = this.buildFaceCharacter(
                faceData, positions[i].x, positions[i].y, this.FACE_SCALE
            );

            const tIdx = this.targetSequence.findIndex(t =>
                t.color === faceData.color &&
                t.shape === faceData.shape &&
                t.expression === faceData.expression
            );
            container.faceData = faceData;
            container.targetIndex = tIdx;

            container.setInteractive({ useHandCursor: true });
            container.on('pointerdown', () => this.handleClick(container));

            container.setScale(0);
            this.tweens.add({
                targets: container,
                scaleX: 1,
                scaleY: 1,
                duration: 300,
                delay: i * 40,
                ease: 'Back.easeOut'
            });

            this.scatteredFaces.push(container);
        });
    }

    buildFaceCharacter(data, x, y, scale) {
        const body = this.add.image(0, 0, `${data.color}_${data.shape}`).setScale(scale);
        const face = this.add.image(0, 0, `${data.expression}`).setScale(scale);
        const container = this.add.container(x, y, [body, face]);
        container.setSize(body.displayWidth, body.displayHeight);
        return container;
    }

    getPositions(count) {
        const positions = [];
        const padding = 70;
        const minX = padding;
        const maxX = 800 - padding;
        const minY = 150;
        const maxY = 560 - padding;
        const minDist = 110;

        for (let i = 0; i < count; i++) {
            let x, y, ok, tries = 0;
            do {
                x = Phaser.Math.Between(minX, maxX);
                y = Phaser.Math.Between(minY, maxY);
                ok = positions.every(p =>
                    Phaser.Math.Distance.Between(p.x, p.y, x, y) >= minDist
                );
                tries++;
            } while (!ok && tries < 300);
            positions.push({ x, y });
        }
        return positions;
    }

    renderTargetDisplay() {
        this.targetGroup.removeAll(true);
        const gap = 140;
        const startX = -(this.SEQUENCE_LENGTH - 1) * gap / 2;

        this.targetSequence.forEach((face, i) => {
            const x = startX + i * gap;
            const isCurrent = (i === this.sequenceIndex);
            const isDone = (i < this.sequenceIndex);

            const bgColor = isCurrent ? 0xd4edda : isDone ? 0xc3e6cb : 0xe8e8e8;
            const borderColor = isCurrent ? 0x28a745 : isDone ? 0x28a745 : 0xcccccc;
            const card = this.add.rectangle(x, 0, 105, 100, bgColor)
                .setStrokeStyle(3, borderColor);

            const body = this.add.image(x, 0, `${face.color}_${face.shape}`)
                .setScale(this.MINI_SCALE);
            const faceImg = this.add.image(x, 0, `${face.expression}`)
                .setScale(this.MINI_SCALE);

            const arrowColor = isCurrent ? '#28a745' : '#cccccc';
            const arrow = this.add.text(x, -56, '▼', {
                fontSize: '18px',
                color: arrowColor
            }).setOrigin(0.5);

            const stepColor = isDone ? '#28a745' : isCurrent ? '#28a745' : '#999999';
            const step = this.add.text(x, 55, `${i + 1}`, {
                fontSize: '14px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: stepColor
            }).setOrigin(0.5);

            this.targetGroup.add(card);
            this.targetGroup.add(body);
            this.targetGroup.add(faceImg);
            this.targetGroup.add(arrow);
            this.targetGroup.add(step);

            if (isDone) {
                const check = this.add.text(x + 38, -38, '✓', {
                    fontSize: '20px',
                    color: '#28a745',
                    fontStyle: 'bold'
                }).setOrigin(0.5);
                this.targetGroup.add(check);
            }
        });
    }

    handleClick(container) {
        if (this.isGameOver || this.isProcessing) return;

        const target = this.targetSequence[this.sequenceIndex];
        const clicked = container.faceData;

        if (clicked.color === target.color &&
            clicked.shape === target.shape &&
            clicked.expression === target.expression) {
            this.onCorrect(container);
        } else {
            this.onWrong();
        }
    }

    onCorrect(container) {
        this.isProcessing = true;

        container.each(child => {
            if (child.type === 'Image') {
                child.setTint(0x88ff88);
            }
        });

        this.tweens.add({
            targets: container,
            scaleX: 1.4,
            scaleY: 1.4,
            alpha: 0,
            duration: 400,
            ease: 'Power2',
            onComplete: () => {
                container.destroy();
                this.scatteredFaces = this.scatteredFaces.filter(f => f !== container);
            }
        });

        const label = this.sequenceIndex === this.SEQUENCE_LENGTH - 1 ? '+10' : '✓';
        const floatText = this.add.text(container.x, container.y - 30, label, {
            fontSize: '24px',
            fontFamily: 'Arial',
            fontStyle: 'bold',
            color: '#28a745'
        }).setOrigin(0.5).setDepth(30);
        this.tweens.add({
            targets: floatText,
            y: floatText.y - 50,
            alpha: 0,
            duration: 700,
            ease: 'Power2',
            onComplete: () => floatText.destroy()
        });

        this.sequenceIndex++;
        this.renderTargetDisplay();

        if (this.sequenceIndex >= this.SEQUENCE_LENGTH) {
            this.score += 10;
            this.scoreText.setText(`Score: ${this.score}`);
            this.time.delayedCall(600, () => {
                if (!this.isGameOver) this.startNewRound();
            });
        } else {
            this.isProcessing = false;
        }
    }

    onWrong() {
        this.cameras.main.shake(200, 0.01);

        this.redFlash.setAlpha(0.3);
        this.tweens.add({
            targets: this.redFlash,
            alpha: 0,
            duration: 350,
            ease: 'Power2'
        });

        this.sequenceIndex = 0;
        this.clearScatteredFaces();
        this.spawnAllFaces();
        this.renderTargetDisplay();
    }

    showGameOver() {
        this.isGameOver = true;
        this.timerEvent.remove();
        this.isProcessing = true;

        const overlay = this.add.rectangle(400, 300, 800, 600, 0x000000, 0)
            .setDepth(100);
        this.tweens.add({
            targets: overlay,
            fillAlpha: 0.75,
            duration: 500
        });

        const title = this.add.text(400, 190, "Time's Up!", {
            fontSize: '52px',
            fontFamily: 'Arial Black, Arial',
            color: '#ffffff'
        }).setOrigin(0.5).setDepth(101).setAlpha(0);
        this.tweens.add({
            targets: title,
            alpha: 1,
            y: 200,
            duration: 600,
            delay: 300,
            ease: 'Power2'
        });

        const scoreLabel = this.add.text(400, 280, `Final Score: ${this.score}`, {
            fontSize: '36px',
            fontFamily: 'Arial',
            color: '#ffdd44'
        }).setOrigin(0.5).setDepth(101).setAlpha(0);
        this.tweens.add({
            targets: scoreLabel,
            alpha: 1,
            duration: 400,
            delay: 600
        });

        const rounds = this.score / 10;
        const roundsLabel = this.add.text(400, 330, `Sequences Completed: ${rounds}`, {
            fontSize: '20px',
            fontFamily: 'Arial',
            color: '#aaaaaa'
        }).setOrigin(0.5).setDepth(101).setAlpha(0);
        this.tweens.add({
            targets: roundsLabel,
            alpha: 1,
            duration: 400,
            delay: 700
        });

        const btnBg = this.add.rectangle(400, 410, 220, 60, 0x28a745)
            .setDepth(101).setAlpha(0).setInteractive({ useHandCursor: true });
        const btnText = this.add.text(400, 410, 'Play Again', {
            fontSize: '26px',
            fontFamily: 'Arial',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(102).setAlpha(0);

        this.tweens.add({
            targets: [btnBg, btnText],
            alpha: 1,
            duration: 400,
            delay: 900
        });

        btnBg.on('pointerover', () => btnBg.setFillStyle(0x34c759));
        btnBg.on('pointerout', () => btnBg.setFillStyle(0x28a745));
        btnBg.on('pointerdown', () => this.scene.restart());
    }
}
