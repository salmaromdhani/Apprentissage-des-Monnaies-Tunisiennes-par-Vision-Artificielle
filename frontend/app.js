// ============================================
// CONFIGURATION
// ============================================

const DEFAULT_CHALLENGES = [
    { coin_type: '5 dinars', name_ar: '5 دنانير', description_ar:'ورقة نقدية خضراء اللون، أو قطعة كبيرة اطارها ذهبي اللون' },
    { coin_type: '1 dinar', name_ar: 'دينار واحد', description_ar: 'قطعة فضية كبيرة الحجم - مهمة جداً!' },
    { coin_type: '20 dinars', name_ar: '20 دينار', description_ar:' ورقة نقدية ثمينة لونها احمر' },
];

const CONFIG = {
    modelPath: './best.onnx',
    confidenceThreshold: 0.70,  
    inputSize: 640,
    apiEndpoint: 'http://localhost:3000/api',
    mqtt: {
        broker: 'wss://94f211c2a1914fab8ff0bec3abfa5575.s1.eu.hivemq.cloud:8884/mqtt',
        topic: 'iot/salma/detection',
        username: 'salmaromdhani',
        password: 'Salmaiot5',
    },
    frameSkip: 1,  
    bufferSize: 5,
    minConfirmations: 3,
    stableTime: 1000,
    debugMode: true,
};

// ============================================
// VARIABLES GLOBALES
// ============================================

let session = null;
let video = null;
let canvas = null;
let ctx = null;
let stream = null;
let detecting = false;
let challenges = [];
let currentChallengeIndex = 0;
let currentChallengeId = null;
let successCount = 0;
let attemptCount = 1;
let mqttClient = null;
let backendConnected = false;

let detectionBuffer = [];
let currentStableDetection = null;
let stableDetectionStart = 0;
let frameCounter = 0;
let lastDetectionBox = null;
let validationReady = false;

const CLASS_NAMES = {
    0: '1 dinar',
    1: '10 dinars',
    2: '10 millimes',
    3: '100 millimes',
    4: '2 dinars',
    5: '20 dinars',
    6: '20 millimes',
    7: '200 millimes',
    8: '5 dinars',
    9: '50 dinars',
    10: '50 millimes',
    11: '500 millimes',
};

const COIN_EMOJIS = {
    '1 dinar': '⚪️',
    '2 dinars': '⚪️',
    '5 dinars': '💵',
    '10 dinars': '💶',
    '20 dinars': '💴',
    '50 dinars': '💵',

    '10 millimes': '🟠',
    '20 millimes': '🟠',
    '50 millimes': '🟠',
    '100 millimes': '🟡',
    '200 millimes': '🟡',
    '500 millimes': '⚪️',
};


const COIN_NAMES_AR = {
    '1 dinar': 'دينار واحد',
    '2 dinars': 'ديناران',
    '5 dinars': '5 دنانير',
    '10 dinars': '10 دنانير',
    '20 dinars': '20 دينار',
    '50 dinars': '50 دينار',

    '10 millimes': '10 مليم',
    '20 millimes': '20 مليم',
    '50 millimes': '50 مليم',
    '100 millimes': '100 مليم',
    '200 millimes': '200 مليم',
    '500 millimes': '500 مليم',
};


// ============================================
// UTILITAIRES
// ============================================

function createConfetti() {
    const colors = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff'];
    for (let i = 0; i < 50; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.style.position = 'fixed';
            confetti.style.width = '10px';
            confetti.style.height = '10px';
            confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.left = Math.random() * 100 + '%';
            confetti.style.top = '-10px';
            confetti.style.animation = 'confetti-fall 3s linear';
            confetti.style.zIndex = '9999';
            document.body.appendChild(confetti);
            setTimeout(() => confetti.remove(), 3000);
        }, i * 30);
    }
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// ============================================
// GESTION DES DÉFIS
// ============================================

function loadCurrentChallenge() {
    if (currentChallengeIndex >= challenges.length) {
        currentChallengeIndex = 0;
        shuffleArray(challenges);
    }

    const challenge = challenges[currentChallengeIndex];
    currentChallengeId = challenge.id || null;

    document.getElementById('targetCoinEmoji').textContent = COIN_EMOJIS[challenge.coin_type];
    document.getElementById('targetCoinName').textContent = challenge.name_ar;
    document.getElementById('targetCoinDesc').textContent = challenge.description_ar;
}

