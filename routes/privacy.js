const express = require('express');
const router = express.Router();

module.exports = function(app, mongoose) {
    const requireAuth = (req, res, next) => {
        const h = req.headers.authorization || '';
        if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Auth requise' });
        try {
            const jwt = require('jsonwebtoken');
            const JWT_SECRET = process.env.JWT_SECRET || 'secret';
            req.user = jwt.verify(h.slice(7), JWT_SECRET); next();
        } catch { return res.status(401).json({ error: 'Token invalide' }); }
    };

    router.get('/export', requireAuth, async (req, res) => {
        try {
            const QA = mongoose.model('QA'); const User = mongoose.model('User');
            const user = await User.findById(req.user.id).select('-password').lean();
            const history = await QA.find({ userId: req.user.id }).lean();
            res.json({ user, history, exportedAt: new Date() });
        } catch (e) { res.status(500).json({ error: e.message }); }
    });

    router.post('/delete', requireAuth, async (req, res) => {
        try {
            const QA = mongoose.model('QA'); const User = mongoose.model('User');
            await QA.deleteMany({ userId: req.user.id });
            await User.findByIdAndDelete(req.user.id);
            res.json({ ok: true });
        } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.use('/api/privacy', router);
};