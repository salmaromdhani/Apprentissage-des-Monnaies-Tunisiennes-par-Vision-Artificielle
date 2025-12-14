
🪙 Apprentissage des Monnaies Tunisiennes par Vision Artificielle
📌 Présentation du projet

Ce projet consiste à développer une application éducative interactive permettant d’apprendre les pièces de monnaie tunisiennes à l’aide de la vision par ordinateur et de l’intelligence artificielle.

L’application utilise un modèle YOLO entraîné et exporté au format ONNX, exécuté directement dans le navigateur, afin de détecter les pièces via la caméra en temps réel.
Le projet est destiné principalement aux enfants, sous forme de jeu éducatif.

🎯 Objectifs

Reconnaître automatiquement les pièces tunisiennes via la caméra

Proposer des défis éducatifs interactifs

Valider les réponses de manière automatique

Enregistrer les résultats des tentatives

Envoyer des informations de détection via MQTT (IoT)

Offrir une interface simple, ludique et en arabe

🧠 Technologies utilisées
Frontend

HTML5 / CSS3 / JavaScript

ONNX Runtime Web (exécution du modèle IA dans le navigateur)

WebRTC (accès à la caméra)

Canvas API (dessin des cadres de détection)

MQTT.js (communication IoT)

Interface en arabe (RTL)

Backend

Node.js

Express.js

PostgreSQL

API REST


Intelligence Artificielle

YOLO (You Only Look Once)

Modèle exporté en ONNX

Détection d’objets en temps réel

Seuil de confiance configurable

🗂️ Architecture du projet
📁 project
 ├── index.html        # Interface utilisateur
 ├── style.css         # Design et animations
 ├── app.js            # Logique frontend + IA + MQTT
 ├── best.onnx         # Modèle YOLO exporté
 ├── server.js         # API backend (Node.js)
 ├── README.md         # Documentation

🎮 Fonctionnement général

L’utilisateur démarre le jeu

Un défi est affiché (ex: trouver une pièce spécifique)

La caméra est activée

Le modèle ONNX détecte la pièce en temps réel

La détection est stabilisée sur plusieurs frames

L’utilisateur valide la réponse

Le résultat est :

affiché à l’écran

enregistré dans la base de données

envoyé via MQTT

🔁 Gestion des défis

Les défis peuvent être :

chargés depuis la base de données

ou générés localement par défaut

Chaque défi contient :

type de pièce

nom en arabe

description

niveau de difficulté

📡 Communication MQTT (IoT)

À chaque détection validée :

Un message est envoyé vers un broker MQTT (HiveMQ)

Les données envoyées incluent :

pièce détectée

confiance

résultat (succès / échec)

tentative

🗄️ Backend & Base de données

Le backend permet :

la gestion des défis

l’enregistrement des détections

le calcul de statistiques (tentatives, réussite, confiance moyenne)

API principales :

GET /api/challenges

POST /api/detections

GET /api/stats

GET /health

🧪 Mode Debug

Un mode debug est intégré pour afficher :

la classe détectée

le niveau de confiance

l’état de stabilisation

les frames analysées

🚀 Lancement du projet
Backend
npm install
node server.js

Frontend

Lancer via un serveur local python -m http.server 8000

✅ Conclusion

Ce projet démontre l’intégration réussie de :

la vision artificielle

l’intelligence artificielle

le développement web

les systèmes IoT

Il représente une solution pédagogique moderne, interactive et adaptée à l’apprentissage des enfants.

👩‍💻 Réalisé par

Salma Romdhani
Projet académique – Module IOT