function nextChallenge() {
    currentChallengeIndex++;
    attemptCount = 1;
    document.getElementById('currentTry').textContent = attemptCount;
    loadCurrentChallenge();
    document.getElementById('result').classList.remove('show');
    document.getElementById('nextBtn').style.display = 'none';

    resetDetectionState();
}

function resetDetectionState() {
    detectionBuffer = [];
    currentStableDetection = null;
    stableDetectionStart = 0;
    validationReady = false;
    document.getElementById('validateBtn').style.display = 'none';
    updateIndicator('searching');
}

// ============================================
// CONNEXION BACKEND
// ============================================

async function connectBackend() {
    try {
        const response = await fetch(`${CONFIG.apiEndpoint}/challenges`);
        if (response.ok) {
            const data = await response.json();
            challenges = data.length > 0 ? data : DEFAULT_CHALLENGES;
            backendConnected = true;
            console.log('✅ Backend connecté - Défis chargés:', challenges.length);
        } else {
            throw new Error('Backend non accessible');
        }
    } catch (error) {
        console.warn('⚠️ Backend non accessible, utilisation des défis par défaut');
        challenges = [...DEFAULT_CHALLENGES];
        backendConnected = false;
    }
}

// ============================================
// CONNEXION MQTT
// ============================================

function connectMQTT() {
    return new Promise((resolve) => {
        try {
            const options = {
                username: CONFIG.mqtt.username,
                password: CONFIG.mqtt.password,
                reconnectPeriod: 5000,
                clientId: 'coin_detector_' + Math.random().toString(16).substr(2, 8)
            };

            mqttClient = mqtt.connect(CONFIG.mqtt.broker, options);

            mqttClient.on('connect', () => {
                console.log('✅ MQTT connecté à HiveMQ');
                resolve();
            });

            mqttClient.on('error', (error) => {
                console.error('❌ Erreur MQTT:', error);
                resolve();
            });

            mqttClient.on('close', () => {
            });

        } catch (error) {
            console.error('❌ Erreur initialisation MQTT:', error);
            resolve();
        }
    });
}

function publishMQTT(data) {
    if (mqttClient && mqttClient.connected) {
        const message = JSON.stringify({
            timestamp: new Date().toISOString(),
            detected: data.detected,
            confidence: data.confidence,
            success: data.success,
            challenge: challenges[currentChallengeIndex]?.name_ar || 'Unknown',
            attempt: attemptCount
        });

        mqttClient.publish(CONFIG.mqtt.topic, message, { qos: 1 });
        console.log('📤 Message MQTT envoyé:', message);
    } else {
        console.warn('⚠️ MQTT non connecté, impossible d\'envoyer');
    }
}

// ============================================
// SAUVEGARDE BACKEND
// ============================================

async function saveDetection(detected, confidence, success) {
    if (!backendConnected) {
        console.log('⚠️ Backend non connecté, pas de sauvegarde');
        return;
    }

    try {
        const response = await fetch(`${CONFIG.apiEndpoint}/detections`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                challenge_id: currentChallengeId,
                detected_coin: detected,
                confidence: confidence,
                success: success,
                attempt_number: attemptCount
            })
        });

        if (response.ok) {
            console.log('✅ Détection sauvegardée');
        }
    } catch (error) {
        console.error('❌ Erreur sauvegarde:', error);
    }
}



// ============================================
// INDICATEUR DE DÉTECTION
// ============================================

function updateIndicator(state, detectedCoin = null) {
    const indicator = document.getElementById('detectionIndicator');
    const icon = document.getElementById('indicatorIcon');
    const text = document.getElementById('indicatorText');
    const status = document.getElementById('indicatorStatus');

    if (!indicator || !icon || !text || !status) return;

    indicator.classList.remove('detecting', 'correct', 'incorrect');

    const targetCoin = challenges[currentChallengeIndex].coin_type;

    switch (state) {
        case 'searching':
            icon.textContent = '🔍';
            text.textContent = 'ابحث عن القطعة...';
            status.textContent = '';
            break;

        case 'detecting':
            indicator.classList.add('detecting');
            icon.textContent = '👀';
            text.textContent = 'جاري الفحص...';
            if (detectedCoin) {
                const coinName = COIN_NAMES_AR[detectedCoin.class];
                status.textContent = `تم اكتشاف: ${coinName}`;
            }
            break;

        case 'stable-correct':
            indicator.classList.add('correct');
            icon.textContent = '✓';
            const correctName = COIN_NAMES_AR[detectedCoin.class];
            text.textContent = `رائع! وجدت ${correctName}`;
            status.textContent = 'اضغط "تأكيد" للمتابعة';
            break;

        case 'stable-incorrect':
            indicator.classList.add('incorrect');
            icon.textContent = '✗';
            const incorrectName = COIN_NAMES_AR[detectedCoin.class];
            const targetName = COIN_NAMES_AR[targetCoin];
            text.textContent = `خطأ! هذه ${incorrectName}`;
            status.textContent = `نحن نبحث عن ${targetName}`;
            break;
    }
}

