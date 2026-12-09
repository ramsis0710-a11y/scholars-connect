const multer = require('multer');
const path = require('path');
const fs = require('fs');

module.exports = function(app) {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) { fs.mkdirSync(uploadDir, { recursive: true }); }

    const storage = multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
    });
    const upload = multer({ storage });

    app.post('/api/analyze-media', upload.single('media'), (req, res) => {
        if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu.' });
        res.json({ analysis: `Le fichier ${req.file.originalname} a bien été reçu par l'agent IA.` });
    });
};