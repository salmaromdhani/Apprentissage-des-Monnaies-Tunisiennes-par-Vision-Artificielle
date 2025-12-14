// server.js - API Backend pour connexion PostgreSQL
// Installation: npm install express pg cors dotenv

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration PostgreSQL
const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'edu_coins',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'salma123',
});

// Middleware
app.use(cors());
app.use(express.json());

// Test de connexion à la base de données
pool.connect((err, client, release) => {
    if (err) {
        console.error(' Erreur de connexion à PostgreSQL:', err.stack);
    } else {
        console.log(' Connecté à PostgreSQL');
        release();
    }
});

// Route: Récupérer tous les défis
app.get('/api/challenges', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                id,
                coin_type,
                name_ar,
                description_ar,
                difficulty_level,
                created_at
            FROM challenges
            ORDER BY difficulty_level, RANDOM()
        `);
        
        res.json(result.rows);
    } catch (error) {
        console.error('Erreur:', error);
        res.status(500).json({ error: 'Erreur lors de la récupération des défis' });
    }
});

// Route: Récupérer un défi spécifique
app.get('/api/challenges/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            'SELECT * FROM challenges WHERE id = $1',
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Défi non trouvé' });
        }
        
        res.json(result.rows[0]);
    } catch (error) {
        console.error('Erreur:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Route: Enregistrer un résultat de détection
app.post('/api/detections', async (req, res) => {
    try {
        const { 
            challenge_id, 
            detected_coin, 
            confidence, 
            success, 
            attempt_number,
            bbox,             
            status          
        } = req.body;
        
        const result = await pool.query(`
            INSERT INTO detections 
            (challenge_id, detected_coin, confidence, success, attempt_number, detected_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
            RETURNING *
        `, [challenge_id, detected_coin, confidence, success, attempt_number]);

        // Réponse enrichie pour le front
        res.status(201).json({
            ...result.rows[0],
            bbox: bbox || null,
            status: status || 'none'
        });

    } catch (error) {
        console.error('Erreur:', error);
        res.status(500).json({ error: 'Erreur lors de l\'enregistrement' });
    }
});

// Route: Statistiques de l'enfant
app.get('/api/stats', async (req, res) => {
    try {
        const stats = await pool.query(`
            SELECT 
                COUNT(*) as total_attempts,
                COUNT(*) FILTER (WHERE success = true) as successful_attempts,
                AVG(confidence) as avg_confidence,
                COUNT(DISTINCT challenge_id) as unique_challenges
            FROM detections
            WHERE detected_at > NOW() - INTERVAL '1 day'
        `);
        
        const topCoins = await pool.query(`
            SELECT 
                detected_coin,
                COUNT(*) as detection_count,
                AVG(confidence) as avg_confidence
            FROM detections
            WHERE success = true
            GROUP BY detected_coin
            ORDER BY detection_count DESC
            LIMIT 5
        `);
        
        res.json({
            overall: stats.rows[0],
            top_coins: topCoins.rows
        });
    } catch (error) {
        console.error('Erreur:', error);
        res.status(500).json({ error: 'Erreur lors de la récupération des stats' });
    }
});


// Route de santé
app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Démarrage du serveur
app.listen(PORT, () => {
    console.log(` Serveur démarré sur http://localhost:${PORT}`);
    console.log(` API disponible sur http://localhost:${PORT}/api`);
});

// Gestion de la fermeture propre
process.on('SIGTERM', () => {
    console.log('SIGTERM reçu, fermeture de la connexion PostgreSQL...');
    pool.end(() => {
        console.log('Pool PostgreSQL fermé');
        process.exit(0);
    });
});