// ============================================
// STABILISATION DES DÉTECTIONS
// ============================================

function getStableClass() {
    if (detectionBuffer.length < CONFIG.minConfirmations) {
        return null;
    }

    const classCounts = {};
    detectionBuffer.forEach(det => {
        if (det && det.class) {
            classCounts[det.class] = (classCounts[det.class] || 0) + 1;
        }
    });

    let mostFrequentClass = null;
    let maxCount = 0;

    for (const [cls, count] of Object.entries(classCounts)) {
        if (count >= CONFIG.minConfirmations && count > maxCount) {
            mostFrequentClass = cls;
            maxCount = count;
        }
    }

    return mostFrequentClass;
}

function checkStableDetection() {
    const stableClass = getStableClass();

    if (!stableClass) {
        currentStableDetection = null;
        stableDetectionStart = 0;
        validationReady = false;
        const validateBtn = document.getElementById('validateBtn');
        if (validateBtn) validateBtn.style.display = 'none';
        updateIndicator('detecting', lastDetectionBox);
        return;
    }

    if (stableClass !== currentStableDetection) {
        console.log(`🎯 Nouvelle classe stable détectée: ${stableClass}`);
        currentStableDetection = stableClass;
        stableDetectionStart = Date.now();
        validationReady = false;
        const validateBtn = document.getElementById('validateBtn');
        if (validateBtn) validateBtn.style.display = 'none';
        updateIndicator('detecting', lastDetectionBox);
    } else {
        const stableTime = Date.now() - stableDetectionStart;

        if (stableTime >= CONFIG.stableTime && !validationReady) {
            console.log(`✅ Classe ${stableClass} stable pendant ${stableTime}ms`);
            validationReady = true;
            const targetCoin = challenges[currentChallengeIndex].coin_type;
            const isCorrect = stableClass === targetCoin;

            if (isCorrect) {
                console.log('✓ CORRECT! Affichage du bouton de validation');
                updateIndicator('stable-correct', lastDetectionBox);
                const validateBtn = document.getElementById('validateBtn');
                if (validateBtn) validateBtn.style.display = 'inline-block';
            } else {
                console.log(`✗ INCORRECT! Détecté: ${stableClass}, Attendu: ${targetCoin}`);
                updateIndicator('stable-incorrect', lastDetectionBox);
                setTimeout(() => {
                    resetDetectionState();
                    updateIndicator('searching');
                }, 3000);
            }
        }
    }
}

// ============================================
// VALIDATION MANUELLE
// ============================================

function validateDetection() {
    console.log('🖱️ Bouton de validation cliqué');

    if (!validationReady || !currentStableDetection) {
        console.warn('⚠️ Validation impossible: pas de détection stable');
        return;
    }

    const targetCoin = challenges[currentChallengeIndex].coin_type;
    const isCorrect = currentStableDetection === targetCoin;

    console.log(`Validation: ${currentStableDetection} === ${targetCoin} ? ${isCorrect}`);

    if (isCorrect) {
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = '🎉 أحسنت! إجابة صحيحة! 🎊';
        resultDiv.className = 'result success show';

        detecting = false;
        successCount++;
        document.getElementById('successScore').textContent = successCount;
        document.getElementById('nextBtn').style.display = 'inline-block';
        document.getElementById('validateBtn').style.display = 'none';

        createConfetti();

        console.log('📤 Envoi MQTT et sauvegarde...');

        publishMQTT({
            detected: currentStableDetection,
            confidence: lastDetectionBox ? lastDetectionBox.confidence : 0,
            success: true
        });

        saveDetection(
            currentStableDetection,
            lastDetectionBox ? lastDetectionBox.confidence : 0,
            true
        );

        setTimeout(() => {
            stopDetection();
        }, 2000);
    }
}

// ============================================
// INITIALISATION
// ============================================

async function init() {

    try {
        updateStatus('جاري الاتصال بالخوادم... 🌐', 'loading');

        await Promise.all([
            connectBackend(),
            connectMQTT()
        ]);

        shuffleArray(challenges);
        loadCurrentChallenge();

        updateStatus('جاري تحميل النموذج... 🤖', 'loading');

        console.log('🔄 Chargement du modèle ONNX depuis:', CONFIG.modelPath);
        session = await ort.InferenceSession.create(CONFIG.modelPath);

        console.log('✅ Modèle ONNX chargé avec succès!');
        console.log('📊 Nom des entrées:', session.inputNames);
        console.log('📊 Nom des sorties:', session.outputNames);

        video = document.getElementById('video');
        canvas = document.getElementById('canvas');
        ctx = canvas.getContext('2d');

        if (CONFIG.debugMode) {
            const debugPanel = document.getElementById('debugPanel');
            if (debugPanel) debugPanel.style.display = 'block';
        }

        updateStatus('جاهز! اضغط "ابدأ اللعب" 🎮', 'ready');
        document.getElementById('startBtn').disabled = false;
    } catch (error) {
        console.error('❌ Erreur d\'initialisation:', error);
        updateStatus('خطأ: ' + error.message, 'loading');
    }
}

// ============================================
// DÉMARRAGE/ARRÊT DÉTECTION
// ============================================

async function startDetection() {
    console.log('📷 Démarrage de la détection...');

    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: 640, height: 480 }
        });
        video.srcObject = stream;

        document.getElementById('videoContainer').style.display = 'block';
        const videoWrapper = document.getElementById('videoWrapper');
        if (videoWrapper) videoWrapper.style.display = 'block';

        document.getElementById('startBtn').style.display = 'none';
        document.getElementById('stopBtn').style.display = 'inline-block';
        document.getElementById('result').classList.remove('show');

        resetDetectionState();
        frameCounter = 0;

        video.addEventListener('loadeddata', () => {
            console.log('✅ Vidéo chargée, dimensions:', video.videoWidth, 'x', video.videoHeight);
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            detecting = true;
            updateStatus('جاري البحث... 🔍', 'detecting');
            updateIndicator('searching');
            detectFrame();
        }, { once: true });
    } catch (error) {
        console.error('❌ Erreur caméra:', error);
        alert('لا يمكن الوصول إلى الكاميرا: ' + error.message);
    }
}

function stopDetection() {
    console.log('⏹️ Arrêt de la détection');
    detecting = false;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
    document.getElementById('videoContainer').style.display = 'none';
    const videoWrapper = document.getElementById('videoWrapper');
    if (videoWrapper) videoWrapper.style.display = 'none';

    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('stopBtn').style.display = 'none';
    const validateBtn = document.getElementById('validateBtn');
    if (validateBtn) validateBtn.style.display = 'none';

    updateStatus('جاهز! اضغط "ابدأ اللعب" 🎮', 'ready');

    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ============================================
// DÉTECTION
// ============================================

async function detectFrame() {
    if (!detecting) return;

    frameCounter++;

    if (frameCounter % (CONFIG.frameSkip + 1) !== 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (lastDetectionBox) {
            drawBox(lastDetectionBox);
        }
        requestAnimationFrame(detectFrame);
        return;
    }

    try {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = CONFIG.inputSize;
        tempCanvas.height = CONFIG.inputSize;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(video, 0, 0, CONFIG.inputSize, CONFIG.inputSize);

        const imageData = tempCtx.getImageData(0, 0, CONFIG.inputSize, CONFIG.inputSize);
        const input = new Float32Array(3 * CONFIG.inputSize * CONFIG.inputSize);

        for (let i = 0; i < CONFIG.inputSize * CONFIG.inputSize; i++) {
            input[i] = imageData.data[i * 4] / 255.0;
            input[CONFIG.inputSize * CONFIG.inputSize + i] = imageData.data[i * 4 + 1] / 255.0;
            input[2 * CONFIG.inputSize * CONFIG.inputSize + i] = imageData.data[i * 4 + 2] / 255.0;
        }

        const tensor = new ort.Tensor('float32', input, [1, 3, CONFIG.inputSize, CONFIG.inputSize]);
        const feeds = {};
        feeds[session.inputNames[0]] = tensor;
        const results = await session.run(feeds);
        const output = results[session.outputNames[0]];

        if (frameCounter === 10) {
            console.log('📊 INFO MODÈLE:');
            console.log('  - Shape sortie:', output.dims);
            console.log('  - Type:', output.type);
            console.log('  - Taille données:', output.data.length);
            console.log('  - Premiers éléments:', Array.from(output.data.slice(0, 20)));
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const detectedCoin = parseDetections(output.data, output.dims);

        if (CONFIG.debugMode) {
            const debugInfo = document.getElementById('debugInfo');
            if (debugInfo) {
                debugInfo.innerHTML = `
                    Frame: ${frameCounter}<br>
                    Buffer: ${detectionBuffer.length}/${CONFIG.bufferSize}<br>
                    Détection: ${detectedCoin ? detectedCoin.class + ' (' + (detectedCoin.confidence * 100).toFixed(1) + '%)' : 'Aucune'}<br>
                    Stable: ${currentStableDetection || 'Non'}<br>
                    Temps stable: ${currentStableDetection ? ((Date.now() - stableDetectionStart) / 1000).toFixed(1) + 's' : '-'}<br>
                    Validation: ${validationReady ? 'Prête ✓' : 'Non'}
                `;
            }
        }

        if (detectedCoin) {
            drawBox(detectedCoin);
            lastDetectionBox = detectedCoin;

            detectionBuffer.push(detectedCoin);
            if (detectionBuffer.length > CONFIG.bufferSize) {
                detectionBuffer.shift();
            }

            checkStableDetection();
        } else {
            lastDetectionBox = null;
        }

    } catch (error) {
        console.error('❌ Erreur dans detectFrame:', error);
    }

    requestAnimationFrame(detectFrame);
}

// ============================================
// PARSING DÉTECTIONS
// ============================================
function parseDetections(output, dims) {
    const [batch, features, numBoxes] = dims;
    const numClasses = features - 4;

    let best = null;
    let bestScore = 0;

    for (let i = 0; i < numBoxes; i++) {
        const cx = output[i];
        const cy = output[numBoxes + i];
        const w = output[2 * numBoxes + i];
        const h = output[3 * numBoxes + i];

        let maxScore = 0;
        let classId = -1;

        for (let c = 0; c < numClasses; c++) {
            const score = output[(4 + c) * numBoxes + i];
            if (score > maxScore) {
                maxScore = score;
                classId = c;
            }
        }

        if (maxScore > CONFIG.confidenceThreshold && maxScore > bestScore) {
            bestScore = maxScore;

            best = {
                x: cx * canvas.width,
                y: cy * canvas.height,
                width: w * canvas.width,
                height: h * canvas.height,
                confidence: maxScore,
                class: CLASS_NAMES[classId]
            };
        }
    }

    return best;
}


// ============================================
// DESSIN DU CADRE
// ============================================

function drawBox(detection) {
    const targetCoin = challenges[currentChallengeIndex].coin_type;
    const isCorrect = detection.class === targetCoin;

    const boxColor = isCorrect ? '#00FF00' : '#FF0000';

    ctx.strokeStyle = boxColor;
    ctx.lineWidth = 5;
    ctx.strokeRect(
        detection.x - detection.width / 2,
        detection.y - detection.height / 2,
        detection.width,
        detection.height
    );

    const coinName = COIN_NAMES_AR[detection.class] || detection.class;
    const text = `${coinName} (${(detection.confidence * 100).toFixed(0)}%)`;
    const textX = detection.x - detection.width / 2;
    const textY = detection.y - detection.height / 2 - 15;

    ctx.font = 'bold 24px Tajawal';
    const textWidth = ctx.measureText(text).width;

    ctx.fillStyle = isCorrect ? 'rgba(0, 255, 0, 0.9)' : 'rgba(255, 0, 0, 0.9)';
    ctx.fillRect(textX - 5, textY - 30, textWidth + 10, 40);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, textX, textY);

    if (isCorrect) {
        ctx.fillStyle = '#00FF00';
        ctx.font = 'bold 40px Arial';
        ctx.fillText('✓', detection.x + detection.width / 2 - 30, detection.y - detection.height / 2 + 40);
    } else {
        ctx.fillStyle = '#FF0000';
        ctx.font = 'bold 40px Arial';
        ctx.fillText('✗', detection.x + detection.width / 2 - 30, detection.y - detection.height / 2 + 40);
    }
}

// ============================================
// MISE À JOUR STATUT
// ============================================

function updateStatus(message, type) {
    const statusDiv = document.getElementById('status');
    if (statusDiv) {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
    }
}

// ============================================
// DÉMARRAGE
// ============================================

window.addEventListener('load', init);